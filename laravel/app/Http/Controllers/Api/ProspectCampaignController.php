<?php
namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Jobs\PersonalizeProspectEmailJob;
use App\Jobs\SendProspectEmailJob;
use App\Models\MarketingSuppression;
use App\Models\Prospect;
use App\Models\ProspectCampaign;
use App\Models\ProspectEmail;
use App\Services\Ai\ProspectAi;
use App\Services\Outreach\OutreachSender;
use App\Services\Outreach\TemplatePersonalizer;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Throwable;

class ProspectCampaignController extends Controller
{
    private const TEMPLATE_RULES = [
        'subject'    => 'required|string|max:200',
        'body'       => 'required|string|max:10000',
        'offer_text' => 'nullable|string|max:255',
        'cta_text'   => 'nullable|string|max:60',
        'cta_url'    => 'nullable|string|max:255',
        'image_url'  => 'nullable|string|max:255',
    ];

    public function index(OutreachSender $sender, ProspectAi $ai)
    {
        $campaigns = ProspectCampaign::latest('id')->get()->map(fn ($c) => $this->withCounts($c));

        return response()->json([
            'campaigns' => $campaigns,
            'sending'   => [
                'configured'     => $sender->isConfigured(),
                'mailboxes'      => count($sender->mailboxes()),
                'daily_capacity' => $sender->dailyCapacity(),
            ],
            'ai_enabled' => $ai->isEnabled(),
        ]);
    }

    public function store(Request $request, TemplatePersonalizer $personalizer, ProspectAi $ai)
    {
        $validated = $request->validate(self::TEMPLATE_RULES + [
            'name'           => 'required|string|max:120',
            'prospect_ids'   => 'required_without:all_found|array|max:5000',
            'prospect_ids.*' => 'integer',
            'all_found'      => 'nullable|boolean',
            'category'       => 'nullable|string|max:50',
            'ai_personalize' => 'nullable|boolean',
        ]);

        if (!empty($validated['ai_personalize']) && !$ai->isEnabled()) {
            return response()->json(['message' => 'AI is not configured (ANTHROPIC_API_KEY is empty).'], 422);
        }

        // Only prospects with an email that were never contacted and haven't unsubscribed.
        $prospects = Prospect::where('status', Prospect::STATUS_FOUND)
            ->whereNotNull('email')
            ->whereNull('last_contacted_at')
            ->whereNotIn('email', MarketingSuppression::select('email'))
            ->when(empty($validated['all_found']), fn ($q) => $q->whereIn('id', $validated['prospect_ids'] ?? []))
            ->when(!empty($validated['all_found']) && !empty($validated['category']), fn ($q) => $q->where('category', $validated['category']))
            ->get();

        if ($prospects->isEmpty()) {
            return response()->json(['message' => 'None of the selected prospects can be emailed (no email, already contacted, or unsubscribed).'], 422);
        }

        $campaign = DB::transaction(function () use ($validated, $prospects, $personalizer) {
            $campaign = ProspectCampaign::create($this->templateFields($validated) + [
                'name'           => $validated['name'],
                'ai_personalize' => !empty($validated['ai_personalize']),
            ]);
            foreach ($prospects->unique('email') as $prospect) {
                // The template version is the draft until (and unless) AI rewrites it.
                $campaign->emails()->create([
                    'prospect_id' => $prospect->id,
                    'email'       => $prospect->email,
                    'subject'     => $personalizer->render($campaign->subject, $prospect),
                    'body'        => $personalizer->render($campaign->body, $prospect),
                    'ai_status'   => $campaign->ai_personalize ? 'pending' : null,
                ]);
            }
            return $campaign;
        });

        $this->queueAiRewrites($campaign);

        $requested = empty($validated['all_found']) ? count($validated['prospect_ids']) : $prospects->count();

        return response()->json([
            'message'  => "{$campaign->emails()->count()} drafts ready for review",
            'campaign' => $this->withCounts($campaign),
            'excluded' => max(0, $requested - $campaign->emails()->count()),
        ], 201);
    }

