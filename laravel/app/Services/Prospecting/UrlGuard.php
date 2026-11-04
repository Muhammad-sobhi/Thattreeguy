<?php

namespace App\Services\Prospecting;

/**
 * Normalizes user-supplied website URLs and blocks requests to private
 * or reserved networks, since the URLs come from uploaded spreadsheets.
 */
class UrlGuard
{
    /**
     * Turn "example.com", "www.example.com/contact" or "https://example.com"
     * into a canonical https URL. Returns null for anything that isn't a website.
     */
    public function normalize(string $value): ?string
    {
        $value = trim($value);
        if ($value === '' || str_contains($value, '@') || preg_match('/\s/', $value)) {
            return null;
        }

        if (!preg_match('#^https?://#i', $value)) {
            $value = 'https://' . $value;
        }

        $parts = parse_url($value);
        $host  = strtolower($parts['host'] ?? '');

        if (!$this->isPublicHostname($host)) {
            return null;
        }

        $scheme = strtolower($parts['scheme'] ?? 'https');
        $path   = $parts['path'] ?? '/';

        return "{$scheme}://{$host}" . ($path === '' ? '/' : $path);
    }

    /** Registrable-looking domain without "www.", used for de-duplication. */
    public function domain(string $url): string
    {
        $host = strtolower(parse_url($url, PHP_URL_HOST) ?? '');

        return preg_replace('/^www\./', '', $host);
    }

    /** Whether a URL may be fetched: http(s), default ports, public IPs only. */
    public function isSafe(string $url): bool
    {
        $parts = parse_url($url);
        if (!$parts || !in_array(strtolower($parts['scheme'] ?? ''), ['http', 'https'], true)) {
            return false;
        }
        if (isset($parts['port']) && !in_array((int) $parts['port'], [80, 443], true)) {
            return false;
        }

        $host = strtolower($parts['host'] ?? '');
        if (!$this->isPublicHostname($host)) {
            return false;
        }

        $ips = $this->resolve($host);
        if (empty($ips)) {
            return false;
        }

        foreach ($ips as $ip) {
            if (!filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE)) {
                return false;
            }
        }

        return true;
    }

    /** @return string[] */
    protected function resolve(string $host): array
    {
        $ips = gethostbynamel($host) ?: [];

        foreach (@dns_get_record($host, DNS_AAAA) ?: [] as $record) {
            if (!empty($record['ipv6'])) {
                $ips[] = $record['ipv6'];
            }
        }

        return $ips;
    }

    private function isPublicHostname(string $host): bool
    {
        if ($host === '' || filter_var($host, FILTER_VALIDATE_IP)) {
            return false;
        }

        // Needs a dot and a letter TLD; rejects "localhost", "intranet", etc.
        return (bool) preg_match('/^([a-z0-9-]+\.)+[a-z]{2,}$/', $host)
            && !str_ends_with($host, '.local')
            && !str_ends_with($host, '.internal');
    }
}
