<?php

namespace App\Services\Prospecting\Directory;

use App\Services\Ai\ProspectAi;
use App\Services\Prospecting\PageFetcher;
use App\Services\Prospecting\RobotsTxt;
use RuntimeException;

/**
 * Reads any business directory link in three steps:
 *
 * 1. analyze()    – opens the first page, works out how this directory is built and
 *                   returns a "plan" (saved on the import) plus the first page's listings.
 * 2. readPage()   – reads one more page of listings with that plan.
 * 3. readDetail() – reads one listing's own page/record for its contact details.
 *
 * Supported layouts: listings loaded from a JSON API (read through a headless
 * browser), links to each listing's own page, contacts shown inline, and, when
 * AI is configured, anything else the AI can read from the page text.
 */
class DirectoryReader
{
    /** Wording that means the site's contacts must not be used for unsolicited marketing. */
    private const NO_SOLICITATION = '/(not|never) (be )?used? (for|to send) [^.]{0,60}(unsolicited|solicitation|marketing|commercial|advertis|spam)|(may|must|shall|should) not be used (for|to) [^.]{0,60}(solicit|marketing|commercial|advertis|unsolicited)|(do not|does not) (wish|want|consent) to receive [^.]{0,40}(unsolicited|commercial|marketing)|\bno (unsolicited|solicitation|solicitors)\b|unsolicited (commercial )?(e-?mail|messages?|solicitations?) (is|are) (strictly )?prohibited/i';

    private const THIN_PAGE_TEXT = 400;

    public function __construct(
        private PageFetcher $fetcher,
        private RobotsTxt $robots,
        private BrowserRenderer $browser,
        private HtmlDirectoryParser $parser,
        private RecordMapper $mapper,
        private ProspectAi $ai,
    ) {}

    public static function forbidsSolicitation(string $text): bool
    {
        return (bool) preg_match(self::NO_SOLICITATION, preg_replace('/\s+/u', ' ', $text));
    }

    /**
     * @return array{plan: array, entries: array, next_url: ?string, title: ?string}
     */
    public function analyze(string $url): array
    {
        $this->assertAllowed($url);

        $page = $this->fetcher->get($url);
        // A site that refuses bots is respected, not worked around with a browser.
        if (in_array($page['status'], [401, 403, 429], true)) {
            throw new RuntimeException("This website blocks automated reading (HTTP {$page['status']}), so it can't be imported");
        }
        if ($page['status'] === 404) {
            throw new RuntimeException('This page was not found (404). Check the link');
        }
        $finalUrl = $page['url'];
        $html     = $page['body'] !== null && str_contains($page['type'], 'html') ? $page['body'] : null;
        $list     = $html !== null ? $this->parser->parseListPage($html, $finalUrl) : null;
        $rendered = null;

        if ($list === null || $list['mode'] === 'none' || mb_strlen($list['text']) < self::THIN_PAGE_TEXT) {
            if ($this->browser->isAvailable()) {
                $rendered = $this->browser->render($url);
                $finalUrl = $rendered['url'];
                $list     = $this->parser->parseListPage($rendered['html'], $finalUrl);
            } elseif ($list === null) {
                throw new RuntimeException('The page could not be read');
            }
        }

        if (self::forbidsSolicitation($list['text'])) {
            throw new RuntimeException('This directory says its contacts must not be used for marketing or unsolicited email, so it was not imported');
        }

        $title = $this->title($rendered['html'] ?? $html ?? '');
        $plan  = [
            'render'        => $rendered !== null,
            'ignore_emails' => $list['emails'],
            'ignore_phones' => $list['phones'],
        ];

        // 1. Listings delivered as JSON by an API.
        $api = $rendered ? $this->bestApi($rendered['json']) : null;
        if ($api && count($api['records']) >= max(3, count($list['entries']))) {
            return $this->jsonPlan($plan, $api, $list) + ['title' => $title];
        }

        // 2. Links to each listing's own page, or contacts shown inline.
        if ($list['mode'] !== 'none') {
            $plan += ['mode' => $list['mode'], 'link_shape' => $list['link_shape']];
            if ($list['mode'] === 'links') {
                $plan['detail_render'] = $this->detailNeedsBrowser($list['entries'][0]['detail_url'], $plan);
            }

            return ['plan' => $plan, 'entries' => $list['entries'], 'next_url' => $list['next_url'], 'title' => $title];
        }

        // 3. Anything else: let AI read the page, if it is configured.
        if ($this->ai->isEnabled()) {
            $result = $this->aiEntries($rendered['html'] ?? $html ?? '', $finalUrl, $list['text']);
            if ($result['entries']) {
                return ['plan' => $plan + ['mode' => 'ai'], 'entries' => $result['entries'], 'next_url' => $result['next_url'], 'title' => $title];
            }
        }

        if (preg_match('#<iframe[^>]+src=["\'][^"\']*(issuu\.com|\.pdf|docs\.google|flipsnack|yumpu)#i', $rendered['html'] ?? $html ?? '')) {
            throw new RuntimeException('The list on this page is inside an embedded document (flipbook or PDF), which can\'t be read as a list');
        }

        throw new RuntimeException('No company listings were found on this page. Open a page that shows the list of companies (search results), not the search form');
    }

