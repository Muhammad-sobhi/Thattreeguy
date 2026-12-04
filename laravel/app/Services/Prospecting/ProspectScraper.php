<?php

namespace App\Services\Prospecting;

use RuntimeException;

/**
 * Visits a company website (home page plus a few contact/about pages)
 * and merges the contact details found on each page.
 */
class ProspectScraper
{
    private const MAX_PAGES = 5;

    public function __construct(
        private UrlGuard $guard,
        private ContactExtractor $extractor,
        private PageFetcher $fetcher,
        private RobotsTxt $robots,
    ) {}

    /**
     * @throws RuntimeException with a human-readable reason when the site can't be read.
     */
    public function scrape(string $url): array
    {
        if (!$this->guard->isSafe($url)) {
            throw new RuntimeException('Website not reachable (domain does not resolve or is not public)');
        }

        if (!$this->robots->allows(preg_replace('#^(https?://[^/]+).*$#', '$1/', $url))) {
            throw new RuntimeException('Website does not allow automated visits (robots.txt)');
        }

        try {
            [$homeUrl, $html] = $this->fetcher->html($url);
        } catch (RuntimeException $e) {
            // Some small-business sites still have no working HTTPS.
            if (!str_starts_with($url, 'https://')) {
                throw $e;
            }
            [$homeUrl, $html] = $this->fetcher->html('http://' . substr($url, 8));
        }
        if ($html === null) {
            throw new RuntimeException('Website did not return a readable page');
        }

        $domain  = $this->guard->domain($homeUrl);
        $home    = $this->extractor->extract($html, $homeUrl);
        $pages   = [$homeUrl => $home];

        $candidates = $home['links'] ?: [];
        foreach (['/contact', '/contact-us'] as $path) {
            $candidates[] = rtrim(preg_replace('#^(https?://[^/]+).*$#', '$1', $homeUrl), '/') . $path;
        }

        foreach (array_unique($candidates) as $pageUrl) {
            if (count($pages) >= self::MAX_PAGES) {
                break;
            }
            if (isset($pages[$pageUrl]) || !$this->robots->allows($pageUrl)) {
                continue;
            }
            try {
                [$finalUrl, $pageHtml] = $this->fetcher->html($pageUrl);
            } catch (RuntimeException) {
                continue;
            }
            if ($pageHtml !== null && !isset($pages[$finalUrl])) {
                $pages[$finalUrl] = $this->extractor->extract($pageHtml, $finalUrl);
            }
        }

        return $this->merge($pages, $domain);
    }

    private function merge(array $pages, string $domain): array
    {
        $emails = [];
        $emailSource = [];
        $phones = [];
        $first = fn (string $key) => collect($pages)->pluck($key)->filter()->first();

        foreach ($pages as $pageUrl => $data) {
            foreach ($data['emails'] as $email) {
                $emails[] = $email;
                $emailSource[$email] ??= $pageUrl;
            }
            array_push($phones, ...$data['phones']);
        }

        $emails = $this->extractor->rankEmails($emails, $domain);

        return [
            'emails'       => $emails,
            'email'        => $emails[0] ?? null,
            'source_url'   => isset($emails[0]) ? $emailSource[$emails[0]] : array_key_first($pages),
            'phone'        => array_values(array_unique($phones))[0] ?? null,
            'company_name' => $pages[array_key_first($pages)]['company_name'] ?? $first('company_name'),
            'description'  => $pages[array_key_first($pages)]['description'] ?? $first('description'),
            'address'      => $first('address'),
            'city'         => $first('city'),
            // Readable text of each visited page (home first), for AI to read later.
            'page_excerpt' => mb_substr(collect($pages)->map(fn ($data, $url) => "[{$url}]\n{$data['text']}")->implode("\n\n"), 0, 12000),
        ];
    }
}
