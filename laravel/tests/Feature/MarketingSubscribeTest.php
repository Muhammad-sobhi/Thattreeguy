<?php

namespace Tests\Feature;

use App\Models\PotentialLead;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Tests\TestCase;

class MarketingSubscribeTest extends TestCase
{
    use RefreshDatabase;

    public function test_subscribing_again_without_a_phone_keeps_the_saved_number(): void
    {
        $this->postJson('/api/marketing/subscribe', ['email' => 'a@example.com', 'phone' => '416-555-0100'])->assertCreated();
        $this->postJson('/api/marketing/subscribe', ['email' => 'a@example.com'])->assertCreated();
        $this->postJson('/api/marketing/subscribe', ['email' => 'a@example.com', 'phone' => ''])->assertCreated();

        $this->assertSame(['416-555-0100'], PotentialLead::pluck('phone')->all());

        $this->postJson('/api/marketing/subscribe', ['email' => 'a@example.com', 'phone' => '647-555-0199'])->assertCreated();
        $this->assertSame(['647-555-0199'], PotentialLead::pluck('phone')->all());
    }

    public function test_a_new_subscriber_needs_only_an_email(): void
    {
        $this->postJson('/api/marketing/subscribe', ['email' => 'b@example.com'])->assertCreated();
        $this->assertDatabaseHas('potential_leads', ['email' => 'b@example.com', 'phone' => null]);

        $this->postJson('/api/marketing/subscribe', ['email' => 'not-an-email'])->assertUnprocessable();
    }
}
