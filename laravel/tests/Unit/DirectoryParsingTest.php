<?php

namespace Tests\Unit;

use App\Services\Prospecting\ContactExtractor;
use App\Services\Prospecting\Directory\DirectoryReader;
use App\Services\Prospecting\Directory\HtmlDirectoryParser;
use App\Services\Prospecting\Directory\RecordMapper;
use PHPUnit\Framework\TestCase;

class DirectoryParsingTest extends TestCase
{
    private function parser(): HtmlDirectoryParser
    {
        return new HtmlDirectoryParser(new ContactExtractor());
    }

    private function page(string $body): string
    {
        return '<html><head><title>Member Directory</title></head><body>'
            . '<header><nav><a href="/about">About</a><a href="/members/join">Join</a><a href="/events">Events</a></nav></header>'
            . $body
            . '<footer>Contact the chamber: <a href="mailto:info@chamber.ca">info@chamber.ca</a> (905) 555-0100</footer></body></html>';
    }

    public function test_it_finds_links_to_each_listing_and_the_next_page(): void
    {
        $html = $this->page('
            <h1>Members</h1>
            <div class="card"><a href="/members/acme-tree-care">Acme Tree Care</a><a href="/members/acme-tree-care">Read more</a></div>
            <div class="card"><a href="/members/bobs-builders">Bob\'s Builders</a></div>
            <div class="card"><a href="/members/city-condos-inc">City Condos Inc.</a></div>
            <div class="card"><a href="/members/delta-homes">Delta Homes</a></div>
            <div class="pager"><a href="/directory?page=1">1</a><a href="/directory?page=2">2</a><a href="/directory?page=3">Next</a></div>
        ');

        $list = $this->parser()->parseListPage($html, 'https://chamber.ca/directory?page=2');

        $this->assertSame('links', $list['mode']);
        $this->assertSame('/members/*', $list['link_shape']);
        $this->assertSame(
            ['Acme Tree Care', "Bob's Builders", 'City Condos Inc.', 'Delta Homes'],
            array_column($list['entries'], 'name'),
            'navigation links and "Read more" must not become listings',
        );
        $this->assertSame('https://chamber.ca/members/acme-tree-care', $list['entries'][0]['detail_url']);
        $this->assertSame('https://chamber.ca/directory?page=3', $list['next_url']);
        $this->assertContains('info@chamber.ca', $list['emails']);
    }

    public function test_it_reads_contacts_shown_inline(): void
    {
        $html = $this->page('
            <ul>
              <li><h3>Maple Property Management</h3><p>Mississauga · (905) 555-0142</p>
                  <a href="mailto:office@maplepm.ca">Email</a> <a href="https://maplepm.ca">Website</a> <a href="https://facebook.com/maplepm">Facebook</a></li>
              <li><h3>Oak Landscaping</h3><p>Toronto · 416-555-0199</p><a href="mailto:hello@oakland.ca">hello@oakland.ca</a></li>
            </ul>
        ');

        $list = $this->parser()->parseListPage($html, 'https://chamber.ca/directory');

        $this->assertSame('inline', $list['mode']);
        $this->assertCount(2, $list['entries'], 'the chamber footer email is not a listing');
        $this->assertSame('Maple Property Management', $list['entries'][0]['name']);
        $this->assertSame('office@maplepm.ca', $list['entries'][0]['email']);
        $this->assertSame('(905) 555-0142', $list['entries'][0]['phone']);
        $this->assertSame('https://maplepm.ca', $list['entries'][0]['website']);
        $this->assertSame('hello@oakland.ca', $list['entries'][1]['email']);
        $this->assertNull($list['entries'][1]['website']);
    }

    public function test_listing_page_details_leave_out_the_directory_own_contacts(): void
    {
        $html = $this->page('
            <h1>Acme Tree Care</h1>
            <p>Phone: (905) 555-0177 · <a href="mailto:sales@acmetree.ca">sales@acmetree.ca</a></p>
            <p><a href="https://www.acmetree.ca/">Visit website</a> <a href="https://twitter.com/acme">Twitter</a></p>
            <p>Questions? <a href="mailto:membership@chamber.ca">membership@chamber.ca</a></p>
        ');

        $detail = $this->parser()->parseDetailPage($html, 'https://chamber.ca/members/acme-tree-care', ['info@chamber.ca'], ['(905) 555-0100']);

        $this->assertSame('Acme Tree Care', $detail['name']);
        $this->assertSame(['sales@acmetree.ca'], $detail['emails']);
        $this->assertSame('(905) 555-0177', $detail['phone']);
        $this->assertSame('https://www.acmetree.ca/', $detail['website']);
    }

    public function test_it_maps_api_records_with_unknown_field_names(): void
    {
        $mapper = new RecordMapper();

        $summary = $mapper->map([
            'Account_Number' => 'B46601', 'Umbrella' => 'Sequoia Grove Homes', 'Umbrella_ID' => '12183524',
            'VB_Name' => '1000 Elgin East A Inc.', 'OPERATINGNAME' => null, 'CITY' => 'Vaughan',
            'LICENCE_STATUS' => 'Licensed', 'ADDRESS' => '8611 Weston Road', 'TELEPHONE' => '905-265-0455',
            'FAX' => '905-264-1689', 'WEBSITEURL' => 'www.sequoiagrovehomes.com', 'EMAIL' => 'Accounting@SequoiaGroveHomes.com',
        ]);

        $this->assertSame('1000 Elgin East A Inc.', $summary['name']);
        $this->assertSame('accounting@sequoiagrovehomes.com', $summary['email']);
        $this->assertSame('905-265-0455', $summary['phone'], 'fax is not the phone');
        $this->assertSame('www.sequoiagrovehomes.com', $summary['website']);
        $this->assertSame('Vaughan', $summary['city']);
        $this->assertSame('8611 Weston Road', $summary['address']);
        $this->assertSame('Licensed', $summary['status']);
        $this->assertSame('Sequoia Grove Homes', $summary['parent']);

        $nested = $mapper->map(['companyName' => 'Birch Co', 'contact' => ['email' => 'hi@birch.co', 'phone' => '+1 (416) 555-0101'], 'location' => ['city' => 'Oakville']]);
        $this->assertSame(['Birch Co', 'hi@birch.co', '+1 (416) 555-0101', 'Oakville'], [$nested['name'], $nested['email'], $nested['phone'], $nested['city']]);
    }

    public function test_it_finds_the_record_list_in_an_api_response(): void
    {
        $data = ['meta' => ['total' => 3], 'results' => ['items' => [
            ['NAME' => 'A Builders', 'ACCOUNTNUMBER' => 'B1', 'LICENSESTATUS' => 'Licensed'],
            ['NAME' => 'B Builders', 'ACCOUNTNUMBER' => 'B2', 'LICENSESTATUS' => 'Expired'],
            ['NAME' => 'C Builders', 'ACCOUNTNUMBER' => 'B3', 'LICENSESTATUS' => 'Revoked'],
        ]]];
        $mapper = new RecordMapper();

        $found = $mapper->findRecords($data);
        $this->assertSame('results.items', $found['path']);
        $this->assertCount(3, $mapper->recordsAt($data, 'results.items'));
        $this->assertSame('ACCOUNTNUMBER', $mapper->fieldWithValue($found['records'], 'B2'));

        $active = array_filter($found['records'], fn ($r) => !RecordMapper::isInactive($mapper->map($r)['status']));
        $this->assertSame(['A Builders'], array_column($active, 'NAME'));
    }

    public function test_it_recognises_requests_not_to_be_solicited(): void
    {
        $this->assertTrue(DirectoryReader::forbidsSolicitation('This directory may not be used for marketing or solicitation purposes.'));
        $this->assertTrue(DirectoryReader::forbidsSolicitation('Information must not be used to send unsolicited commercial email.'));
        $this->assertTrue(DirectoryReader::forbidsSolicitation('NO SOLICITORS'));
        $this->assertFalse(DirectoryReader::forbidsSolicitation('Find a licensed builder near you. Contact members directly for quotes.'));
    }

    public function test_page_numbers_are_incremented(): void
    {
        $this->assertSame('https://x.ca/list?cat=4&page=3', HtmlDirectoryParser::incrementPage('https://x.ca/list?cat=4&page=2'));
        $this->assertSame('https://x.ca/members/page/5/', HtmlDirectoryParser::incrementPage('https://x.ca/members/page/4/'));
        $this->assertNull(HtmlDirectoryParser::incrementPage('https://x.ca/members'));
    }
}
