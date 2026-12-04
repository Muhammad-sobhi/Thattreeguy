<?php

namespace App\Jobs;

use App\Models\Prospect;
use App\Models\ProspectImport;
use App\Services\Prospecting\Directory\DirectoryReader;
use App\Services\Prospecting\Directory\RecordMapper;
use App\Services\Prospecting\UrlGuard;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Cache;
use Throwable;

/**
 * Reads one directory listing's own page (or API record) for its contact
 * details. If it shows a website but no email, the website is checked next.
 */
class ScrapeDirectoryEntryJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 1;
    public int $timeout = 120;

    public function __construct(
        public int $prospectId,
        public bool $countsTowardImport = true, // false when re-checking a single prospect
    ) {
        // Own queue so reading the next directory page (and other work) never waits behind thousands of listings.
        // The worker runs: php artisan queue:work --queue=default,directory
        $this->onQueue('directory');
    }

    public function handle(DirectoryReader $reader, UrlGuard $guard): void
    {
        $prospect = Prospect::find($this->prospectId);
        if (!$prospect) {
            return;
        }
        $plan = $prospect->import?->plan;
        $handedOff = false;

        try {
            if (!$plan || !$prospect->detail_url) {
                throw new \RuntimeException('The directory this listing came from is no longer available');
            }

            $this->waitForTurn(parse_url($prospect->detail_url, PHP_URL_HOST) ?? '');
            $detail = $reader->readDetail($plan, $prospect->detail_url);

            if (DirectoryReader::forbidsSolicitation($detail['text'] ?? '')) {
                $prospect->update([
                    'status'     => Prospect::STATUS_BLOCKED,
                    'error'      => 'The listing page asks not to be contacted for marketing',
                    'scraped_at' => now(),
                ]);

                return;
            }

            $status  = $detail['status'] ?? null;
            $website = !$prospect->website && ($detail['website'] ?? null) ? $guard->normalize($detail['website']) : null;
            $domain  = $website ? $guard->domain($website) : null;
            if ($domain && Prospect::where('domain', $domain)->where('id', '!=', $prospect->id)->exists()) {
                $website = $domain = null; // that website is already another prospect
            }

            $found  = $detail['emails'] ?? [];
            $emails = array_values(array_filter($found, fn ($email) => !Prospect::emailIsKnown($email, $prospect->id)));

            $newStatus = match (true) {
                RecordMapper::isInactive($status) => Prospect::STATUS_BLOCKED,
                $emails !== []                    => Prospect::STATUS_FOUND,
                $found !== []                     => Prospect::STATUS_DUPLICATE,
                $website !== null                 => Prospect::STATUS_PENDING,
                default                           => Prospect::STATUS_NO_EMAIL,
            };

            $prospect->update([
                'company_name'   => $prospect->company_name ?: ($detail['name'] ?? null),
                'email'          => $emails[0] ?? null,
                'emails'         => $found,
                'phone'          => $prospect->phone ?: ($detail['phone'] ?? null),
                'address'        => $prospect->address ?: ($detail['address'] ?? null),
                'city'           => $prospect->city ?: ($detail['city'] ?? null),
                'description'    => $prospect->description ?: (($detail['parent'] ?? null) ? mb_substr('Part of ' . $detail['parent'], 0, 500) : null),
                'listing_status' => $status ? mb_substr($status, 0, 100) : $prospect->listing_status,
                'website'        => $website ?? $prospect->website,
                'domain'         => $domain ?? $prospect->domain,
                'page_excerpt'   => mb_substr($detail['text'] ?? '', 0, 12000) ?: null,
                'status'         => $newStatus,
                'error'          => match ($newStatus) {
                    Prospect::STATUS_BLOCKED   => 'Listing status: ' . $status,
                    Prospect::STATUS_DUPLICATE => 'Email already in subscribers, clients, prospects or unsubscribe list',
                    default                    => null,
                },
                'scraped_at'     => now(),
            ]);

            if ($newStatus === Prospect::STATUS_PENDING) {
                // No email in the directory: look for one on the company's own website.
                ScrapeProspectJob::dispatch($prospect->id, $this->countsTowardImport);
                $handedOff = true;
            }
        } catch (Throwable $e) {
            $prospect->update([
                'status'     => Prospect::STATUS_FAILED,
                'error'      => mb_substr($e->getMessage(), 0, 255),
                'scraped_at' => now(),
            ]);
        } finally {
            if ($this->countsTowardImport && !$handedOff) {
                ProspectImport::markProcessed($prospect->prospect_import_id);
            }
        }
    }

    /** At most one request per second to the same directory, however many workers run. */
    private function waitForTurn(string $host): void
    {
        $deadline = microtime(true) + 60;
        while (!Cache::add('directory-visit:' . $host, true, 1) && microtime(true) < $deadline) {
            usleep(300_000);
        }
    }
}
