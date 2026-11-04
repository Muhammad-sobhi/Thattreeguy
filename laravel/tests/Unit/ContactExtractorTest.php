<?php

namespace Tests\Unit;

use App\Services\Prospecting\ContactExtractor;
use PHPUnit\Framework\TestCase;

class ContactExtractorTest extends TestCase
{
    private function fixture(string $name): string
    {
        return file_get_contents(__DIR__ . '/../Fixtures/prospects/' . $name);
    }

    public function test_it_extracts_business_details_from_home_page(): void
    {
        $data = (new ContactExtractor())->extract($this->fixture('home.html'), 'https://www.greenvalleypm.ca/');

        $this->assertSame('Green Valley Property Management', $data['company_name']);
        $this->assertSame(['hello@webagency.com'], $data['emails'], 'script and image filenames must be ignored');
        $this->assertSame(['(905) 555-0142'], $data['phones'], 'long account numbers must not be read as phones');
        $this->assertSame('12 Lakeshore Rd, Mississauga, ON', $data['address']);
        $this->assertSame('Mississauga', $data['city']);
        $this->assertSame('Property management for condos and HOAs across Mississauga.', $data['description']);
        $this->assertSame('https://www.greenvalleypm.ca/contact', $data['links'][0], 'contact page should be visited first');
        $this->assertContains('https://www.greenvalleypm.ca/about-us', $data['links']);
        $this->assertNotContains('https://facebook.com/greenvalley', $data['links']);
    }

    public function test_it_decodes_obfuscated_and_protected_emails(): void
    {
        $data = (new ContactExtractor())->extract($this->fixture('contact.html'), 'https://www.greenvalleypm.ca/contact');

        $this->assertEqualsCanonicalizing(
            ['info@greenvalleypm.ca', 'contact@greenvalleypm.ca', 'board@greenvalleypm.ca'],
            $data['emails']
        );
        $this->assertSame(['(905) 555-0177', '(905) 555-0142'], $data['phones']);
    }

    public function test_it_ranks_company_domain_and_role_addresses_first(): void
    {
        $ranked = (new ContactExtractor())->rankEmails(
            ['hello@webagency.com', 'board@greenvalleypm.ca', 'owner.mike@gmail.com', 'contact@greenvalleypm.ca', 'info@greenvalleypm.ca'],
            'greenvalleypm.ca'
        );

        $this->assertSame(
            ['info@greenvalleypm.ca', 'contact@greenvalleypm.ca', 'board@greenvalleypm.ca', 'owner.mike@gmail.com', 'hello@webagency.com'],
            $ranked
        );
    }

    public function test_no_reply_security_and_mailing_list_addresses_rank_last(): void
    {
        $ranked = (new ContactExtractor())->rankEmails(
            ['security@acme.ca', 'noreply@acme.ca', 'news-announce@acme.ca', 'team@lists.acme.ca', 'careers@acme.ca', 'office@acme.ca', 'mike@acme.ca'],
            'acme.ca'
        );

        $this->assertSame(['office@acme.ca', 'mike@acme.ca'], array_slice($ranked, 0, 2));
    }

    public function test_title_fallback_picks_the_brand_segment(): void
    {
        $html = '<html><head><title>Tree Removal Toronto | Oakline Arbor Care</title></head><body></body></html>';

        $data = (new ContactExtractor())->extract($html, 'https://oaklinearbor.com/');

        $this->assertSame('Oakline Arbor Care', $data['company_name']);
    }
}