    /** @return array{entries: array, next_url: ?string} */
    public function readPage(array $plan, string $url): array
    {
        $this->assertAllowed($url);

        if ($plan['mode'] === 'json') {
            $page = $this->fetcher->get($url, 'application/json', 25_000_000);
            $data = $page['body'] !== null ? json_decode($page['body'], true) : null;
            if (!is_array($data)) {
                return ['entries' => [], 'next_url' => null];
            }
            $entries = $this->jsonEntries($plan, $this->mapper->recordsAt($data, $plan['api']['path']));

            return ['entries' => $entries, 'next_url' => HtmlDirectoryParser::incrementPage($url)];
        }

        [$finalUrl, $html] = $plan['render'] && $this->browser->isAvailable()
            ? [($r = $this->browser->render($url))['url'], $r['html']]
            : $this->fetcher->html($url);
        if ($html === null) {
            return ['entries' => [], 'next_url' => null];
        }

        if ($plan['mode'] === 'ai') {
            $text = $this->parser->parseListPage($html, $finalUrl)['text'];

            return $this->aiEntries($html, $finalUrl, $text);
        }

        $list = $this->parser->parseListPage($html, $finalUrl, $plan['link_shape'] ?? null);

        return ['entries' => $list['entries'], 'next_url' => $list['next_url']];
    }

    /** Contact details of one listing (from its own page or API record). */
    public function readDetail(array $plan, string $url): array
    {
        $this->assertAllowed($url);

        if (($plan['mode'] ?? null) === 'json' && isset($plan['api']['detail_template'])) {
            $page = $this->fetcher->get($url, 'application/json');
            $data = $page['body'] !== null ? json_decode($page['body'], true) : null;
            $record = is_array($data) ? $this->mapper->bestRecord($data) : null;
            if ($record === null) {
                throw new RuntimeException('The listing has no details');
            }

            return $this->mapper->map($record) + ['text' => ''];
        }

        [$finalUrl, $html] = ($plan['detail_render'] ?? false) && $this->browser->isAvailable()
            ? [($r = $this->browser->render($url, 30000))['url'], $r['html']]
            : $this->fetcher->html($url);
        if ($html === null) {
            throw new RuntimeException('The listing page could not be read');
        }

        return $this->parser->parseDetailPage($html, $finalUrl, $plan['ignore_emails'] ?? [], $plan['ignore_phones'] ?? []);
    }

    private function jsonPlan(array $plan, array $api, array $list): array
    {
        $plan += ['mode' => 'json', 'api' => ['url' => $api['url'], 'path' => $api['path']]];
        $records = $api['records'];

        // Records without emails: learn how this site loads one listing's details,
        // by opening the first listing link and watching which API call carries its id.
        $haveEmails = count(array_filter(array_slice($records, 0, 50), fn ($r) => $this->mapper->map($r)['email'] !== null));
        if ($haveEmails === 0 && $list['mode'] === 'links') {
            $plan['api'] += $this->learnDetailApi($records, $list['entries'][0]['detail_url']);
            // No API for one listing: open each listing's own page instead.
            $plan['detail_render'] = !isset($plan['api']['detail_template']);
        }

        return ['plan' => $plan, 'entries' => $this->jsonEntries($plan, $records), 'next_url' => HtmlDirectoryParser::incrementPage($api['url'])];
    }

    /** @return array{id_field?: string, detail_template?: string, page_template?: string} */
    private function learnDetailApi(array $records, string $detailUrl): array
    {
        $id = $this->varyingValue($detailUrl);
        $field = $id !== null ? $this->mapper->fieldWithValue($records, $id) : null;
        if ($field === null) {
            return [];
        }

        $learned = ['id_field' => $field, 'page_template' => str_replace(rawurlencode($id), '{id}', str_replace($id, '{id}', $detailUrl))];

        $rendered  = $this->browser->render($detailUrl, 30000);
        $bestScore = 0;
        foreach ($rendered['json'] as $response) {
            if (!str_contains($response['url'], $id) && !str_contains($response['url'], rawurlencode($id))) {
                continue;
            }
            $record = $this->mapper->bestRecord($response['data']);
            $score  = $record ? $this->mapper->contactScore($this->mapper->map($record)) : 0;
            if ($score > $bestScore) {
                $bestScore = $score;
                $learned['detail_template'] = str_replace([rawurlencode($id), $id], '{id}', $response['url']);
            }
        }

        return $learned;
    }

