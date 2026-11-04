<?php

namespace App\Jobs;

use App\Models\ProspectEmail;
use App\Services\Ai\ProspectAi;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Throwable;

/** Rewrites one draft with AI for its recipient; the template version stays if this fails. */
class PersonalizeProspectEmailJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 150;
    public array $backoff = [30, 120, 600];

    public function __construct(public int $prospectEmailId) {}

    public function handle(ProspectAi $ai): void
    {
        $email = ProspectEmail::with('campaign', 'prospect')->find($this->prospectEmailId);
        if (!$email || $email->status !== 'draft' || $email->ai_status !== 'pending' || !$email->prospect) {
            return;
        }

        $written = $ai->personalize($email->campaign, $email->prospect);

        // Only apply if the draft wasn't approved or removed while AI was writing.
        ProspectEmail::whereKey($email->id)
            ->where('status', 'draft')
            ->update($written + ['ai_status' => 'done', 'error' => null]);
    }

    public function failed(?Throwable $e): void
    {
        ProspectEmail::whereKey($this->prospectEmailId)->where('ai_status', 'pending')->update([
            'ai_status' => 'failed',
            'error'     => 'AI rewrite failed, the template version is kept: ' . mb_substr($e?->getMessage() ?? '', 0, 150),
        ]);
    }
}
