<?php

namespace App\Services\Prospecting\Directory;

/**
 * Turns directory data with unknown field names ("NAME", "companyName",
 * "WEBSITEURL", "ADDRESS_2_CITY"...) into contact fields, and finds the list
 * of records inside an API response.
 */
class RecordMapper
{
    private const EMAIL = '/^[a-z0-9._%+\-]+@[a-z0-9.\-]+\.[a-z]{2,24}$/i';

    /** Listing statuses that mean the business is not operating. */
    private const INACTIVE = '/expired|revoked|refused|cancel|suspend|resign|unlicen|not licen|inactive|closed|dissolved|terminat|out of business|lapsed|deregister|bankrupt|struck off/i';

    /**
     * @return array{name: ?string, email: ?string, emails: string[], phone: ?string, website: ?string,
     *               city: ?string, address: ?string, status: ?string, parent: ?string}
     */
    public function map(array $record): array
    {
        $fields = $this->flatten($record);
        $result = [
            'name' => null, 'email' => null, 'emails' => [], 'phone' => null, 'website' => null,
            'city' => null, 'address' => null, 'status' => null, 'parent' => null,
        ];
        $nameScore = 0;

        foreach ($fields as $key => $value) {
            if (!is_scalar($value) || trim((string) $value) === '' || in_array(strtolower(trim((string) $value)), ['null', 'n/a', 'none', '-'], true)) {
                continue;
            }
            $value = trim(html_entity_decode((string) $value));
            $k     = strtolower(preg_replace('/[^a-z0-9]/i', '', $key));

            if (preg_match(self::EMAIL, str_ireplace('mailto:', '', $value))) {
                $result['emails'][] = strtolower(str_ireplace('mailto:', '', $value));
                continue;
            }

            if (str_contains($k, 'status') || $k === 'licence' || $k === 'license') {
                $result['status'] ??= mb_substr($value, 0, 100);
            } elseif (preg_match('/phone|telephone|^tel|mobile|cell|contactinfo/', $k) && strlen(preg_replace('/\D/', '', $value)) >= 10) {
                $result['phone'] ??= mb_substr($value, 0, 50);
            } elseif (preg_match('/website|homepage|weburl|^url$|siteurl|^web$|^site$/', $k) && preg_match('/[a-z0-9-]\.[a-z]{2,}/i', $value)) {
                $result['website'] ??= $value;
            } elseif (preg_match('/city|municipality|locality|town/', $k)) {
                $result['city'] ??= mb_substr($value, 0, 255);
            } elseif (preg_match('/address|street/', $k) && !preg_match('/email|web|ip/', $k)) {
                $result['address'] ??= mb_substr($value, 0, 255);
            } elseif (preg_match('/umbrella|parent|groupname|holding/', $k) && !preg_match('/(id|number|code)$/', $k)) {
                $result['parent'] ??= mb_substr($value, 0, 255);
            } elseif (($score = $this->nameScore($k)) > $nameScore && !is_numeric($value) && mb_strlen($value) <= 255) {
                $result['name'] = $value;
                $nameScore      = $score;
            }
        }

        $result['emails'] = array_values(array_unique($result['emails']));
        $result['email']  = $result['emails'][0] ?? null;
        if ($result['name'] !== null) {
            $result['name'] = trim(preg_replace('/\s+/u', ' ', $result['name']));
        }

        return $result;
    }

    public static function isInactive(?string $status): bool
    {
        return $status !== null && (bool) preg_match(self::INACTIVE, $status);
    }

    /** How much contact detail a mapped record has (used to pick the best API response). */
    public function contactScore(array $mapped): int
    {
        return ($mapped['email'] ? 5 : 0) + ($mapped['phone'] ? 2 : 0) + ($mapped['website'] ? 2 : 0)
            + ($mapped['name'] ? 1 : 0) + ($mapped['city'] || $mapped['address'] ? 1 : 0);
    }

    /**
     * The largest list of business-like records anywhere in a JSON document.
     *
     * @return array{path: string, records: array<int, array>}|null
     */
    public function findRecords(mixed $data): ?array
    {
        $best = null;
        $walk = function ($node, string $path) use (&$walk, &$best) {
            if (!is_array($node)) {
                return;
            }
            if (array_is_list($node) && $node !== [] && is_array($node[0]) && !array_is_list($node[0])) {
                $sample = array_slice($node, 0, 5);
                $named  = count(array_filter($sample, fn ($r) => is_array($r) && $this->map($r)['name'] !== null));
                if ($named >= ceil(count($sample) / 2) && count($node) > ($best ? count($best['records']) : 0)) {
                    $best = ['path' => $path, 'records' => $node];
                }
            }
            foreach ($node as $key => $child) {
                if (is_array($child)) {
                    $walk($child, $path === '' ? (string) $key : $path . '.' . $key);
                }
            }
        };
        $walk($data, '');

        return $best;
    }

    /** Records at a path found earlier by findRecords(). */
    public function recordsAt(mixed $data, string $path): array
    {
        foreach ($path === '' ? [] : explode('.', $path) as $key) {
            if (!is_array($data) || !array_key_exists($key, $data)) {
                return [];
            }
            $data = $data[$key];
        }

        return is_array($data) && array_is_list($data) ? array_values(array_filter($data, 'is_array')) : [];
    }

    /** The one record in a detail response with the most contact information. */
    public function bestRecord(mixed $data): ?array
    {
        $best = null;
        $bestScore = 0;
        $walk = function ($node) use (&$walk, &$best, &$bestScore) {
            if (!is_array($node)) {
                return;
            }
            if (!array_is_list($node)) {
                $score = $this->contactScore($this->map($node));
                if ($score > $bestScore) {
                    [$best, $bestScore] = [$node, $score];
                }
            }
            foreach ($node as $child) {
                $walk($child);
            }
        };
        $walk($data);

        return $best;
    }

    /** Field (top-level key) of a record whose value equals $value, e.g. "ACCOUNTNUMBER" for "B46601". */
    public function fieldWithValue(array $records, string $value): ?string
    {
        foreach ($records as $record) {
            foreach ($record as $key => $field) {
                if (is_scalar($field) && strcasecmp(trim((string) $field), $value) === 0) {
                    return (string) $key;
                }
            }
        }

        return null;
    }

    private function nameScore(string $key): int
    {
        return match (true) {
            (bool) preg_match('/^(operatingname|dbaname|doingbusinessas|tradename|businessname|companyname|organizationname|organisationname)$/', $key) => 5,
            (bool) preg_match('/^(name|legalname|displayname|title|company|business|organization|organisation|vbname|membername|firmname)$/', $key) => 4,
            str_contains($key, 'name') && !preg_match('/first|last|user|file|contact|person|owner|officer|street|city|province|state|country|umbrella|parent/', $key) => 2,
            default => 0,
        };
    }

    /** {"address": {"city": "X"}} → ["address.city" => "X"] (two levels deep, lists skipped). */
    private function flatten(array $record, string $prefix = '', int $depth = 0): array
    {
        $out = [];
        foreach ($record as $key => $value) {
            $name = $prefix === '' ? (string) $key : $prefix . '.' . $key;
            if (is_array($value)) {
                if ($depth < 2 && !array_is_list($value)) {
                    $out += $this->flatten($value, $name, $depth + 1);
                }
            } else {
                $out[$name] = $value;
            }
        }

        return $out;
    }
}
