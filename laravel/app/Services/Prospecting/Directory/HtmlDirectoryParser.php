<?php

namespace App\Services\Prospecting\Directory;

use App\Services\Prospecting\ContactExtractor;
use DOMDocument;
use DOMElement;
use DOMXPath;

/**
 * Reads directory pages without knowing their layout:
 * - finds the repeated links to each listing's own page ("/members/acme-tree-care", "/profile/B123"),
 * - or, when contacts are shown inline, the block around each email address,
 * - the link to the next page of results,
 * - and contact details on a listing's own page.
 */
class HtmlDirectoryParser
{
    private const MIN_GROUP = 3;

    private const SKIP_HOSTS = '/(^|\.)(facebook|twitter|x|instagram|linkedin|youtube|tiktok|pinterest|google|goo|apple|bing|yelp|tripadvisor|wa|whatsapp|t|bit|tinyurl|w3|schema|addtoany|sharethis|mailchimp|gravatar|wordpress|wix|squarespace|godaddy|cloudflare|gstatic|googleapis|youtu|vimeo|flickr|issuu|eventbrite|zoom|calendly)\.[a-z.]+$/i';

    private const PAGE_PARAMS = ['page', 'p', 'pg', 'paged', 'pagenum', 'pagenumber', 'page_no', 'currentpage', 'start', 'offset', 'skip', 'from'];

    public function __construct(private ContactExtractor $extractor) {}

    /**
     * @return array{
     *   entries: array<int, array{name: ?string, detail_url: ?string, email: ?string, emails: string[], phone: ?string, website: ?string, city: ?string, address: ?string, status: ?string, parent: ?string}>,
     *   mode: string, link_shape: ?string, next_url: ?string, text: string, emails: string[], phones: string[]
     * }
     */
    public function parseListPage(string $html, string $pageUrl, ?string $linkShape = null): array
    {
        $xpath  = $this->xpath($html);
        $page   = $this->extractor->extract($html, $pageUrl);
        $links  = $this->sameSiteLinks($xpath, $pageUrl);
        $groups = $this->linkGroups($links);

        // Keep following the link pattern chosen on page 1, so later pages stay consistent.
        $shape = $linkShape !== null && isset($groups[$linkShape]) ? $linkShape : ($linkShape === null ? $this->bestGroup($groups) : null);

        $entries = [];
        $mode    = 'none';
        if ($shape !== null) {
            $mode = 'links';
            foreach ($groups[$shape] as $url => $text) {
                $entries[] = $this->entry(['name' => $text !== '' ? $text : null, 'detail_url' => $url]);
            }
        } else {
            $entries = $this->inlineEntries($xpath, $pageUrl);
            $mode    = $entries ? 'inline' : 'none';
        }

        return [
            'entries'    => $entries,
            'mode'       => $mode,
            'link_shape' => $shape,
            'next_url'   => $this->nextUrl($xpath, $links, $pageUrl),
            'text'       => $page['text'],
            'emails'     => $page['emails'],
            'phones'     => $page['phones'],
        ];
    }

    /**
     * Contact details on one listing's own page. Emails and phones that appear on
     * every page of the directory (its own footer/header) are left out.
     *
     * @param  string[]  $ignoreEmails
     * @param  string[]  $ignorePhones
     */
    public function parseDetailPage(string $html, string $pageUrl, array $ignoreEmails = [], array $ignorePhones = []): array
    {
        $xpath = $this->xpath($html);
        $data  = $this->extractor->extract($html, $pageUrl);
        $base  = BrowserRenderer::baseDomain(parse_url($pageUrl, PHP_URL_HOST) ?? '');

        $emails = array_values(array_filter($data['emails'], fn ($e) => !in_array($e, $ignoreEmails, true)
            && BrowserRenderer::baseDomain(substr(strrchr($e, '@'), 1)) !== $base));
        $phones = array_values(array_diff($data['phones'], $ignorePhones));

        $heading = trim(preg_replace('/\s+/u', ' ', $xpath->query('//h1')->item(0)?->textContent ?? ''));

        return $this->entry([
            'name'    => $heading !== '' ? mb_substr($heading, 0, 255) : null,
            'emails'  => $emails,
            'phone'   => $phones[0] ?? null,
            'website' => $this->externalWebsite($xpath, $pageUrl),
            'city'    => $data['city'],
            'address' => $data['address'],
            'text'    => $data['text'],
        ]);
    }

    /** Link groups by URL shape: "/profile/B123" and "/profile/B456" share "/profile/*". */
    private function linkGroups(array $links): array
    {
        $groups = [];
        foreach ($links as $url => $text) {
            $shape = $this->shape($url);
            if ($shape !== null) {
                $groups[$shape][$url] = $text;
            }
        }

        return $groups;
    }