    /** "/profile/B46601" → "B46601"; "/member?id=77" → "77". */
    private function varyingValue(string $url): ?string
    {
        parse_str(parse_url($url, PHP_URL_QUERY) ?? '', $query);
        foreach ($query as $value) {
            if (is_string($value) && $value !== '') {
                return $value;
            }
        }
        $segments = array_values(array_filter(explode('/', parse_url($url, PHP_URL_PATH) ?? '')));

        return $segments ? urldecode(end($segments)) : null;
    }

    private function jsonEntries(array $plan, array $records): array
    {
        $api     = $plan['api'];
        $entries = [];
        foreach ($records as $record) {
            $entry = $this->mapper->map($record);
            $id    = isset($api['id_field']) && is_scalar($record[$api['id_field']] ?? null) ? trim((string) $record[$api['id_field']]) : null;
            if ($id !== null && $id !== '') {
                $entry['page_url']   = str_replace('{id}', rawurlencode($id), $api['page_template']);
                $entry['detail_url'] = isset($api['detail_template']) ? str_replace('{id}', rawurlencode($id), $api['detail_template']) : $entry['page_url'];
            }
            $entries[] = $entry;
        }

        return $entries;
    }

    /** The captured API response holding the biggest list of businesses. */
    private function bestApi(array $responses): ?array
    {
        $best = null;
        foreach ($responses as $response) {
            $found = $this->mapper->findRecords($response['data']);
            if ($found && (!$best || count($found['records']) > count($best['records']))) {
                $best = $found + ['url' => $response['url']];
            }
        }

        return $best;
    }

    private function detailNeedsBrowser(string $detailUrl, array $plan): bool
    {
        try {
            [$finalUrl, $html] = $this->fetcher->html($detailUrl);
        } catch (RuntimeException) {
            return $this->browser->isAvailable();
        }
        if ($html === null) {
            return $this->browser->isAvailable();
        }
        $detail = $this->parser->parseDetailPage($html, $finalUrl, $plan['ignore_emails'], $plan['ignore_phones']);

        return mb_strlen($detail['text']) < self::THIN_PAGE_TEXT && $this->browser->isAvailable();
    }

    /** @return array{entries: array, next_url: ?string} */
    private function aiEntries(string $html, string $pageUrl, string $text): array
    {
        preg_match_all('/href\s*=\s*["\']([^"\']+)["\']/i', $html, $m);
        $links = [];
        foreach (array_unique($m[1]) as $href) {
            $absolute = $this->absolute($href, $pageUrl);
            if ($absolute && parse_url($absolute, PHP_URL_HOST) === parse_url($pageUrl, PHP_URL_HOST)) {
                $links[] = $absolute;
            }
        }
        $links = array_slice(array_values(array_unique($links)), 0, 400);

        $result = $this->ai->readDirectoryPage($text, $links);

        $entries = [];
        foreach ($result['entries'] as $entry) {
            $email = isset($entry['email']) && filter_var($entry['email'], FILTER_VALIDATE_EMAIL) ? strtolower($entry['email']) : null;
            // Only keep values that really appear on the page, so nothing is invented.
            if ($email !== null && stripos($text . $html, $email) === false) {
                $email = null;
            }
            $entries[] = [
                'name'       => $entry['name'] ?: null,
                'email'      => $email,
                'emails'     => $email ? [$email] : [],
                'phone'      => $entry['phone'] ?: null,
                'website'    => $entry['website'] ?: null,
                'city'       => $entry['city'] ?: null,
                'address'    => null,
                'status'     => $entry['status'] ?: null,
                'parent'     => null,
                'detail_url' => in_array($entry['detail_url'] ?? null, $links, true) ? $entry['detail_url'] : null,
            ];
        }

        return ['entries' => $entries, 'next_url' => in_array($result['next_page_url'] ?? null, $links, true) ? $result['next_page_url'] : null];
    }

    private function assertAllowed(string $url): void
    {
        if (!$this->robots->allows($url)) {
            throw new RuntimeException('This website does not allow automated visits to this page (robots.txt)');
        }
    }

    private function title(string $html): ?string
    {
        if (preg_match('#<title[^>]*>(.*?)</title>#is', $html, $m)) {
            $title = trim(html_entity_decode(strip_tags($m[1])));

            return $title !== '' ? mb_substr($title, 0, 200) : null;
        }

        return null;
    }

    private function absolute(string $href, string $base): ?string
    {
        if (preg_match('#^https?://#i', $href)) {
            return strtok($href, '#');
        }
        if (str_starts_with($href, '/') && !str_starts_with($href, '//')) {
            return preg_replace('#^(https?://[^/]+).*$#', '$1', $base) . strtok($href, '#');
        }

        return null;
    }
}
