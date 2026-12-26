<?php

namespace Tests\Feature;

use App\Models\Setting;
use App\Models\User;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Laravel\Sanctum\Sanctum;
use Tests\TestCase;

class SettingUpdateTest extends TestCase
{
    use RefreshDatabase;

    public function test_landing_page_form_saves_social_links(): void
    {
        Sanctum::actingAs(new User(['name' => 'Admin']));
        Setting::create(['key' => 'about_title', 'value' => 'Old headline']);

        // The dashboard posts multipart form data with the settings as a JSON string.
        $this->post('/api/settings', ['settings' => json_encode([
            'about_title'      => 'New headline',
            'social_instagram' => 'https://www.instagram.com/thattreeguy',
            'value_trust'      => 'We grow reputation not bank accounts 😊',
            'social_twitter'   => null,
        ])], ['Accept' => 'application/json'])->assertOk();

        $this->getJson('/api/settings')->assertOk()->assertJson([
            'about_title'      => 'New headline',
            'social_instagram' => 'https://www.instagram.com/thattreeguy',
            'value_trust'      => 'We grow reputation not bank accounts 😊',
        ]);
    }

    public function test_landing_page_form_uploads_images_and_partner_logos(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(new User(['name' => 'Admin']));

        $this->post('/api/settings', [
            'about_image' => UploadedFile::fake()->create('about.jpg', 10, 'image/jpeg'),
            'settings'    => json_encode(['about_title' => 'Headline']),
        ], ['Accept' => 'application/json'])->assertOk();

        $this->post('/api/settings', [
            'partner_logo' => UploadedFile::fake()->create('partner.jpg', 10, 'image/jpeg'),
            'name'         => 'Partner Logo',
            'url'          => 'https://partner.example',
        ], ['Accept' => 'application/json'])->assertOk();

        $settings = $this->getJson('/api/settings')->json();
        Storage::disk('public')->assertExists($settings['about_image_path']);
        $this->assertSame('https://partner.example', json_decode($settings['partner_logos'], true)[0]['url']);
    }

    public function test_settings_page_saves_company_logo(): void
    {
        Storage::fake('public');
        Sanctum::actingAs(new User(['name' => 'Admin']));

        $this->post('/api/settings', [
            'logo'     => UploadedFile::fake()->create('logo.png', 10, 'image/png'),
            'settings' => ['project_name' => 'That Tree Guy', 'tax_rate' => '13', 'currency' => 'CAD'],
        ], ['Accept' => 'application/json'])->assertOk();

        $settings = $this->getJson('/api/settings')->json();
        Storage::disk('public')->assertExists($settings['logo_path']);
        $this->assertSame('That Tree Guy', $settings['project_name']);
        $this->assertSame('13', $settings['tax_rate']);
    }

    public function test_guests_cannot_change_settings(): void
    {
        $this->postJson('/api/settings', ['settings' => ['about_title' => 'Hacked']])->assertUnauthorized();
        $this->assertDatabaseCount('settings', 0);
    }
}