    private function bestGroup(array $groups): ?string
    {
        $best = null;
        $bestScore = 0;
        foreach ($groups as $shape => $links) {
            $count = count($links);
            if ($count < self::MIN_GROUP) {
                continue;
            }
            // Listing links have different, name-like texts ("Acme Tree Care"), not "Read more" or "1, 2, 3".
            $texts    = array_filter(array_unique(array_map('strtolower', $links)), fn ($t) => mb_strlen($t) >= 3 && !is_numeric($t));
            $distinct = count($texts) / $count;
            if ($distinct < 0.6 || $this->isPagingShape($shape)) {
                continue;
            }
            $score = $count * $distinct;
            if ($score > $bestScore) {
                [$best, $bestScore] = [$shape, $score];
            }
        }

        return $best;
    }

    /** "/members/acme-co?ref=1" → "/members/*?ref=*"; null for URLs with nothing that varies. */
    private function shape(string $url): ?string
    {
        $path = trim(parse_url($url, PHP_URL_PATH) ?? '', '/');
        if ($path === '') {
            return null;
        }
        $segments = explode('/', $path);
        $last     = count($segments) - 1;
        foreach ($segments as $i => $segment) {
            if ($i === $last || preg_match('/\d/', $segment)) {
                $segments[$i] = '*';
            }
        }

        parse_str(parse_url($url, PHP_URL_QUERY) ?? '', $query);
        ksort($query);
        $queryShape = $query ? '?' . implode('&', array_map(fn ($k) => $k . '=*', array_keys($query))) : '';

        return '/' . implode('/', $segments) . $queryShape;
    }

    private function isPagingShape(string $shape): bool
    {
        if (preg_match('#/(page|p)/\*$#i', $shape)) {
            return true;
        }
        parse_str(parse_url('http://x' . $shape, PHP_URL_QUERY) ?? '', $query);

        return (bool) array_intersect(array_map('strtolower', array_keys($query)), self::PAGE_PARAMS);
    }

    /**
     * Same-site links in the page's main content (navigation, header and footer skipped).
     *
     * @return array<string, string> url => link text
     */
    private function sameSiteLinks(DOMXPath $xpath, string $pageUrl): array
    {
        $host  = $this->host($pageUrl);
        $links = [];
        $query = '//a[@href][not(ancestor::nav) and not(ancestor::header) and not(ancestor::footer)]';

        foreach ($xpath->query($query) as $a) {
            $url = $this->absoluteUrl($a->getAttribute('href'), $pageUrl);
            if (!$url || $this->host($url) !== $host || strtok($url, '#') === strtok($pageUrl, '#')) {
                continue;
            }
            if (preg_match('/\.(pdf|jpe?g|png|gif|docx?|xlsx?|zip|ics)$/i', parse_url($url, PHP_URL_PATH) ?? '')) {
                continue;
            }
            $text = trim(preg_replace('/\s+/u', ' ', $a->textContent));
            $url  = strtok($url, '#');
            if (!isset($links[$url]) || mb_strlen($text) > mb_strlen($links[$url])) {
                $links[$url] = mb_substr($text, 0, 255);
            }
        }

        return $links;
    }

    private function nextUrl(DOMXPath $xpath, array $links, string $pageUrl): ?string
    {
        foreach ($xpath->query('//a[@rel="next"][@href] | //link[@rel="next"][@href]') as $node) {
            if ($url = $this->absoluteUrl($node->getAttribute('href'), $pageUrl)) {
                return $url;
            }
        }

        foreach ($xpath->query('//a[@href]') as $a) {
            $label = strtolower(trim(preg_replace('/\s+/u', ' ', $a->textContent . ' ' . $a->getAttribute('aria-label') . ' ' . $a->getAttribute('title'))));
            if (preg_match('/^(next|next page|next ›|next »|›|»|>|→|older|more results)\b|\bnext page\b|^next\b/u', $label)
                && ($url = $this->absoluteUrl($a->getAttribute('href'), $pageUrl))
                && $this->host($url) === $this->host($pageUrl)
                && strtok($url, '#') !== strtok($pageUrl, '#')) {
                return strtok($url, '#');
            }
        }

        // "?page=3" when on "?page=2", or "/page/3/" when on "/page/2/".
        $candidate = self::incrementPage($pageUrl);
        if ($candidate !== null && isset($links[$candidate])) {
            return $candidate;
        }

        return null;
    }

    /** The same URL with its page number one higher, or null if it has no page number. */
    public static function incrementPage(string $url): ?string
    {
        $parts = parse_url($url);
        parse_str($parts['query'] ?? '', $query);
        foreach ($query as $key => $value) {
            if (in_array(strtolower($key), ['page', 'p', 'pg', 'paged', 'pagenum', 'pagenumber', 'page_no', 'currentpage'], true) && ctype_digit((string) $value)) {
                $query[$key] = (string) ((int) $value + 1);

                return preg_replace('/\?.*$/', '', $url) . '?' . http_build_query($query);
            }
        }
        if (preg_match('#^(.*/page/)(\d+)(/?.*)$#i', $url, $m)) {
            return $m[1] . ((int) $m[2] + 1) . $m[3];
        }

        return null;
    }

