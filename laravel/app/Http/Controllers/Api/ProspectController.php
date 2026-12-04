<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\ClassifyProspectJob;
use App\Jobs\DiscoverDirectoryPageJob;
use App\Jobs\ScrapeDirectoryEntryJob;
use App\Jobs\ScrapeProspectJob;
use App\Models\Prospect;
use App\Models\ProspectImport;
use App\Services\Ai\ProspectAi;
use App\Services\Prospecting\RobotsTxt;
use App\Services\Prospecting\SpreadsheetReader;
use App\Services\Prospecting\UrlGuard;
use Illuminate\Http\Request;
use RuntimeException;

class ProspectController extends Controller
{
    private const MAX_ROWS = 2000;

    public function index(Request $request, ProspectAi $ai)
    {
        $validated = $request->validate([
            'status'    => 'nullable|in:' . implode(',', Prospect::STATUSES),
            'category'  => 'nullable|string|max:50',
            'search'    => 'nullable|string|max:100',
            'import_id' => 'nullable|integer',
            'per_page'  => 'nullable|integer|min:10|max:200',
        ]);

        $prospects = $this->filtered($validated)
            ->latest('id')
            ->paginate($validated['per_page'] ?? 50);

        $counts = Prospect::selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return response()->json([
            'data'   => $prospects->items(),
            'meta'   => [
                'current_page' => $prospects->currentPage(),
                'last_page'    => $prospects->lastPage(),
                'total'        => $prospects->total(),
            ],
            'counts' => $counts,
            'ai'     => [
                'enabled'      => $ai->isEnabled(),
                'categories'   => ProspectAi::CATEGORIES,
                'unclassified' => $this->unclassified()->count(),
            ],
        ]);
    }

    /** Queue AI categorization for prospects that haven't been checked yet. */
    public function classify(ProspectAi $ai)
    {
        if (!$ai->isEnabled()) {
            return response()->json(['message' => 'AI is not configured (ANTHROPIC_API_KEY is empty).'], 422);
        }

        // Prospects scraped before AI was set up have no saved page text: re-check
        // their website first (the scrape job queues the categorization itself).
        $prospects = $this->unclassified()->get(['id', 'page_excerpt', 'website']);
        foreach ($prospects as $prospect) {
            $prospect->page_excerpt === null && $prospect->website
                ? ScrapeProspectJob::dispatch($prospect->id, false)
                : ClassifyProspectJob::dispatch($prospect->id);
        }

        return response()->json(['message' => "{$prospects->count()} prospects queued for AI categorization", 'queued' => $prospects->count()]);
    }

    private function unclassified()
    {
        return Prospect::whereNull('ai_checked_at')
            ->whereNotIn('status', [Prospect::STATUS_FAILED, Prospect::STATUS_PENDING]);
    }

    public function imports()
    {
        return response()->json(ProspectImport::latest('id')->limit(10)->get());
    }

    /** Read a business directory link page by page in the background. */
    public function importDirectory(Request $request, UrlGuard $guard, RobotsTxt $robots)
    {
        $validated = $request->validate([
            'url' => 'required|string|max:2048',
        ]);

        $url = trim($validated['url']);
        if (!preg_match('#^https?://#i', $url)) {
            $url = 'https://' . $url;
        }
        if (!filter_var($url, FILTER_VALIDATE_URL) || !$guard->normalize($url) || !$guard->isSafe($url)) {
            return response()->json(['message' => 'Enter a valid public web address (https://...)'], 422);
        }
        if (!$robots->allows($url)) {
            return response()->json(['message' => 'This website does not allow automated visits to this page (robots.txt)'], 422);
        }
        if (ProspectImport::where('type', 'directory')->where('source_url', $url)->whereIn('status', ['discovering', 'processing'])->exists()) {
            return response()->json(['message' => 'This link is already being read'], 422);
        }

        $import = ProspectImport::create([
            'type'       => 'directory',
            'file_name'  => mb_substr(parse_url($url, PHP_URL_HOST), 0, 255),
            'source_url' => $url,
            'status'     => 'discovering',
        ]);
        DiscoverDirectoryPageJob::dispatch($import->id);

        return response()->json([
            'message' => 'Reading the directory. Companies appear below as they are found',
            'import'  => $import,
        ], 201);
    }

    /** Stop reading more pages of a directory (listings already found are kept). */
    public function stopImport($id)
    {
        $import = ProspectImport::where('type', 'directory')->findOrFail($id);
        if ($import->status === 'discovering') {
            $import->update(['status' => 'processing', 'error' => 'Stopped by user']);
            ProspectImport::whereKey($import->id)->whereColumn('processed_rows', '>=', 'total_rows')->update(['status' => 'completed']);
        }

        return response()->json(['message' => 'Stopped reading new pages']);
    }

    public function import(Request $request, SpreadsheetReader $reader, UrlGuard $guard)
    {
        $request->validate([
            'file' => 'required|file|max:5120|mimes:xlsx,csv,txt',
        ]);

        $file = $request->file('file');

        try {
            $rows = $reader->read($file->getRealPath(), $file->getClientOriginalExtension(), self::MAX_ROWS + 1);
        } catch (RuntimeException $e) {
            return response()->json(['message' => $e->getMessage()], 422);
        }

        [$websites, $invalid] = $this->websitesFromRows($rows, $guard);
        if ($websites === []) {
            return response()->json(['message' => 'No website links were found in the file.'], 422);
        }

        $existing = Prospect::whereIn('domain', array_keys($websites))->pluck('domain')->all();
        $new      = array_diff_key($websites, array_flip($existing));

        $import = ProspectImport::create([
            'file_name'    => mb_substr($file->getClientOriginalName(), 0, 255),
            'total_rows'   => count($new),
            'skipped_rows' => count($existing),
            'status'       => $new ? 'processing' : 'completed',
        ]);

        foreach ($new as $domain => $row) {
            $prospect = Prospect::create([
                'prospect_import_id' => $import->id,
                'website'            => $row['url'],
                'domain'             => $domain,
                'company_name'       => $row['name'],
                'status'             => Prospect::STATUS_PENDING,
            ]);
            ScrapeProspectJob::dispatch($prospect->id);
        }

        return response()->json([
            'message'  => count($new) . ' websites queued' . ($existing ? ', ' . count($existing) . ' already in your list' : ''),
            'import'   => $import->fresh(),
            'queued'   => count($new),
            'skipped'  => count($existing),
            'invalid'  => $invalid,
        ], 201);
    }

