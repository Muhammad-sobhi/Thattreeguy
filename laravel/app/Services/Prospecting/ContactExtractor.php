<?php

namespace App\Services\Prospecting;

use DOMDocument;
use DOMXPath;

/**
 * Pulls contact details out of a single HTML page using pattern matching
 * (no AI): emails, phone numbers, company name, address and links to
 * likely contact pages.
 */
class ContactExtractor
{
    private const EMAIL_PATTERN = '/[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,24}/i';

    // North American numbers: (905) 555-1234, 905.555.1234, +1 905 555 1234
    private const PHONE_PATTERN = '/(?<![\d\-])(?:\+?1[\s.\-]?)?\(?([2-9]\d{2})\)?[\s.\-]([2-9]\d{2})[\s.\-](\d{4})(?![\d\-])/';

    private const NON_CONTACT_LOCAL = '/^(no-?reply|do-?not-?reply|bounces?|mailer-daemon|postmaster|hostmaster|webmaster|abuse|security|privacy|legal|dmca|careers?|jobs|hr|recruit(ing|ment)?|unsubscribe)$|announce|-(list|users|general)$/i';

    private const ASSET_TLDS = ['png', 'jpg', 'jpeg', 'gif', 'svg', 'webp', 'avif', 'ico', 'css', 'js', 'pdf'];

    private const JUNK_DOMAINS = [
        'example.com', 'example.org', 'domain.com', 'email.com', 'yourdomain.com', 'yoursite.com',
        'sentry.io', 'wixpress.com', 'sentry.wixpress.com', 'sentry-next.wixpress.com',
        'godaddy.com', 'squarespace.com', 'wordpress.com', 'mysite.com',
    ];

    private const LINK_KEYWORDS = [
        'contact' => 3, 'get-in-touch' => 3, 'reach' => 2, 'quote' => 2,
        'about' => 1, 'team' => 1, 'location' => 1,
    ];

    /**
     * @return array{emails: string[], phones: string[], company_name: ?string,
     *               description: ?string, address: ?string, city: ?string, links: string[], text: string}
     */
    public function extract(string $html, string $pageUrl): array
    {
        $dom = new DOMDocument();
        libxml_use_internal_errors(true);
        $dom->loadHTML('<?xml encoding="UTF-8">' . $html, LIBXML_NOWARNING | LIBXML_NOERROR);
        libxml_clear_errors();
        $xpath = new DOMXPath($dom);

        $jsonLd = $this->jsonLdEntities($xpath);
        $text   = $this->visibleText($xpath);

        $emails = [];
        $phones = [];

        foreach ($xpath->query('//a[@href]') as $a) {
            $href = trim($a->getAttribute('href'));
            if (stripos($href, 'mailto:') === 0) {
                $emails[] = urldecode(strtok(substr($href, 7), '?'));
            } elseif (stripos($href, 'tel:') === 0) {
                $phones[] = urldecode(substr($href, 4));
            } elseif (preg_match('#/cdn-cgi/l/email-protection\#([a-f0-9]+)#i', $href, $m)) {
                $emails[] = $this->decodeCloudflareEmail($m[1]);
            }
        }

        foreach ($xpath->query('//*[@data-cfemail]') as $node) {
            $emails[] = $this->decodeCloudflareEmail($node->getAttribute('data-cfemail'));
        }

        foreach ($jsonLd as $entity) {
            foreach ((array) ($entity['email'] ?? []) as $value) {
                if (is_string($value)) {
                    $emails[] = str_ireplace('mailto:', '', $value);
                }
            }
            foreach ((array) ($entity['telephone'] ?? []) as $value) {
                if (is_string($value)) {
                    $phones[] = $value;
                }
            }
        }

        preg_match_all(self::EMAIL_PATTERN, $this->deobfuscate($text), $m);
        array_push($emails, ...$m[0]);

        preg_match_all(self::PHONE_PATTERN, $text, $m, PREG_SET_ORDER);
        foreach ($m as $match) {
            $phones[] = $match[0];
        }

        [$address, $city] = $this->address($jsonLd);

        return [
            'emails'       => $this->cleanEmails($emails),
            'phones'       => $this->cleanPhones($phones),
            'company_name' => $this->companyName($xpath, $jsonLd, $pageUrl),
            'description'  => $this->metaContent($xpath, ['description', 'og:description']),
            'address'      => $address,
            'city'         => $city,
            'links'        => $this->contactLinks($xpath, $pageUrl),
            'text'         => trim(mb_substr($text, 0, 6000)),
        ];
    }

