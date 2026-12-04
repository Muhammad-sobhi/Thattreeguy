<?php

namespace App\Services\Prospecting\Directory;

use App\Services\Prospecting\PageFetcher;
use App\Services\Prospecting\UrlGuard;
use HeadlessChromium\Browser;
use HeadlessChromium\BrowserFactory;
use HeadlessChromium\Communication\Message;
use HeadlessChromium\Page;
use RuntimeException;
use Throwable;

/**
 * Opens a page in headless Chromium so sites that build their content with
 * JavaScript can be read. Returns the rendered HTML and every JSON response
 * the page loaded (directories often fetch their listings from an API).
 *
 * The page may only load from its own site (same base domain) and only from
 * public addresses; images, fonts, media and third-party scripts are blocked.
 */
class BrowserRenderer
{
    private const MAX_JSON_BYTES = 20_000_000;

    private ?Browser $browser = null;

    /** @var array<string, bool> */
    private array $hostAllowed = [];

    public function __construct(private UrlGuard $guard) {}

    public function isAvailable(): bool
    {
        $path = $this->binary();

        return $path !== '' && is_executable($path);
    }

    /**
     * @return array{url: string, html: string, json: array<int, array{url: string, data: mixed}>}
     */
    public function render(string $url, int $timeoutMs = 45000): array
    {
        if (!$this->isAvailable()) {
            throw new RuntimeException('This page needs a browser to read it, but Chromium is not installed on the server (CHROME_PATH)');
        }
        if (!$this->guard->isSafe($url)) {
            throw new RuntimeException('Website not reachable (domain does not resolve or is not public)');
        }

        $baseDomain = self::baseDomain(parse_url($url, PHP_URL_HOST) ?? '');
        $page       = $this->browser()->createPage();

        try {
            $session   = $page->getSession();
            $responses = [];

            $session->sendMessageSync(new Message('Fetch.enable', ['patterns' => [['urlPattern' => '*']]]));
            $session->on('method:Fetch.requestPaused', function (array $event) use ($session, $baseDomain) {
                $allowed = !in_array($event['resourceType'] ?? '', ['Image', 'Media', 'Font', 'Stylesheet'], true)
                    && $this->requestAllowed($event['request']['url'] ?? '', $baseDomain);

                $session->sendMessage(new Message(
                    $allowed ? 'Fetch.continueRequest' : 'Fetch.failRequest',
                    $allowed ? ['requestId' => $event['requestId']] : ['requestId' => $event['requestId'], 'errorReason' => 'BlockedByClient'],
                ));
            });
            $session->on('method:Network.responseReceived', function (array $event) use (&$responses) {
                $mime = strtolower($event['response']['mimeType'] ?? '');
                if (str_contains($mime, 'json') && ($event['response']['status'] ?? 0) < 400) {
                    $responses[$event['requestId']] = $event['response']['url'];
                }
            });

            try {
                $page->navigate($url)->waitForNavigation(Page::NETWORK_IDLE, $timeoutMs);
            } catch (Throwable $e) {
                // Pages that keep polling never go idle; whatever has loaded is still usable.
                if (!str_contains(strtolower($e->getMessage()), 'timed out') && !str_contains(strtolower($e->getMessage()), 'timeout')) {
                    throw new RuntimeException('The page could not be opened in the browser');
                }
            }

            $json = [];
            foreach ($responses as $requestId => $responseUrl) {
                try {
                    $result = $session->sendMessageSync(new Message('Network.getResponseBody', ['requestId' => $requestId]), 15000);
                    $body   = $result->getResultData('body');
                    if ($result->getResultData('base64Encoded')) {
                        $body = base64_decode($body);
                    }
                } catch (Throwable) {
                    continue;
                }
                if (!is_string($body) || strlen($body) > self::MAX_JSON_BYTES) {
                    continue;
                }
                $data = json_decode($body, true);
                if (is_array($data)) {
                    $json[] = ['url' => $responseUrl, 'data' => $data];
                }
            }

            $finalUrl = $page->getCurrentUrl();

            return [
                'url'  => $this->guard->isSafe($finalUrl) ? $finalUrl : $url,
                'html' => $page->getHtml(15000),
                'json' => $json,
            ];
        } finally {
            try {
                $page->close();
            } catch (Throwable) {
            }
        }
    }

    public function __destruct()
    {
        try {
            $this->browser?->close();
        } catch (Throwable) {
        }
    }

    /** "obd.hcraontario.ca" → "hcraontario.ca" (keeps three labels for "example.co.uk" style domains). */
    public static function baseDomain(string $host): string
    {
        $labels = explode('.', strtolower(preg_replace('/^www\./', '', $host)));
        $keep   = count($labels) >= 3 && strlen($labels[count($labels) - 2]) <= 3 && strlen(end($labels)) === 2 ? 3 : 2;

        return implode('.', array_slice($labels, -$keep));
    }

    private function requestAllowed(string $url, string $baseDomain): bool
    {
        if (str_starts_with($url, 'data:') || str_starts_with($url, 'blob:')) {
            return true;
        }
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');
        if ($host === '' || ($host !== $baseDomain && !str_ends_with($host, '.' . $baseDomain))) {
            return false;
        }

        return $this->hostAllowed[$host] ??= $this->guard->isSafe('https://' . $host . '/');
    }

    private function browser(): Browser
    {
        return $this->browser ??= (new BrowserFactory($this->binary()))->createBrowser([
            'headless'        => true,
            'noSandbox'       => true, // runs as root inside the container
            'userAgent'       => PageFetcher::USER_AGENT,
            'windowSize'      => [1366, 900],
            'sendSyncDefaultTimeout' => 15000,
            'customFlags'     => ['--disable-gpu', '--disable-dev-shm-usage', '--disable-extensions', '--mute-audio'],
        ]);
    }

    private function binary(): string
    {
        return (string) config('services.chrome.path');
    }
}