    public function show(Request $request, $id)
    {
        $campaign = ProspectCampaign::findOrFail($id);
        $emails = $campaign->emails()
            ->with('prospect:id,company_name,domain,city')
            ->when($request->query('status'), fn ($q, $status) => $q->where('status', $status))
            ->orderBy('id')
            ->paginate(50);

        return response()->json([
            'campaign' => $this->withCounts($campaign),
            'emails'   => $emails->items(),
            'meta'     => ['current_page' => $emails->currentPage(), 'last_page' => $emails->lastPage(), 'total' => $emails->total()],
        ]);
    }

    /** Change the template of a draft campaign; every draft is rewritten from it. */
    public function update(Request $request, TemplatePersonalizer $personalizer, $id)
    {
        $campaign  = ProspectCampaign::findOrFail($id);
        $validated = $request->validate(self::TEMPLATE_RULES + ['name' => 'required|string|max:120']);

        if ($campaign->status !== 'draft') {
            return response()->json(['message' => 'Only campaigns that have not started sending can be edited.'], 422);
        }

        DB::transaction(function () use ($campaign, $validated, $personalizer) {
            $campaign->update($this->templateFields($validated) + ['name' => $validated['name']]);
            foreach ($campaign->emails()->where('status', 'draft')->with('prospect')->get() as $email) {
                if ($email->prospect) {
                    $email->update([
                        'subject'   => $personalizer->render($campaign->subject, $email->prospect),
                        'body'      => $personalizer->render($campaign->body, $email->prospect),
                        'ai_status' => $campaign->ai_personalize ? 'pending' : null,
                        'error'     => null,
                    ]);
                }
            }
        });

        $this->queueAiRewrites($campaign);

        return response()->json(['message' => 'All drafts updated', 'campaign' => $this->withCounts($campaign->fresh())]);
    }

    public function updateEmail(Request $request, $id)
    {
        $email     = ProspectEmail::findOrFail($id);
        $validated = $request->validate([
            'subject' => 'required|string|max:200',
            'body'    => 'required|string|max:10000',
        ]);

        if ($email->status !== 'draft') {
            return response()->json(['message' => 'Only drafts can be edited.'], 422);
        }
        $email->update($validated);

        return response()->json($email);
    }

    public function destroyEmail($id)
    {
        $email = ProspectEmail::findOrFail($id);
        if (!in_array($email->status, ['draft', 'approved'], true)) {
            return response()->json(['message' => 'This email was already processed.'], 422);
        }
        $email->delete();

        return response()->json(['message' => 'Removed from campaign']);
    }

    /** The exact HTML the recipient will get. */
    public function preview($id)
    {
        $email    = ProspectEmail::with('campaign')->findOrFail($id);
        $campaign = $email->campaign;

        return response(view('emails.marketing', [
            'body'            => $email->body,
            'offer_text'      => $campaign->offer_text,
            'cta_text'        => $campaign->cta_text,
            'cta_url'         => $campaign->cta_url,
            'image_url'       => $campaign->image_url,
            'unsubscribe_url' => $email->unsubscribeUrl(),
        ])->render());
    }

    public function sendTest(Request $request, OutreachSender $sender, $id)
    {
        $validated = $request->validate(['email' => 'required|email']);
        $campaign  = ProspectCampaign::findOrFail($id);
        $email     = $campaign->emails()->orderBy('id')->firstOrFail();

        try {
            $sender->sendTest($email, $validated['email']);
        } catch (Throwable $e) {
            report($e);
            return response()->json(['message' => 'Test email could not be sent: ' . $e->getMessage()], 422);
        }

        return response()->json(['message' => "Test email sent to {$validated['email']}"]);
    }

