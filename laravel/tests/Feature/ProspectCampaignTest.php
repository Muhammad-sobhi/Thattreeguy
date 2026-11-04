<?php

namespace Tests\Feature;

use App\Jobs\SendProspectEmailJob;
use App\Models\MarketingSuppression;
use App\Models\Prospect;
use App\Models\ProspectCampaign;
use App\Models\ProspectEmail;
use App\Models\User;
use App\Services\Outreach\OutreachSender;
use Carbon\CarbonImmutable;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class ProspectCampaignTest extends TestCase
{
    use RefreshDatabase;

    private array $template = [
        'name'    => 'HOA spring outreach',
        'subject' => 'Spring cleanup for {{company}}',
        'body'    => "Hi {{company}} team,\nWe maintain properties in {{city}}.",
    ];

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(new User(['name' => 'Admin']));
    }

    private function prospect(array $attributes = []): Prospect
    {
        static $n = 0;
        $n++;

        return Prospect::create($attributes + [
            'website' => "https://site{$n}.ca/", 'domain' => "site{$n}.ca", 'status' => 'found',
            'email' => "info@site{$n}.ca", 'company_name' => "Company {$n}", 'city' => 'Mississauga',
        ]);
    }

    public function test_drafts_are_personalized_and_ineligible_prospects_excluded(): void
    {
        $ok         = $this->prospect();
        $noCity     = $this->prospect(['city' => null]);
        $contacted  = $this->prospect(['last_contacted_at' => now()]);
        $noEmail    = $this->prospect(['status' => 'no_email', 'email' => null]);
        $suppressed = $this->prospect();
        MarketingSuppression::create(['email' => $suppressed->email, 'reason' => 'unsubscribed']);

        $response = $this->postJson('/api/marketing/outreach-campaigns', $this->template + [
            'prospect_ids' => [$ok->id, $noCity->id, $contacted->id, $noEmail->id, $suppressed->id],
        ]);

        $response->assertCreated()->assertJson(['excluded' => 3, 'campaign' => ['counts' => ['draft' => 2]]]);

        $draft = ProspectEmail::where('prospect_id', $ok->id)->first();
        $this->assertSame('Spring cleanup for ' . $ok->company_name, $draft->subject);
        $this->assertSame("Hi {$ok->company_name} team,\nWe maintain properties in Mississauga.", $draft->body);
        $this->assertStringContainsString('in your area.', ProspectEmail::where('prospect_id', $noCity->id)->value('body'));
    }

    public function test_review_edit_remove_and_template_update(): void
    {
        $a = $this->prospect();
        $b = $this->prospect();
        $campaignId = $this->postJson('/api/marketing/outreach-campaigns', $this->template + ['all_found' => true])->json('campaign.id');
        $emails = ProspectEmail::orderBy('id')->get();

        $this->putJson("/api/marketing/outreach-emails/{$emails[0]->id}", ['subject' => 'Custom', 'body' => 'Custom body'])->assertOk();
        $this->deleteJson("/api/marketing/outreach-emails/{$emails[1]->id}")->assertOk();

        $preview = $this->get("/api/marketing/outreach-emails/{$emails[0]->id}/preview");
        $preview->assertOk()->assertSee('Custom body')->assertSee('Unsubscribe')->assertSee('/api/marketing/unsubscribe/', false);

        $this->putJson("/api/marketing/outreach-campaigns/{$campaignId}", ['subject' => 'New {{company}}'] + $this->template)->assertOk();
        $this->assertSame("New {$a->company_name}", $emails[0]->fresh()->subject);
        $this->assertSame(1, ProspectCampaign::find($campaignId)->emails()->count());
    }

    public function test_approve_all_queues_every_draft_and_locks_editing(): void
    {
        Queue::fake();
        $this->prospect();
        $this->prospect();
        $campaignId = $this->postJson('/api/marketing/outreach-campaigns', $this->template + ['all_found' => true])->json('campaign.id');

        $this->postJson("/api/marketing/outreach-campaigns/{$campaignId}/approve")
            ->assertOk()
            ->assertJsonPath('campaign.status', 'sending')
            ->assertJsonPath('campaign.counts.approved', 2);

        Queue::assertPushed(SendProspectEmailJob::class, 2);
        $this->postJson("/api/marketing/outreach-campaigns/{$campaignId}/approve")->assertStatus(422);
        $this->putJson("/api/marketing/outreach-campaigns/{$campaignId}", $this->template)->assertStatus(422);
    }

    public function test_send_job_sends_with_unsubscribe_headers_and_completes_campaign(): void
    {
        $prospect = $this->prospect();
        $campaign = ProspectCampaign::create($this->template + ['status' => 'sending']);
        $email = $campaign->emails()->create([
            'prospect_id' => $prospect->id, 'email' => $prospect->email, 'subject' => 'Hi', 'body' => 'Body', 'status' => 'approved',
        ]);

        // phpunit.xml sets MAIL_MAILER=array, so the real message (with headers) is kept in memory.
        SendProspectEmailJob::dispatchSync($email->id);

        $email->refresh();
        $this->assertSame('sent', $email->status);
        $this->assertNotNull($prospect->fresh()->last_contacted_at);
        $this->assertSame('completed', $campaign->fresh()->status);

        $sent = app('mail.manager')->mailer('array')->getSymfonyTransport()->messages()->first()->getOriginalMessage();
        $this->assertSame($prospect->email, $sent->getTo()[0]->getAddress());
        $this->assertStringContainsString($email->unsubscribe_token, $sent->getHeaders()->get('List-Unsubscribe')->getBodyAsString());
        $this->assertSame('List-Unsubscribe=One-Click', $sent->getHeaders()->get('List-Unsubscribe-Post')->getBodyAsString());
    }

    public function test_daily_limit_and_gap_are_respected(): void
    {
        config(['outreach.daily_limit' => 2, 'outreach.min_gap_seconds' => 180]);
        $sender = app(OutreachSender::class);
        $campaign = ProspectCampaign::create($this->template + ['status' => 'sending']);

        $campaign->emails()->create(['email' => 'a@x.ca', 'subject' => 's', 'body' => 'b', 'status' => 'sent', 'mailbox' => 'local-log', 'sent_at' => now()->subMinute()]);
        $this->assertNull($sender->acquireMailbox(), 'must wait for the minimum gap');

        $this->travel(5)->minutes();
        [$mailbox, $lock] = $sender->acquireMailbox();
        $this->assertSame('local-log', $mailbox['name']);
        $lock->release();

        $campaign->emails()->create(['email' => 'b@x.ca', 'subject' => 's', 'body' => 'b', 'status' => 'sent', 'mailbox' => 'local-log', 'sent_at' => now()->subMinutes(4)]);
        $this->assertNull($sender->acquireMailbox(), 'daily limit of 2 reached');
        $this->assertGreaterThan(60, $sender->secondsUntilCapacity());
    }

    public function test_sending_window_skips_nights_and_weekends_for_real_mailboxes(): void
    {
        config(['outreach.mailboxes' => [['name' => 'm@x.ca', 'username' => 'm@x.ca']]]);
        $sender = app(OutreachSender::class);

        $this->travelTo(CarbonImmutable::parse('2026-11-06 14:00', 'America/Toronto')); // Friday afternoon
        $this->assertSame(0, $sender->secondsUntilWindow());

        $this->travelTo(CarbonImmutable::parse('2026-11-06 18:00', 'America/Toronto')); // Friday evening → Monday 09:00
        $this->assertSame(63 * 3600, $sender->secondsUntilWindow());
    }

    public function test_paused_campaign_and_unsubscribed_address_are_not_sent(): void
    {
        Mail::fake();
        $campaign = ProspectCampaign::create($this->template + ['status' => 'paused']);
        $paused = $campaign->emails()->create(['email' => 'p@x.ca', 'subject' => 's', 'body' => 'b', 'status' => 'approved']);
        SendProspectEmailJob::dispatchSync($paused->id);
        $this->assertSame('approved', $paused->fresh()->status);

        $campaign->update(['status' => 'sending']);
        MarketingSuppression::create(['email' => 'p@x.ca']);
        SendProspectEmailJob::dispatchSync($paused->id);
        $this->assertSame('skipped', $paused->fresh()->status);
        Mail::assertNothingSent();
    }

    public function test_unsubscribe_page_and_one_click(): void
    {
        $campaign = ProspectCampaign::create($this->template);
        $email = $campaign->emails()->create(['email' => 'owner@hoa.ca', 'subject' => 's', 'body' => 'b', 'status' => 'approved']);
        $other = ProspectCampaign::create($this->template)->emails()->create(['email' => 'owner@hoa.ca', 'subject' => 's', 'body' => 'b']);

        $this->app['auth']->forgetGuards();

        $this->get('/api/marketing/unsubscribe/' . $email->unsubscribe_token)->assertOk()->assertSee('Unsubscribe?');
        $this->assertDatabaseMissing('marketing_suppressions', ['email' => 'owner@hoa.ca']);

        $this->post('/api/marketing/unsubscribe/' . $email->unsubscribe_token, ['List-Unsubscribe' => 'One-Click'])
            ->assertOk()->assertSee("You're unsubscribed", false);

        $this->assertDatabaseHas('marketing_suppressions', ['email' => 'owner@hoa.ca', 'reason' => 'unsubscribed']);
        $this->assertSame('skipped', $email->fresh()->status);
        $this->assertSame('skipped', $other->fresh()->status);
        $this->get('/api/marketing/unsubscribe/not-a-real-token')->assertNotFound();
    }

    public function test_campaign_routes_require_login(): void
    {
        $this->app['auth']->forgetGuards();
        $this->getJson('/api/marketing/outreach-campaigns')->assertUnauthorized();
    }
}
