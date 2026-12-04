<?php

namespace Tests\Feature;

use App\Jobs\DiscoverDirectoryPageJob;
use App\Models\MarketingSuppression;
use App\Models\Prospect;
use App\Models\ProspectImport;
use App\Models\User;
use App\Services\Prospecting\UrlGuard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class DirectoryImportTest extends TestCase
{
    use RefreshDatabase;

    private const DIR = 'https://dir.example.ca';

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(new User(['name' => 'Admin']));
        config(['services.chrome.path' => '', 'services.anthropic.key' => '']);

        // Pretend every hostname resolves to a public IP instead of doing real DNS lookups.
        $this->app->instance(UrlGuard::class, new class extends UrlGuard {
            protected function resolve(string $host): array
            {
                return ['93.184.216.34'];
            }
        });
    }

    private function html(string $body): \GuzzleHttp\Promise\PromiseInterface
    {
        return Http::response(
            "<html><head><title>Builders Directory</title></head><body>{$body}<footer>Directory office: <a href=\"mailto:info@example.ca\">info@example.ca</a> (905) 555-0100</footer></body></html>",
            200,
            ['Content-Type' => 'text/html; charset=UTF-8'],
        );
    }

    private function member(string $slug, string $name): string
    {
        return "<div class=\"listing\"><a href=\"/members/{$slug}\">{$name}</a></div>";
    }

    private function fakeDirectory(): void
    {
        Http::fake([
            self::DIR . '/robots.txt'          => Http::response("User-agent: *\nDisallow: /private", 200),
            self::DIR . '/members?page=1'      => $this->html('<h1>Builders</h1>'
                . $this->member('acme-tree', 'Acme Tree Care') . $this->member('bob-builds', 'Bob Builds')
                . $this->member('closed-co', 'Quiet Homes') . '<a href="/members?page=2" rel="next">Next</a>'),
            self::DIR . '/members?page=2'      => $this->html('<h1>Builders</h1>'
                . $this->member('acme-tree', 'Acme Tree Care') . $this->member('opted-out', 'Opted Out Ltd')
                . $this->member('acme-west', 'Acme Tree Care West')),
            self::DIR . '/members/acme-tree'   => $this->html('<h1>Acme Tree Care</h1><p>(416) 555-0177 <a href="mailto:sales@acmetree.ca">sales@acmetree.ca</a></p>'),
            self::DIR . '/members/acme-west'   => $this->html('<h1>Acme Tree Care West</h1><p><a href="mailto:sales@acmetree.ca">sales@acmetree.ca</a></p>'),
            self::DIR . '/members/bob-builds'  => $this->html('<h1>Bob Builds</h1><p>Call 647-555-0123</p><a href="https://bobbuilds.ca">Website</a>'),
            self::DIR . '/members/closed-co'   => $this->html('<h1>Quiet Homes</h1><p>This listing may not be used for marketing or solicitation.</p>'),
            self::DIR . '/members/opted-out'   => $this->html('<h1>Opted Out Ltd</h1><a href="mailto:owner@optedout.ca">owner@optedout.ca</a>'),
            'https://bobbuilds.ca/robots.txt'  => Http::response('', 404),
            'https://bobbuilds.ca/'            => Http::response('<html><title>Bob Builds</title><body><a href="mailto:info@bobbuilds.ca">info@bobbuilds.ca</a></body></html>', 200, ['Content-Type' => 'text/html']),
            '*'                                => Http::response('Not found', 404),
        ]);
    }

    public function test_it_reads_every_page_and_listing_of_a_directory_link(): void
    {
        $this->fakeDirectory();
        MarketingSuppression::create(['email' => 'owner@optedout.ca', 'reason' => 'unsubscribed']);

        $this->postJson('/api/marketing/prospects/import-directory', ['url' => self::DIR . '/members?page=1'])->assertCreated();

        $import = ProspectImport::firstOrFail();
        $this->assertSame('completed', $import->status, (string) $import->error);
        $this->assertSame('directory', $import->type);
        $this->assertSame(2, $import->pages_read);
        $this->assertSame(5, $import->total_rows, 'the listing repeated on page 2 is saved once');
        $this->assertSame(5, $import->processed_rows);
        $this->assertSame('links', $import->plan['mode']);

        $byName = Prospect::all()->keyBy('company_name');

        $acme = $byName['Acme Tree Care'];
        $this->assertSame('found', $acme->status);
        $this->assertSame('sales@acmetree.ca', $acme->email);
        $this->assertSame(['sales@acmetree.ca'], $acme->emails, "the directory's own footer email is left out");
        $this->assertSame('(416) 555-0177', $acme->phone, "the directory's own phone is left out");
        $this->assertSame(self::DIR . '/members/acme-tree', $acme->source_url, 'where the email was published is recorded');
        $this->assertNotNull($acme->scraped_at);
        $this->assertNull($acme->website);

        $this->assertSame('duplicate', $byName['Acme Tree Care West']->status, 'same email as another company is not emailed twice');

        $bob = $byName['Bob Builds'];
        $this->assertSame('found', $bob->status);
        $this->assertSame('info@bobbuilds.ca', $bob->email, "found on the company's own website");
        $this->assertSame('bobbuilds.ca', $bob->domain);
        $this->assertSame('(647) 555-0123', $bob->phone, 'phone from the directory is kept');

        $this->assertSame('blocked', $byName['Quiet Homes']->status);
        $this->assertSame('duplicate', $byName['Opted Out Ltd']->status, 'unsubscribed addresses are never contacted');

        // Only the two clean contacts can be emailed.
        $this->assertSame(['info@bobbuilds.ca', 'sales@acmetree.ca'], Prospect::where('status', 'found')->orderBy('email')->pluck('email')->all());
        $this->getJson('/api/marketing/prospects?status=blocked')->assertOk()->assertJsonPath('meta.total', 1);
    }

    public function test_reading_the_same_directory_again_adds_nothing_new(): void
    {
        $this->fakeDirectory();
        $this->postJson('/api/marketing/prospects/import-directory', ['url' => self::DIR . '/members?page=1'])->assertCreated();
        $this->postJson('/api/marketing/prospects/import-directory', ['url' => self::DIR . '/members?page=1'])->assertCreated();

        $second = ProspectImport::latest('id')->first();
        $this->assertSame(0, $second->total_rows);
        $this->assertSame(5, $second->skipped_rows);
        $this->assertSame(5, Prospect::count());
    }

    public function test_links_that_cannot_or_must_not_be_read_are_refused(): void
    {
        Queue::fake();
        $this->fakeDirectory();

        $this->postJson('/api/marketing/prospects/import-directory', ['url' => 'not a link'])->assertStatus(422);
        $this->postJson('/api/marketing/prospects/import-directory', ['url' => 'http://localhost/admin'])->assertStatus(422);
        $this->postJson('/api/marketing/prospects/import-directory', ['url' => self::DIR . '/private/list'])
            ->assertStatus(422)->assertJsonFragment(['message' => 'This website does not allow automated visits to this page (robots.txt)']);
        Queue::assertNothingPushed();
    }

    public function test_a_site_that_blocks_bots_fails_with_a_clear_reason(): void
    {
        Http::fake([
            'https://blocked.example.ca/robots.txt' => Http::response('', 404),
            '*' => Http::response('Forbidden', 403, ['Content-Type' => 'text/html']),
        ]);

        $this->postJson('/api/marketing/prospects/import-directory', ['url' => 'https://blocked.example.ca/list'])->assertCreated();

        $import = ProspectImport::firstOrFail();
        $this->assertSame('failed', $import->status);
        $this->assertStringContainsString('blocks automated reading', $import->error);
        $this->assertSame(0, Prospect::count());
    }

    public function test_stopping_keeps_what_was_found(): void
    {
        Queue::fake();
        $import = ProspectImport::create(['type' => 'directory', 'file_name' => 'x', 'source_url' => self::DIR, 'status' => 'discovering', 'total_rows' => 2, 'processed_rows' => 2]);

        $this->postJson("/api/marketing/prospects/imports/{$import->id}/stop")->assertOk();

        $this->assertSame('completed', $import->fresh()->status);
        (new DiscoverDirectoryPageJob($import->id, self::DIR . '/members?page=2', 2))->handle(app(\App\Services\Prospecting\Directory\DirectoryReader::class), app(UrlGuard::class));
        $this->assertSame(0, $import->fresh()->pages_read, 'a stopped import reads no more pages');
    }
}