    public function approve(OutreachSender $sender, $id)
    {
        $campaign = ProspectCampaign::findOrFail($id);
        if ($campaign->status !== 'draft') {
            return response()->json(['message' => 'This campaign was already approved.'], 422);
        }
        if (!$sender->isConfigured()) {
            return response()->json(['message' => 'No outreach mailbox is configured on the server yet.'], 422);
        }

        if ($campaign->emails()->where('ai_status', 'pending')->exists()) {
            return response()->json(['message' => 'AI is still writing some emails. Approve once they are ready.'], 422);
        }

        $ids = $campaign->emails()->where('status', 'draft')->orderBy('id')->pluck('id');
        if ($ids->isEmpty()) {
            return response()->json(['message' => 'There are no drafts to approve.'], 422);
        }

        DB::transaction(function () use ($campaign, $ids) {
            ProspectEmail::whereIn('id', $ids)->update(['status' => 'approved']);
            $campaign->update(['status' => 'sending', 'approved_at' => now()]);
        });

        // Spread the jobs out so mailboxes aren't all woken at once; each job
        // still checks limits itself before sending.
        $step = max(1, intdiv((int) config('outreach.min_gap_seconds'), max(1, count($sender->mailboxes()))));
        foreach ($ids->values() as $i => $emailId) {
            SendProspectEmailJob::dispatch($emailId)->delay(now()->addSeconds($i * $step));
        }

        $days = (int) ceil($ids->count() / max(1, $sender->dailyCapacity()));

        return response()->json([
            'message'  => "{$ids->count()} emails approved. Sending during business hours" . ($days > 1 ? " over about {$days} working days." : '.'),
            'campaign' => $this->withCounts($campaign->fresh()),
        ]);
    }

    public function pause($id)
    {
        $campaign = ProspectCampaign::where('status', 'sending')->findOrFail($id);
        $campaign->update(['status' => 'paused']);

        return response()->json(['message' => 'Campaign paused', 'campaign' => $this->withCounts($campaign)]);
    }

    public function resume($id)
    {
        $campaign = ProspectCampaign::where('status', 'paused')->findOrFail($id);
        $campaign->update(['status' => 'sending']);

        return response()->json(['message' => 'Campaign resumed', 'campaign' => $this->withCounts($campaign)]);
    }

    public function destroy($id)
    {
        $campaign = ProspectCampaign::findOrFail($id);
        if ($campaign->status === 'sending') {
            return response()->json(['message' => 'Pause the campaign before deleting it.'], 422);
        }
        $campaign->delete();

        return response()->json(['message' => 'Campaign deleted']);
    }

    /** Write a reusable template (with {{company}} / {{city}}) from a short brief. */
    public function aiTemplate(Request $request, ProspectAi $ai)
    {
        $validated = $request->validate([
            'category' => 'nullable|string|in:' . implode(',', array_keys(ProspectAi::CATEGORIES)),
            'goal'     => 'required|string|max:500',
            'offer'    => 'nullable|string|max:200',
        ]);

        if (!$ai->isEnabled()) {
            return response()->json(['message' => 'AI is not configured (ANTHROPIC_API_KEY is empty).'], 422);
        }

        try {
            return response()->json($ai->writeTemplate($validated['category'] ?? null, $validated['goal'], $validated['offer'] ?? null));
        } catch (Throwable $e) {
            report($e);
            return response()->json(['message' => 'AI could not write the template: ' . $e->getMessage()], 422);
        }
    }

    private function queueAiRewrites(ProspectCampaign $campaign): void
    {
        if (!$campaign->ai_personalize) {
            return;
        }
        $campaign->emails()->where('ai_status', 'pending')->pluck('id')
            ->each(fn ($id) => PersonalizeProspectEmailJob::dispatch($id));
    }

    private function templateFields(array $validated): array
    {
        return [
            'subject'    => $validated['subject'],
            'body'       => $validated['body'],
            'offer_text' => $validated['offer_text'] ?? null,
            'cta_text'   => ($validated['cta_text'] ?? null) ?: 'Call Us',
            'cta_url'    => ($validated['cta_url'] ?? null) ?: 'tel:+16477122074',
            'image_url'  => $validated['image_url'] ?? null,
        ];
    }

    private function withCounts(ProspectCampaign $campaign): array
    {
        $counts = $campaign->emails()->selectRaw('status, COUNT(*) as total')->groupBy('status')->pluck('total', 'status');

        return $campaign->toArray() + [
            'counts' => [
                'total'    => (int) $counts->sum(),
                'draft'    => (int) ($counts['draft'] ?? 0),
                'approved' => (int) ($counts['approved'] ?? 0),
                'sent'     => (int) ($counts['sent'] ?? 0),
                'failed'   => (int) ($counts['failed'] ?? 0),
                'skipped'  => (int) ($counts['skipped'] ?? 0),
                'ai_pending' => $campaign->emails()->where('ai_status', 'pending')->count(),
            ],
        ];
    }
}