    public function retry($id)
    {
        $prospect = Prospect::findOrFail($id);

        // Directory listings are read again from the directory; others from their website.
        $fromDirectory = $prospect->detail_url && $prospect->import?->plan && (!$prospect->website || $prospect->status === Prospect::STATUS_FAILED);
        if (!$fromDirectory && !$prospect->website) {
            return response()->json(['message' => 'This listing has no website to check'], 422);
        }

        $prospect->update(['status' => Prospect::STATUS_PENDING, 'error' => null]);
        $fromDirectory
            ? ScrapeDirectoryEntryJob::dispatch($prospect->id, false)
            : ScrapeProspectJob::dispatch($prospect->id, false);

        return response()->json(['message' => 'Queued for another check']);
    }

    public function destroy($id)
    {
        Prospect::findOrFail($id)->delete();
        return response()->json(['message' => 'Prospect removed']);
    }

    public function export(Request $request)
    {
        $validated = $request->validate([
            'status'    => 'nullable|in:' . implode(',', Prospect::STATUSES),
            'category'  => 'nullable|string|max:50',
            'search'    => 'nullable|string|max:100',
            'import_id' => 'nullable|integer',
        ]);

        $query = $this->filtered($validated)->latest('id');

        return response()->streamDownload(function () use ($query) {
            $out = fopen('php://output', 'w');
            fputcsv($out, ['Company', 'Website', 'Email', 'All Emails', 'Phone', 'Address', 'City', 'Type', 'Summary', 'Status', 'Listing Status', 'Email Found On', 'Found At', 'Notes'], ',', '"', '');
            $query->chunk(500, function ($prospects) use ($out) {
                foreach ($prospects as $p) {
                    fputcsv($out, array_map([$this, 'csvSafe'], [
                        $p->company_name, $p->website, $p->email, implode('; ', $p->emails ?? []),
                        $p->phone, $p->address, $p->city, ProspectAi::CATEGORIES[$p->category] ?? '', $p->summary,
                        $p->status, $p->listing_status, $p->source_url, $p->scraped_at?->toDateTimeString(), $p->error,
                    ]), ',', '"', '');
                }
            });
            fclose($out);
        }, 'prospects-' . now()->format('Y-m-d') . '.csv', ['Content-Type' => 'text/csv']);
    }

    private function filtered(array $filters)
    {
        return Prospect::query()
            ->when($filters['status'] ?? null, fn ($q, $status) => $q->where('status', $status))
            ->when($filters['category'] ?? null, fn ($q, $category) => $category === 'none' ? $q->whereNull('category') : $q->where('category', $category))
            ->when($filters['import_id'] ?? null, fn ($q, $id) => $q->where('prospect_import_id', $id))
            ->when($filters['search'] ?? null, function ($q, $search) {
                $q->where(fn ($q) => $q->where('company_name', 'like', "%{$search}%")
                    ->orWhere('domain', 'like', "%{$search}%")
                    ->orWhere('email', 'like', "%{$search}%")
                    ->orWhere('city', 'like', "%{$search}%"));
            });
    }

    /**
     * Each row may have the website in any column; a header such as
     * "Company" / "Name" marks an optional company-name column.
     *
     * @return array{0: array<string, array{url: string, name: ?string}>, 1: int}
     */
    private function websitesFromRows(array $rows, UrlGuard $guard): array
    {
        $nameColumn = null;
        foreach ($rows[0] ?? [] as $i => $header) {
            if (preg_match('/^(company|company name|business|business name|name)$/i', trim($header))) {
                $nameColumn = $i;
            }
        }

        $websites = [];
        $invalid  = 0;
        foreach (array_slice($rows, 0, self::MAX_ROWS + 1) as $index => $row) {
            $url = null;
            foreach ($row as $col => $cell) {
                if ($col !== $nameColumn && preg_match('/[a-z0-9-]\.[a-z]{2,}/i', $cell) && ($url = $guard->normalize($cell))) {
                    break;
                }
            }

            if (!$url) {
                // The header row and blank rows are expected to have no link.
                if ($index > 0 && array_filter($row, fn ($c) => $c !== '')) {
                    $invalid++;
                }
                continue;
            }

            $domain = $guard->domain($url);
            $name   = $nameColumn !== null ? trim($row[$nameColumn] ?? '') : '';
            $websites[$domain] ??= ['url' => $url, 'name' => $name !== '' ? mb_substr($name, 0, 255) : null];

            if (count($websites) >= self::MAX_ROWS) {
                break;
            }
        }

        return [$websites, $invalid];
    }

    /** Stop spreadsheet apps from running cell values as formulas. */
    private function csvSafe(?string $value): string
    {
        $value = (string) $value;

        return preg_match('/^[=+\-@\t\r]/', $value) ? "'" . $value : $value;
    }
}