    /** Listings shown directly on the page: the smallest block around each email address. */
    private function inlineEntries(DOMXPath $xpath, string $pageUrl): array
    {
        $blocks = [];
        $query = '//a[starts-with(translate(@href, "MAILTO", "mailto"), "mailto:")][not(ancestor::nav) and not(ancestor::header) and not(ancestor::footer)]';
        foreach ($xpath->query($query) as $a) {
            $email = strtolower(urldecode(strtok(substr(trim($a->getAttribute('href')), 7), '?')));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            $block = $a;
            for ($node = $a->parentNode; $node instanceof DOMElement && $node->nodeName !== 'body'; $node = $node->parentNode) {
                if ($this->emailCount($node) > 1) {
                    break;
                }
                $block = $node;
            }
            $blocks[spl_object_id($block)] ??= [$block, $email];
        }

        $entries = [];
        foreach ($blocks as [$block, $email]) {
            $text = trim(preg_replace('/\s+/u', ' ', $block->textContent));
            $name = null;
            foreach ($xpath->query('.//h1|.//h2|.//h3|.//h4|.//h5|.//strong|.//b|.//a', $block) as $node) {
                $candidate = trim(preg_replace('/\s+/u', ' ', $node->textContent));
                if ($candidate !== '' && !str_contains($candidate, '@') && mb_strlen($candidate) <= 120 && !preg_match('/^(email|e-mail|website|web|phone|call|contact|visit)/i', $candidate)) {
                    $name = $candidate;
                    break;
                }
            }
            preg_match('/(?:\+?1[\s.\-]?)?\(?[2-9]\d{2}\)?[\s.\-][2-9]\d{2}[\s.\-]\d{4}/', $text, $phone);

            $entries[] = $this->entry([
                'name'    => $name,
                'emails'  => [$email],
                'phone'   => $phone[0] ?? null,
                'website' => $this->externalWebsite(new DOMXPath($block->ownerDocument), $pageUrl, $block),
            ]);
        }

        // Several emails in a row with no other structure is a contact list, not a directory.
        return count($entries) >= 2 ? $entries : [];
    }

    private function emailCount(DOMElement $node): int
    {
        $emails = [];
        foreach ($node->getElementsByTagName('a') as $a) {
            $href = strtolower(trim($a->getAttribute('href')));
            if (str_starts_with($href, 'mailto:')) {
                $emails[strtok(substr($href, 7), '?')] = true;
            }
        }

        return count($emails);
    }

    /** First link to another website that isn't social media, maps or a widget. */
    private function externalWebsite(DOMXPath $xpath, string $pageUrl, ?DOMElement $within = null): ?string
    {
        $base = BrowserRenderer::baseDomain($this->host($pageUrl));
        $query = $within ? './/a[@href]' : '//a[@href][not(ancestor::nav) and not(ancestor::header) and not(ancestor::footer)]';

        foreach ($xpath->query($query, $within) as $a) {
            $url  = $this->absoluteUrl($a->getAttribute('href'), $pageUrl);
            $host = $url ? $this->host($url) : '';
            if ($host === '' || BrowserRenderer::baseDomain($host) === $base || preg_match(self::SKIP_HOSTS, $host)) {
                continue;
            }

            return $url;
        }

        return null;
    }

    private function entry(array $values): array
    {
        $emails = array_values(array_unique($values['emails'] ?? []));

        return array_merge([
            'name' => null, 'detail_url' => null, 'email' => $emails[0] ?? null, 'emails' => $emails,
            'phone' => null, 'website' => null, 'city' => null, 'address' => null, 'status' => null, 'parent' => null,
        ], $values, ['emails' => $emails, 'email' => $emails[0] ?? null]);
    }

    private function xpath(string $html): DOMXPath
    {
        $dom = new DOMDocument();
        libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();

        return new DOMXPath($dom);
    }

    private function host(string $url): string
    {
        return preg_replace('/^www\./', '', strtolower(parse_url($url, PHP_URL_HOST) ?? ''));
    }

    private function absoluteUrl(string $href, string $base): ?string
    {
        $href = trim($href);
        if ($href === '' || preg_match('/^(mailto|tel|javascript|data|sms|#)/i', $href)) {
            return null;
        }
        if (preg_match('#^https?://#i', $href)) {
            return $href;
        }

        $parts  = parse_url($base);
        $origin = ($parts['scheme'] ?? 'https') . '://' . ($parts['host'] ?? '');
        if (str_starts_with($href, '//')) {
            return ($parts['scheme'] ?? 'https') . ':' . $href;
        }
        if (str_starts_with($href, '/')) {
            return $origin . $href;
        }
        if (str_starts_with($href, '?')) {
            return $origin . ($parts['path'] ?? '/') . $href;
        }

        $dir = rtrim(preg_replace('#/[^/]*$#', '/', $parts['path'] ?? '/'), '/');

        return $origin . $dir . '/' . $href;
    }
}
