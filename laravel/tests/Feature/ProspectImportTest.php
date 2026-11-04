<?php

namespace Tests\Feature;

use App\Jobs\ScrapeProspectJob;
use App\Models\MarketingSuppression;
use App\Models\Prospect;
use App\Models\ProspectImport;
use App\Models\User;
use App\Services\Prospecting\UrlGuard;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Queue;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;
use ZipArchive;

class ProspectImportTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        Sanctum::actingAs(new User(['name' => 'Admin']));
    }

    /** Pretend every hostname resolves to the given IP instead of doing real DNS lookups. */
    private function resolveTo(string $ip): void
    {
        $this->app->instance(UrlGuard::class, new class($ip) extends UrlGuard {
            public function __construct(private string $ip) {}

            protected function resolve(string $host): array
            {
                return [$this->ip];
            }
        });
    }

    private function fakeSite(): void
    {
        $html = fn (string $file) => Http::response(
            file_get_contents(base_path('tests/Fixtures/prospects/' . $file)), 200, ['Content-Type' => 'text/html; charset=UTF-8']
        );

        Http::fake([
            'https://www.greenvalleypm.ca/robots.txt' => Http::response("User-agent: *\nDisallow: /wp-admin/", 200),
            'https://www.greenvalleypm.ca/'           => $html('home.html'),
            'https://www.greenvalleypm.ca/contact'    => $html('contact.html'),
            '*'                                       => Http::response('Not found', 404),
        ]);
    }

    private function xlsx(array $rows): UploadedFile
    {
        $path   = tempnam(sys_get_temp_dir(), 'xlsx');
        $shared = [];
        $sheet  = '';
        foreach ($rows as $r => $row) {
            $sheet .= '<row r="' . ($r + 1) . '">';
            foreach ($row as $c => $value) {
                $shared[] = htmlspecialchars($value);
                $sheet   .= '<c r="' . chr(65 + $c) . ($r + 1) . '" t="s"><v>' . (count($shared) - 1) . '</v></c>';
            }
            $sheet .= '</row>';
        }

        $zip = new ZipArchive();
        $zip->open($path, ZipArchive::CREATE | ZipArchive::OVERWRITE);
        $zip->addFromString('xl/workbook.xml', '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="Leads" sheetId="1" r:id="rId1"/></sheets></workbook>');
        $zip->addFromString('xl/_rels/workbook.xml.rels', '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/></Relationships>');
        $zip->addFromString('xl/sharedStrings.xml', '<sst xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">' . implode('', array_map(fn ($s) => "<si><t>{$s}</t></si>", $shared)) . '</sst>');
        $zip->addFromString('xl/worksheets/sheet1.xml', '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>' . $sheet . '</sheetData></worksheet>');
        $zip->close();

        return new UploadedFile($path, 'leads.xlsx', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', null, true);
    }

    public function test_excel_upload_queues_one_job_per_new_website(): void
    {
        Queue::fake();
        Prospect::create(['website' => 'https://oldclient.com/', 'domain' => 'oldclient.com', 'status' => 'found']);

        $file = $this->xlsx([
            ['Company', 'Website'],
            ['Green Valley PM', 'https://www.greenvalleypm.ca/home'],
            ['Same site again', 'greenvalleypm.ca'],
            ['Old Client', 'www.oldclient.com'],
            ['Oakline', 'oaklinearbor.com'],
            ['No site here', 'call us'],
            ['Local trick', 'http://localhost/admin'],
        ]);

        $response = $this->post('/api/marketing/prospects/import', ['file' => $file], ['Accept' => 'application/json']);

        $response->assertCreated()
            ->assertJson(['queued' => 2, 'skipped' => 1, 'invalid' => 2]);

        $this->assertDatabaseHas('prospects', ['domain' => 'greenvalleypm.ca', 'company_name' => 'Green Valley PM', 'website' => 'https://www.greenvalleypm.ca/home']);
        $this->assertDatabaseHas('prospects', ['domain' => 'oaklinearbor.com', 'website' => 'https://oaklinearbor.com/']);
        $this->assertDatabaseHas('prospect_imports', ['file_name' => 'leads.xlsx', 'total_rows' => 2, 'skipped_rows' => 1]);
        Queue::assertPushed(ScrapeProspectJob::class, 2);
    }

    public function test_csv_without_header_is_accepted(): void
    {
        Queue::fake();
        $file = UploadedFile::fake()->createWithContent('sites.csv', "greenvalleypm.ca\noaklinearbor.com\n");

        $this->post('/api/marketing/prospects/import', ['file' => $file], ['Accept' => 'application/json'])
            ->assertCreated()
            ->assertJson(['queued' => 2]);
    }

    public function test_upload_requires_authentication(): void
    {
        $this->app['auth']->forgetGuards();

        $this->postJson('/api/marketing/prospects/import', [])->assertUnauthorized();
    }

    public function test_scrape_job_finds_best_email_and_completes_import(): void
    {
        $this->resolveTo('93.184.216.34');
        $this->fakeSite();

        $import   = ProspectImport::create(['file_name' => 'x.xlsx', 'total_rows' => 1]);
        $prospect = Prospect::create([
            'prospect_import_id' => $import->id, 'website' => 'https://www.greenvalleypm.ca/',
            'domain' => 'greenvalleypm.ca', 'status' => 'pending',
        ]);

        ScrapeProspectJob::dispatchSync($prospect->id);

        $prospect->refresh();
        $this->assertSame('found', $prospect->status);
        $this->assertSame('info@greenvalleypm.ca', $prospect->email);
        $this->assertSame('https://www.greenvalleypm.ca/contact', $prospect->source_url);
        $this->assertSame('Green Valley Property Management', $prospect->company_name);
        $this->assertSame('(905) 555-0142', $prospect->phone);
        $this->assertSame('Mississauga', $prospect->city);
        $this->assertSame('completed', $import->fresh()->status);
        $this->assertSame(1, $import->fresh()->processed_rows);
    }

    public function test_unsubscribed_emails_are_skipped(): void
    {
        $this->resolveTo('93.184.216.34');
        $this->fakeSite();
        MarketingSuppression::create(['email' => 'info@greenvalleypm.ca', 'reason' => 'unsubscribed']);

        $prospect = Prospect::create(['website' => 'https://www.greenvalleypm.ca/', 'domain' => 'greenvalleypm.ca']);
        ScrapeProspectJob::dispatchSync($prospect->id);

        $this->assertSame('contact@greenvalleypm.ca', $prospect->fresh()->email);
    }

    public function test_private_network_addresses_are_never_fetched(): void
    {
        $this->resolveTo('10.0.0.5');
        Http::fake();

        $prospect = Prospect::create(['website' => 'https://internal.example.com/', 'domain' => 'internal.example.com']);
        ScrapeProspectJob::dispatchSync($prospect->id);

        $this->assertSame('failed', $prospect->fresh()->status);
        Http::assertNothingSent();
    }

    public function test_robots_txt_blocking_everything_is_respected(): void
    {
        $this->resolveTo('93.184.216.34');
        Http::fake([
            'https://blocked.ca/robots.txt' => Http::response("User-agent: *\nDisallow: /", 200),
            '*' => Http::response('<html></html>', 200, ['Content-Type' => 'text/html']),
        ]);

        $prospect = Prospect::create(['website' => 'https://blocked.ca/', 'domain' => 'blocked.ca']);
        ScrapeProspectJob::dispatchSync($prospect->id);

        $this->assertSame('failed', $prospect->fresh()->status);
        $this->assertStringContainsString('robots.txt', $prospect->fresh()->error);
    }

    public function test_index_filters_and_export_escapes_formulas(): void
    {
        Prospect::create(['website' => 'https://a.ca/', 'domain' => 'a.ca', 'status' => 'found', 'email' => 'info@a.ca', 'company_name' => '=HYPERLINK("x")']);
        Prospect::create(['website' => 'https://b.ca/', 'domain' => 'b.ca', 'status' => 'failed']);

        $this->getJson('/api/marketing/prospects?status=found')
            ->assertOk()
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('counts.found', 1)
            ->assertJsonPath('counts.failed', 1);

        $csv = $this->get('/api/marketing/prospects/export?status=found')->streamedContent();
        $this->assertStringContainsString("'=HYPERLINK", $csv);
        $this->assertStringNotContainsString('b.ca', $csv);
    }
}
