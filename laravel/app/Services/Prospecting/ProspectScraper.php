<?php

namespace App\Services\Prospecting;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Psr\Http\Message\UriInterface;
use RuntimeException;

/**
 * Visits a company website (home page plus a few contact/about pages)
 * and merges the contact details found on each page.
 */
class ProspectScraper
{
    private const MAX_PAGES = 5;
    private const MAX_BYTES = 2_000_000;
    private const USER_AGENT = 'Mozilla/5.0 (compatible; ThatTreeGuyBot/1.0; +https://thattreeguyts.com)';

    public function __construct(
        private UrlGuard $guard,
        private ContactExtractor $extractor,
    ) {}

    /**
     * @throws RuntimeException with a human-readable reason when the site can't be read.
     */
    public function scrape(string $url): array
    {
        if (!$this->guard->isSafe($url)) {
            throw new RuntimeException('Website not reachable (domain does not resolve or is not public)');
        }

        $disallowed = $this->robotsDisallowed($url);
        if ($this->isDisallowed('/', $disallowed)) {
            throw new RuntimeException('Website does not allow automated visits (robots.txt)');
        }

        try {
            [$homeUrl, $html] = $this->fetch($url);
        } catch (RuntimeException $e) {
            // Some small-business sites still have no working HTTPS.
            if (!str_starts_with($url, 'https://')) {
                throw $e;
            }
            [$homeUrl, $html] = $this->fetch('http://' . substr($url, 8));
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
            if (isset($pages[$pageUrl]) || $this->isDisallowed(parse_url($pageUrl, PHP_URL_PATH) ?? '/', $disallowed)) {
                continue;
            }
            try {
                [$finalUrl, $pageHtml] = $this->fetch($pageUrl);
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

    /**
     * @return array{0: string, 1: ?string} final URL after redirects, and the HTML (null if not HTML/not OK)
     */
    private function fetch(string $url): array
    {
        $finalUrl = $url;

        try {
            $response = Http::withHeaders(['User-Agent' => self::USER_AGENT, 'Accept' => 'text/html,application/xhtml+xml'])
                ->connectTimeout(6)
                ->timeout(12)
                ->withOptions([
                    'allow_redirects' => [
                        'max'         => 5,
                        'protocols'   => ['http', 'https'],
                        'on_redirect' => function ($request, $response, UriInterface $uri) use (&$finalUrl) {
                            if (!$this->guard->isSafe((string) $uri)) {
                                throw new RuntimeException('Website redirects to a blocked address');
                            }
                            $finalUrl = (string) $uri;
                        },
                    ],
                ])
                ->get($url);
        } catch (ConnectionException) {
            throw new RuntimeException('Website did not respond (timeout or connection error)');
        } catch (\Throwable $e) {
            $previous = $e->getPrevious();
            throw new RuntimeException(
                $e instanceof RuntimeException ? $e->getMessage() : ($previous?->getMessage() ?? 'Website could not be loaded')
            );
        }

        if (!$response->successful() || !str_contains(strtolower($response->header('Content-Type')), 'html')) {
            return [$finalUrl, null];
        }

        return [$finalUrl, substr($response->body(), 0, self::MAX_BYTES)];
    }

    /** Disallow rules that apply to all bots ("User-agent: *") or to us. */
    private function robotsDisallowed(string $url): array
    {
        $robotsUrl = preg_replace('#^(https?://[^/]+).*$#', '$1', $url) . '/robots.txt';

        try {
            $response = Http::withHeaders(['User-Agent' => self::USER_AGENT])->connectTimeout(5)->timeout(6)->get($robotsUrl);
        } catch (\Throwable) {
            return [];
        }
        if (!$response->successful()) {
            return [];
        }

        $rules = [];
        $applies = false;
        $inAgents = false;
        foreach (preg_split('/\R/', $response->body()) as $line) {
            $line = trim(preg_replace('/#.*$/', '', $line));
            if (!str_contains($line, ':')) {
                continue;
            }
            [$field, $value] = array_map('trim', explode(':', $line, 2));
            $field = strtolower($field);

            if ($field === 'user-agent') {
                $matches = $value === '*' || stripos($value, 'ThatTreeGuyBot') !== false;
                $applies = $inAgents ? ($applies || $matches) : $matches;
                $inAgents = true;
            } else {
                $inAgents = false;
                if ($applies && $field === 'disallow' && $value !== '') {
                    $rules[] = $value;
                }
            }
        }

        return $rules;
    }

    private function isDisallowed(string $path, array $rules): bool
    {
        foreach ($rules as $rule) {
            $pattern = '#^' . str_replace(['\*', '\$'], ['.*', '$'], preg_quote($rule, '#')) . '#';
            if (preg_match($pattern, $path)) {
                return true;
            }
        }

        return false;
    }
}