    /**
     * Order emails so the best outreach address comes first: addresses on the
     * company's own domain, then free mailboxes (gmail, outlook...), then others.
     *
     * @param  string[]  $emails
     * @return string[]
     */
    public function rankEmails(array $emails, string $domain): array
    {
        $roles = ['info', 'contact', 'hello', 'office', 'sales', 'admin', 'service', 'services', 'inquiries', 'enquiries'];
        $free  = ['gmail.com', 'outlook.com', 'hotmail.com', 'yahoo.com', 'yahoo.ca', 'live.com', 'icloud.com', 'rogers.com', 'bell.net', 'shaw.ca', 'sympatico.ca'];

        $score = function (string $email) use ($domain, $roles, $free) {
            [$local, $host] = explode('@', $email);
            $score = 0;
            if ($host === $domain || str_ends_with($host, '.' . $domain) || str_ends_with($domain, '.' . $host)) {
                $score += 100;
            } elseif (in_array($host, $free, true)) {
                $score += 50;
            }
            $roleIndex = array_search($local, $roles, true);
            if ($roleIndex !== false) {
                $score += 20 - $roleIndex;
            }
            // Addresses nobody reads for sales enquiries (no-reply, security, careers, mailing lists).
            if (preg_match(self::NON_CONTACT_LOCAL, $local) || str_starts_with($host, 'lists.')) {
                $score -= 60;
            }

            return $score;
        };

        $emails = array_values(array_unique($emails));
        usort($emails, fn ($a, $b) => $score($b) <=> $score($a));

        return $emails;
    }

    /** @return string[] */
    private function cleanEmails(array $emails): array
    {
        $clean = [];
        foreach ($emails as $email) {
            $email = strtolower(trim($email, " \t\n\r\0\x0B.,;:'\"<>()[]"));
            if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
                continue;
            }
            [$local, $host] = explode('@', $email);
            $tld = substr(strrchr($host, '.'), 1);

            if (in_array($tld, self::ASSET_TLDS, true)
                || in_array($host, self::JUNK_DOMAINS, true)
                || preg_match('/^(no-?reply|do-?not-?reply|mailer-daemon|postmaster)/', $local)
                || preg_match('/^[a-f0-9]{16,}$/', $local)) {
                continue;
            }
            $clean[$email] = true;
        }

