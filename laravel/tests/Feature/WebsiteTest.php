<?php

namespace Tests\Feature;

use App\Models\Invoice;
use App\Models\Lead;
use App\Models\Testimonial;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Facades\Mail;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class WebsiteTest extends TestCase
{
    use RefreshDatabase;

    /** What the contact form on the website sends. */
    private array $request = [
        'full_name'         => 'Test Person',
        'phone'             => '416-555-0100',
        'city'              => 'Toronto',
        'address'           => '1 Test St',
        'service_type'      => 'Hedge Trimming',
        'preferred_date'    => '2027-01-15',
        'availability_time' => '10:30',
        'create_estimate'   => true,
    ];

    private function lead(): Lead
    {
        return Lead::create([
            'full_name' => 'Jane Client', 'email' => 'jane@example.com', 'phone' => '416-555-0199',
            'city' => 'Toronto', 'address' => '2 Private Rd', 'service_type' => 'Tree Removal',
        ]);
    }

    public function test_contact_form_creates_a_lead_and_a_scheduled_estimate(): void
    {
        $this->postJson('/api/leads', $this->request)->assertCreated();

        $this->assertDatabaseHas('leads', ['full_name' => 'Test Person', 'service_type' => 'Hedge Trimming', 'status' => 'new']);
        $this->assertDatabaseHas('estimates', ['lead_id' => Lead::sole()->id, 'status' => 'scheduled']);
    }

    public function test_forms_filled_in_by_bots_are_not_saved(): void
    {
        $this->postJson('/api/leads', $this->request + ['leave_empty' => 'https://spam.example'])->assertCreated();
        $this->postJson('/api/marketing/subscribe', ['email' => 'bot@example.com', 'leave_empty' => 'x'])->assertCreated();

        $this->assertDatabaseCount('leads', 0);
        $this->assertDatabaseCount('potential_leads', 0);

        // People send the field empty.
        $this->postJson('/api/marketing/subscribe', ['email' => 'person@example.com', 'leave_empty' => ''])->assertCreated();
        $this->assertDatabaseCount('potential_leads', 1);
    }

    public function test_forms_accept_a_limited_number_of_requests(): void
    {
        for ($i = 0; $i < 10; $i++) {
            $this->postJson('/api/marketing/subscribe', ['email' => "a{$i}@example.com"])->assertCreated();
        }
        $this->postJson('/api/leads', $this->request)->assertTooManyRequests();
    }

    public function test_invoices_can_only_be_downloaded_or_sent_after_signing_in(): void
    {
        Mail::fake();
        $invoice = Invoice::create([
            'lead_id' => $this->lead()->id, 'invoice_number' => 'INV-1', 'subtotal' => 100, 'total' => 100, 'issued_at' => now(),
        ]);

        $this->getJson("/api/invoices/{$invoice->id}/download")->assertUnauthorized();
        $this->postJson("/api/invoices/{$invoice->id}/send")->assertUnauthorized();

        Sanctum::actingAs(new User(['name' => 'Admin']));
        $this->getJson("/api/invoices/{$invoice->id}/download")->assertOk()->assertDownload('Invoice_INV-1.pdf');
    }

    public function test_public_reviews_do_not_reveal_customer_details(): void
    {
        $lead = $this->lead();
        Testimonial::create(['lead_id' => $lead->id, 'content' => 'Great work', 'rating' => 5, 'token' => 'secret-token', 'status' => 'approved']);

        $this->getJson('/api/public/testimonials')->assertOk()->assertExactJson([[
            'id' => 1, 'lead_id' => $lead->id, 'content' => 'Great work', 'rating' => 5,
            'lead' => ['id' => $lead->id, 'full_name' => 'Jane Client'],
        ]]);
    }
}
