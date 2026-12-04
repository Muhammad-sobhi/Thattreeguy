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
 * Reads one page of a directory link, saves its listings as prospects
 * (inactive and already-known businesses are skipped) and queues the next page.
 */
class DiscoverDirectoryPageJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public const MAX_PAGES    = 500;
    public const MAX_LISTINGS = 10000;

    public int $tries = 1;
    public int $timeout = 160;

    public function __construct(
        public int $importId,
        public ?string $pageUrl = null, // null = first page (the link that was entered)
        public int $pageNumber = 1,
        public ?string $previousPageHash = null,
    ) {}

    public function handle(DirectoryReader $reader, UrlGuard $guard): void
    {
        // Some directories return tens of thousands of listings in one response.
        ini_set('memory_limit', '1024M');

        $import = ProspectImport::find($this->importId);
        if (!$import || $import->status !== 'discovering') {
            return;
        }

        try {
            if ($this->pageNumber === 1) {
                $result = $reader->analyze($import->source_url);
                $import->update([
                    'plan'      => $result['plan'],
                    'file_name' => mb_substr($result['title'] ?: $import->file_name, 0, 255),
                ]);
            } else {
                $result = $reader->readPage($import->plan, $this->pageUrl);
            }
        } catch (Throwable $e) {
            if ($this->pageNumber === 1) {
                $import->update(['status' => 'failed', 'error' => mb_substr($e->getMessage(), 0, 255)]);

                return;
            }
            // Later pages failing: keep what was found so far.
            $import->update(['error' => mb_substr('Stopped at page ' . $this->pageNumber . ': ' . $e->getMessage(), 0, 255)]);
            $this->finish($import);

            return;
        }

        // Some directories ignore the page number and return the same list again.
        $hash = md5(json_encode(array_map(fn ($e) => [$e['detail_url'] ?? null, $e['name'] ?? null, $e['email'] ?? null], $result['entries'])));

        $new = $hash === $this->previousPageHash ? 0 : $this->store($import, $result['entries'], $this->pageUrl ?? $import->source_url, $guard);
        $import->increment('pages_read');
        $import->refresh();

        $next = $result['next_url'] ?? null;
        $more = $next !== null
            && $new > 0
            && $this->pageNumber < self::MAX_PAGES
            && $import->total_rows < self::MAX_LISTINGS;

        if ($more) {
            // A short pause between pages keeps the load on the directory light.
            static::dispatch($import->id, $next, $this->pageNumber + 1, $hash)->delay(now()->addSeconds(2));
        } else {
            $this->finish($import);
        }
    }

    /**
     * Save new listings and queue their details. Returns how many listings on
     * this page were new to this import (0 means the pages repeat).
     */
    private function store(ProspectImport $import, array $entries, string $pageUrl, UrlGuard $guard): int
    {
        $plan    = $import->plan ?? [];
        $unseen  = 0;
        $created = 0;
        $skipped = 0;
        $room    = self::MAX_LISTINGS - $import->total_rows;
        $seen    = [];

        $blank = ['name' => null, 'email' => null, 'emails' => [], 'phone' => null, 'website' => null, 'city' => null,
            'address' => null, 'status' => null, 'parent' => null, 'detail_url' => null, 'page_url' => null];

        // Counters are saved even if something fails half-way, so progress stays correct.
        try {
            foreach ($entries as $entry) {
                if ($room <= 0) {
                    break;
                }
                $entry += $blank;
                $name = $entry['name'] ?? null;
                if (!$name && !$entry['email'] && !$entry['detail_url']) {
                    continue;
                }

                $key = $entry['detail_url'] ?? ($entry['email'] ?? '') . '|' . mb_strtolower($name ?? '') . '|' . mb_strtolower($entry['city'] ?? '');
                if (isset($seen[$key])) {
                    continue;
                }
                $seen[$key] = true;

                // Not operating any more (expired, revoked, closed...).
                if (RecordMapper::isInactive($entry['status'] ?? null)) {
                    $unseen++;
                    $skipped++;
                    continue;
                }
                if ($entry['detail_url'] && Prospect::where('prospect_import_id', $import->id)->where('detail_url', $entry['detail_url'])->exists()) {
                    continue;
                }
                $unseen++;

                // Already in the list from another import.
                $website = $entry['website'] ? $guard->normalize($entry['website']) : null;
                $domain  = $website ? $guard->domain($website) : null;
                if (($entry['detail_url'] && Prospect::where('detail_url', $entry['detail_url'])->exists())
                    || ($domain && Prospect::where('domain', $domain)->exists())) {
                    // Count each known listing once, even if the directory shows it on several pages.
                    $knownKey = 'directory-import:' . $import->id . ':known:' . md5($key);
                    if (Cache::add($knownKey, true, now()->addDay())) {
                        $skipped++;
                    }
                    continue;
                }
                $room--;

                $emails = array_values(array_filter($entry['emails'] ?? [], fn ($e) => !Prospect::emailIsKnown($e)));
                $readDetails = $entry['detail_url'] && $entry['email'] === null;

                $status = match (true) {
                    $emails !== []           => Prospect::STATUS_FOUND,
                    ($entry['emails'] ?? []) !== [] => Prospect::STATUS_DUPLICATE,
                    $readDetails || $website => Prospect::STATUS_PENDING,
                    default                  => Prospect::STATUS_NO_EMAIL,
                };

                $prospect = Prospect::create([
                    'prospect_import_id' => $import->id,
                    'website'        => $website,
                    'domain'         => $domain,
                    'company_name'   => $name ? mb_substr($name, 0, 255) : null,
                    'email'          => $emails[0] ?? null,
                    'emails'         => $entry['emails'] ?? [],
                    'phone'          => $entry['phone'] ?? null,
                    'address'        => $entry['address'] ?? null,
                    'city'           => $entry['city'] ?? null,
                    'description'    => ($entry['parent'] ?? null) ? mb_substr('Part of ' . $entry['parent'], 0, 500) : null,
                    'listing_status' => isset($entry['status']) ? mb_substr($entry['status'], 0, 100) : null,
                    // Where the contact was published: kept as the record of where each email came from.
                    'source_url'     => mb_substr($entry['page_url'] ?? (($plan['mode'] ?? null) !== 'json' ? $entry['detail_url'] : null) ?? $pageUrl, 0, 255),
                    'detail_url'     => $entry['detail_url'] ? mb_substr($entry['detail_url'], 0, 768) : null,
                    'status'         => $status,
                    'error'          => $status === Prospect::STATUS_DUPLICATE ? 'Email already in subscribers, clients, prospects or unsubscribe list' : null,
                    'scraped_at'     => $status === Prospect::STATUS_PENDING ? null : now(),
                ]);
                $created++;

                if ($readDetails) {
                    ScrapeDirectoryEntryJob::dispatch($prospect->id);
                } elseif ($status === Prospect::STATUS_PENDING) {
                    ScrapeProspectJob::dispatch($prospect->id);
                }

                if ($status !== Prospect::STATUS_PENDING) {
                    $import->increment('processed_rows');
                }
            }
        } finally {
            $import->increment('total_rows', $created);
            $import->increment('skipped_rows', $skipped);
        }

        return $unseen;
    }

    /** An unexpected error: keep the listings saved so far instead of leaving the import stuck. */
    public function failed(?Throwable $e): void
    {
        $import = ProspectImport::find($this->importId);
        if (!$import || $import->status !== 'discovering') {
            return;
        }
        $import->update(['error' => mb_substr('Stopped at page ' . $this->pageNumber . ': ' . ($e?->getMessage() ?? 'unexpected error'), 0, 255)]);
        $import->total_rows === 0 && $this->pageNumber === 1
            ? $import->update(['status' => 'failed'])
            : $this->finish($import->fresh());
    }

    private function finish(ProspectImport $import): void
    {
        $import->update(['status' => 'processing']);
        ProspectImport::whereKey($import->id)
            ->whereColumn('processed_rows', '>=', 'total_rows')
            ->update(['status' => 'completed']);
    }
}
