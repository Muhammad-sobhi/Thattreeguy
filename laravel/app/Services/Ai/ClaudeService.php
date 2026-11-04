<?php

namespace App\Services\Ai;

use Anthropic\Client;
use RuntimeException;

/**
 * Thin wrapper over the Anthropic SDK that returns schema-validated JSON.
 * Everything AI in the marketing bot goes through here, so the bot keeps
 * working without AI when no API key is configured.
 */
class ClaudeService
{
    private ?Client $client = null;

    public function isEnabled(): bool
    {
        return (string) config('services.anthropic.key') !== '';
    }

    /**
     * @param  array  $schema  JSON schema the reply must match
     * @param  string $effort  low | medium | high
     */
    public function json(string $system, string $prompt, array $schema, string $effort = 'medium', int $maxTokens = 8000): array
    {
        if (!$this->isEnabled()) {
            throw new RuntimeException('AI is not configured (ANTHROPIC_API_KEY is empty).');
        }

        $message = $this->client()->beta->messages->create(
            model: config('services.anthropic.model'),
            maxTokens: $maxTokens,
            system: $system,
            messages: [['role' => 'user', 'content' => $prompt]],
            outputConfig: [
                'effort' => $effort,
                'format' => ['type' => 'json_schema', 'schema' => $schema],
            ],
            // If the model declines for policy reasons, retry on the server-chosen fallback model.
            fallbacks: 'default',
            betas: ['server-side-fallback-2026-07-01'],
        );

        if ($message->stopReason === 'refusal') {
            throw new RuntimeException('AI declined this request.');
        }
        if ($message->stopReason === 'max_tokens') {
            throw new RuntimeException('AI reply was cut off before it finished.');
        }

        foreach ($message->content as $block) {
            if ($block->type === 'text') {
                $data = json_decode($block->text, true);
                if (is_array($data)) {
                    return $data;
                }
            }
        }

        throw new RuntimeException('AI returned no usable answer.');
    }

    private function client(): Client
    {
        return $this->client ??= new Client(apiKey: config('services.anthropic.key'));
    }
}