        return array_keys($clean);
    }

    /** @return string[] */
    private function cleanPhones(array $phones): array
    {
        $clean = [];
        foreach ($phones as $phone) {
            $digits = preg_replace('/\D/', '', $phone);
            if (strlen($digits) === 11 && $digits[0] === '1') {
                $digits = substr($digits, 1);
            }
            if (strlen($digits) !== 10 || !preg_match('/^[2-9]\d{2}[2-9]/', $digits)) {
                continue;
            }
            $formatted = sprintf('(%s) %s-%s', substr($digits, 0, 3), substr($digits, 3, 3), substr($digits, 6));
            $clean[$formatted] = true;
        }

        return array_keys($clean);
    }

    /** Turn "info [at] site [dot] com" style text into a real address. */
    private function deobfuscate(string $text): string
    {
        $text = preg_replace('/\s*[\[\(\{]\s*at\s*[\]\)\}]\s*/i', '@', $text);

        return preg_replace('/\s*[\[\(\{]\s*dot\s*[\]\)\}]\s*/i', '.', $text);
    }

    private function decodeCloudflareEmail(string $hex): string
    {
        if (strlen($hex) < 4 || strlen($hex) % 2 !== 0) {
            return '';
        }
        $key   = hexdec(substr($hex, 0, 2));
        $email = '';
        for ($i = 2; $i < strlen($hex); $i += 2) {
            $email .= chr(hexdec(substr($hex, $i, 2)) ^ $key);
        }

        return $email;
    }

    private function visibleText(DOMXPath $xpath): string
    {
        foreach ($xpath->query('//script|//style|//noscript|//template|//svg') as $node) {
            $node->parentNode?->removeChild($node);
        }
        $body = $xpath->query('//body')->item(0);

        // Text nodes are joined with spaces so adjacent elements don't merge.
        $parts = [];
        foreach ($xpath->query('.//text()', $body ?? $xpath->document) as $node) {
            $parts[] = $node->nodeValue;
        }

        return preg_replace('/\s+/u', ' ', html_entity_decode(implode(' ', $parts)));
    }

    /** Flattened list of every schema.org object found in JSON-LD blocks. */
    private function jsonLdEntities(DOMXPath $xpath): array
    {
        $entities = [];
        $walk = function ($node) use (&$walk, &$entities) {
            if (!is_array($node)) {
                return;
            }
            if (isset($node['@type'])) {
                $entities[] = $node;
            }
            foreach ($node as $child) {
                $walk($child);
            }
        };

        foreach ($xpath->query('//script[@type="application/ld+json"]') as $script) {
            $walk(json_decode($script->textContent, true));
        }

        return $entities;
    }

    private function address(array $jsonLd): array
    {
        foreach ($jsonLd as $entity) {
            $address = $entity['address'] ?? null;
            if (is_array($address) && (isset($address['streetAddress']) || isset($address['addressLocality']))) {
                $street = is_string($address['streetAddress'] ?? null) ? $address['streetAddress'] : null;
                $city   = is_string($address['addressLocality'] ?? null) ? $address['addressLocality'] : null;
                $region = is_string($address['addressRegion'] ?? null) ? $address['addressRegion'] : null;
                $full   = implode(', ', array_filter([$street, $city, $region]));

                return [$full !== '' ? mb_substr($full, 0, 255) : null, $city ? mb_substr($city, 0, 255) : null];
            }
        }

        return [null, null];
    }

    private function companyName(DOMXPath $xpath, array $jsonLd, string $pageUrl): ?string
    {
        foreach ($jsonLd as $entity) {
            $types = (array) $entity['@type'];
            $isBusiness = (bool) array_filter($types, fn ($t) => is_string($t)
                && preg_match('/Organization|Business|Service|Contractor|Store|Restaurant|Corporation|HomeAndConstruction/i', $t));
            if ($isBusiness && is_string($entity['name'] ?? null) && trim($entity['name']) !== '') {
                return mb_substr(trim($entity['name']), 0, 255);
            }
        }

        if ($siteName = $this->metaContent($xpath, ['og:site_name'])) {
            return mb_substr($siteName, 0, 255);
        }

        $title = trim($xpath->query('//title')->item(0)?->textContent ?? '');
        if ($title === '') {
            return null;
        }

        // "Home | Green Valley HOA" → "Green Valley HOA"
        $generic  = '/^(home|homepage|welcome|contact( us)?|about( us)?|official site|official website)$/i';
        $segments = array_values(array_filter(
            array_map('trim', preg_split('/\s+[|–—\-:•·]\s+/u', html_entity_decode($title))),
            fn ($s) => $s !== '' && !preg_match($generic, $s)
        ));
        if (!$segments) {
            return null;
        }

        $domainWord = explode('.', preg_replace('/^www\./', '', parse_url($pageUrl, PHP_URL_HOST) ?? ''))[0];
        foreach ($segments as $segment) {
            if ($domainWord !== '' && str_contains(strtolower(preg_replace('/[^a-z0-9]/i', '', $segment)), substr($domainWord, 0, 5))) {
                return mb_substr($segment, 0, 255);
            }
        }

        return mb_substr($segments[0], 0, 255);
    }

    private function metaContent(DOMXPath $xpath, array $names): ?string
    {
        foreach ($names as $name) {
            $node = $xpath->query("//meta[@name='{$name}' or @property='{$name}']/@content")->item(0);
            $value = trim(html_entity_decode($node?->nodeValue ?? ''));
            if ($value !== '') {
                return mb_substr($value, 0, 500);
            }
        }

        return null;
    }

    /** Same-site links that probably hold contact details, best first. */
    private function contactLinks(DOMXPath $xpath, string $pageUrl): array
    {
        $baseHost = preg_replace('/^www\./', '', strtolower(parse_url($pageUrl, PHP_URL_HOST) ?? ''));
        $scored   = [];

        foreach ($xpath->query('//a[@href]') as $a) {
            $url = $this->absoluteUrl(trim($a->getAttribute('href')), $pageUrl);
            if (!$url) {
                continue;
            }
            $host = preg_replace('/^www\./', '', strtolower(parse_url($url, PHP_URL_HOST) ?? ''));
            if ($host !== $baseHost) {
                continue;
            }

            $haystack = strtolower(parse_url($url, PHP_URL_PATH) . ' ' . $a->textContent);
            $score    = 0;
            foreach (self::LINK_KEYWORDS as $keyword => $weight) {
                if (str_contains($haystack, $keyword) || str_contains($haystack, str_replace('-', ' ', $keyword))) {
                    $score = max($score, $weight);
                }
            }
            if ($score > 0) {
                $url = strtok($url, '#');
                $scored[$url] = max($scored[$url] ?? 0, $score);
            }
        }

        arsort($scored);

        return array_keys($scored);
    }

    private function absoluteUrl(string $href, string $base): ?string
    {
        if ($href === '' || preg_match('/^(mailto|tel|javascript|data|sms):/i', $href) || str_starts_with($href, '#')) {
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

        $dir = rtrim(preg_replace('#/[^/]*$#', '/', $parts['path'] ?? '/'), '/');

        return $origin . $dir . '/' . $href;
    }
}
