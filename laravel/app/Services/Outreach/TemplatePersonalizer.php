<?php

namespace App\Services\Outreach;

use App\Models\Prospect;

/**
 * Fills {{company}}, {{city}} and {{website}} in a campaign template
 * with each prospect's own details (the non-AI way to personalize).
 */
class TemplatePersonalizer
{
    public const VARIABLES = ['company', 'city', 'website'];

    public function render(string $template, Prospect $prospect): string
    {
        $values = [
            'company' => $prospect->company_name ?: $prospect->domain ?: 'your team',
            'city'    => $prospect->city ?: 'your area',
            'website' => $prospect->domain ?: 'your website',
        ];

        return preg_replace_callback(
            '/\{\{\s*(company|city|website)\s*\}\}/i',
            fn ($m) => $values[strtolower($m[1])],
            $template
        );
    }
}
