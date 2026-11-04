<?php

namespace App\Jobs;

use App\Models\Prospect;
use App\Services\Ai\ProspectAi;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Log;
use Throwable;

/** Uses AI to sort a scraped prospect into a business type and pick its best email. */
class ClassifyProspectJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 3;
    public int $timeout = 150;
    public array $backoff = [30, 120, 600];

    public function __construct(public int $prospectId) {}

    public function handle(ProspectAi $ai): void
    {
        $prospect = Prospect::find($this->prospectId);
        if (!$prospect || !$ai->isEnabled() || $prospect->status === Prospect::STATUS_FAILED) {
            return;
        }

        $result = $ai->classify($prospect);
        $updates = [
            'category'      => $result['category'],
            'summary'       => $result['summary'],
            'ai_checked_at' => now(),
        ];

        // Switch to the AI's pick only for prospects not contacted yet, and never to a known address.
        $best = $result['best_email'];
        if ($best && $best !== $prospect->email && $prospect->status === Prospect::STATUS_FOUND
            && !$prospect->last_contacted_at && !Prospect::emailIsKnown($best, $prospect->id)) {
            $updates['email'] = $best;
        }

        $prospect->update($updates);
    }

    public function failed(?Throwable $e): void
    {
        Log::warning('AI classification failed', ['prospect_id' => $this->prospectId, 'error' => $e?->getMessage()]);
    }
}
