<?php

namespace Tests\Feature;

use App\Mail\ProfessionalQuote;
use App\Models\Job;
use App\Models\Lead;
use App\Models\Offer;
use App\Models\Setting;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class OfferApprovalTest extends TestCase
{
    use RefreshDatabase;

    private function offer(): Offer
    {
        $lead = Lead::create([
            'full_name' => 'Jane Client', 'email' => 'jane@example.com', 'phone' => '416-555-0199',
            'city' => 'Toronto', 'address' => '2 Private Rd', 'service_type' => 'Tree Removal',
        ]);
        $offer = Offer::create(['lead_id' => $lead->id, 'subtotal' => 1200, 'total' => 1200, 'status' => 'pending']);
        $offer->items()->create(['name' => 'Tree removal', 'category' => 'service', 'quantity' => 1, 'unit_price' => 1000, 'total_price' => 1000]);
        $offer->items()->create(['name' => 'New maple', 'category' => 'Material', 'quantity' => 1, 'unit_price' => 200, 'total_price' => 200]);
        return $offer;
    }

    /** The link behind the Accept button of the email the customer receives. */
    private function linkInEmail(Offer $offer): string
    {
        $html = (new ProfessionalQuote($offer->load('lead', 'items'), Setting::all()))->render();
        $this->assertSame(1, preg_match('/href="([^"]+)" class="btn btn-approve"/', $html, $match));
        return html_entity_decode($match[1]);
    }

    public function test_quotes_cannot_be_accepted_by_guessing_the_link(): void
    {
        $offer = $this->offer();
        $signature = parse_url($this->linkInEmail($this->offer()), PHP_URL_QUERY);

        // No signature, a made-up one, and the one of another quote.
        foreach (['', '?signature=abc', "?{$signature}"] as $query) {
            $url = "/api/offers/{$offer->id}/approve{$query}";
            $this->get($url)->assertForbidden()->assertSee('Link not valid')->assertDontSee($offer->quote_number);
            $this->post($url)->assertForbidden()->assertSee('Link not valid');
        }

        $this->assertSame('pending', $offer->fresh()->status);
        $this->assertDatabaseCount('jobs', 0);
    }

    public function test_opening_the_link_asks_before_accepting(): void
    {
        $offer = $this->offer();

        $this->get($this->linkInEmail($offer))->assertOk()
            ->assertSee('Accept this quote?')->assertSee($offer->quote_number)->assertSee('$1,200.00');

        $this->assertSame('pending', $offer->fresh()->status);
        $this->assertDatabaseCount('jobs', 0);
    }

    public function test_accepting_creates_one_job_with_its_materials(): void
    {
        $offer = $this->offer();
        // A proxy may pass on another address than the one the email was made with.
        $link = str_replace('http://localhost', 'https://api.example.com', $this->linkInEmail($offer));

        $this->post($link)->assertOk()->assertSee('Quote Accepted!');
        $this->post($link)->assertOk()->assertSee('Quote Accepted!');
        $this->get($link)->assertOk()->assertSee('Quote Accepted!');

        $this->assertSame('accepted', $offer->fresh()->status);
        $job = Job::sole();
        $this->assertSame([$offer->id, 1000.0], [$job->offer_id, (float) $job->price]);
        $this->assertDatabaseCount('expenses', 1);
        $this->assertDatabaseHas('expenses', ['job_id' => $job->id, 'category' => 'Materials', 'amount' => 200]);
    }
}
