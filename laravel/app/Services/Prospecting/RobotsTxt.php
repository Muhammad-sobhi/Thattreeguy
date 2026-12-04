<?php

namespace App\Services\Prospecting;

use Illuminate\Support\Facades\Http;

/**
 * robots.txt rules that apply to all bots ("User-agent: *") or to us.
 */
class RobotsTxt
{
    /** @var array<string, string[]> disallow rules per origin */
    private array $cache = [];

    public function allows(string $url): bool
    {
        $path = (parse_url($url, PHP_URL_PATH) ?: '/') . (($query = parse_url($url, PHP_URL_QUERY)) ? '?' . $query : '');

        foreach ($this->rules($url) as $rule) {
            $pattern = '#^' . str_replace(['\*', '\$'], ['.*', '$'], preg_quote($rule, '#')) . '#';
            if (preg_match($pattern, $path)) {
                return false;
            }
        }

        return true;
    }

    /** @return string[] */
    private function rules(string $url): array
    {
        $origin = preg_replace('#^(https?://[^/?\#]+).*$#', '$1', $url);

        return $this->cache[$origin] ??= $this->load($origin . '/robots.txt');
    }

    /** @return string[] */
    private function load(string $robotsUrl): array
    {
        try {
            $response = Http::withHeaders(['User-Agent' => PageFetcher::USER_AGENT])->connectTimeout(5)->timeout(6)->get($robotsUrl);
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
}
