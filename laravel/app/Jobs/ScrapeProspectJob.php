<?php

namespace App\Jobs;

use App\Models\Prospect;
use App\Models\ProspectImport;
use App\Services\Ai\ProspectAi;
use App\Services\Prospecting\ProspectScraper;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Throwable;

class ScrapeProspectJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;
    public int $timeout = 150;

    public function __construct(
        public int $prospectId,
        public bool $countsTowardImport = true, // false when re-checking a single prospect
    ) {}

    public function handle(ProspectScraper $scraper): void
    {
        $prospect = Prospect::find($this->prospectId);
        if (!$prospect) {
            return;
        }

        try {
            $result = $scraper->scrape($prospect->website);

            $emails = array_values(array_filter($result['emails'], fn ($email) => !Prospect::emailIsKnown($email, $prospect->id)));
            $status = match (true) {
                $emails !== []           => Prospect::STATUS_FOUND,
                $result['emails'] !== [] => Prospect::STATUS_DUPLICATE,
                default                  => Prospect::STATUS_NO_EMAIL,
            };

            $prospect->update([
                'company_name' => $prospect->company_name ?: $result['company_name'],
                'email'        => $emails[0] ?? null,
                'emails'       => $result['emails'],
                'phone'        => $result['phone'],
                'address'      => $result['address'],
                'city'         => $result['city'],
                'description'  => $result['description'],
                'page_excerpt' => $result['page_excerpt'],
                'source_url'   => $result['source_url'],
                'status'       => $status,
                'error'        => $status === Prospect::STATUS_DUPLICATE ? 'Email already in subscribers, clients, prospects or unsubscribe list' : null,
                'scraped_at'   => now(),
            ]);

            if (app(ProspectAi::class)->isEnabled()) {
                ClassifyProspectJob::dispatch($prospect->id);
            }
        } catch (Throwable $e) {
            $prospect->update([
                'status'     => Prospect::STATUS_FAILED,
                'error'      => mb_substr($e->getMessage(), 0, 255),
                'scraped_at' => now(),
            ]);
        } finally {
            if ($this->countsTowardImport) {
                $this->markProcessed($prospect->prospect_import_id);
            }
        }
    }

    private function markProcessed(?int $importId): void
    {
        if (!$importId) {
            return;
        }

        ProspectImport::whereKey($importId)->increment('processed_rows');
        ProspectImport::whereKey($importId)
            ->whereColumn('processed_rows', '>=', 'total_rows')
            ->update(['status' => 'completed']);
    }
}
