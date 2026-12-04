<?php

namespace App\Services\Prospecting;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Support\Facades\Http;
use Psr\Http\Message\UriInterface;
use RuntimeException;

/**
 * Plain HTTP GET for prospecting: public addresses only (every redirect is
 * checked too), short timeouts and a size cap.
 */
class PageFetcher
{
    public const USER_AGENT = 'Mozilla/5.0 (compatible; ThatTreeGuyBot/1.0; +https://thattreeguyts.com)';
    private const MAX_BYTES = 2_000_000;

    public function __construct(private UrlGuard $guard) {}

    /**
     * @return array{url: string, body: ?string, type: string, status: int}  body is null when the response is not OK
     *
     * @throws RuntimeException with a human-readable reason when the address can't be loaded.
     */
    public function get(string $url, string $accept = 'text/html,application/xhtml+xml', int $maxBytes = self::MAX_BYTES): array
    {
        if (!$this->guard->isSafe($url)) {
            throw new RuntimeException('Website not reachable (domain does not resolve or is not public)');
        }

        $finalUrl = $url;

        try {
            $response = Http::withHeaders(['User-Agent' => self::USER_AGENT, 'Accept' => $accept])
                ->connectTimeout(6)
                ->timeout(20)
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

        return [
            'url'    => $finalUrl,
            'body'   => $response->successful() ? substr($response->body(), 0, $maxBytes) : null,
            'type'   => strtolower($response->header('Content-Type')),
            'status' => $response->status(),
        ];
    }

    /** @return array{0: string, 1: ?string} final URL, and the HTML (null if not HTML/not OK) */
    public function html(string $url): array
    {
        $page = $this->get($url);

        return [$page['url'], str_contains($page['type'], 'html') ? $page['body'] : null];
    }
}
