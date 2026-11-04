<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prospect_campaigns', function (Blueprint $table) {
            $table->id();
            $table->string('name');
            $table->string('subject');
            $table->text('body');
            $table->string('offer_text')->nullable();
            $table->string('cta_text')->default('Call Us');
            $table->string('cta_url')->default('tel:+16477122074');
            $table->string('image_url')->nullable();
            // draft → sending → completed, or paused while sending
            $table->string('status')->default('draft')->index();
            $table->timestamp('approved_at')->nullable();
            $table->timestamps();
        });

        Schema::create('prospect_emails', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prospect_campaign_id')->constrained()->cascadeOnDelete();
            $table->foreignId('prospect_id')->nullable()->constrained()->nullOnDelete();
            $table->string('email');
            $table->string('subject');
            $table->text('body');
            // draft → approved → sent | failed | skipped
            $table->string('status')->default('draft')->index();
            $table->string('mailbox')->nullable();
            $table->string('error')->nullable();
            $table->string('unsubscribe_token', 64)->unique();
            $table->timestamp('sent_at')->nullable()->index();
            $table->timestamps();

            $table->unique(['prospect_campaign_id', 'email']);
        });

        Schema::table('prospects', function (Blueprint $table) {
            $table->timestamp('last_contacted_at')->nullable()->after('scraped_at');
        });
    }

    public function down(): void
    {
        Schema::table('prospects', function (Blueprint $table) {
            $table->dropColumn('last_contacted_at');
        });
        Schema::dropIfExists('prospect_emails');
        Schema::dropIfExists('prospect_campaigns');
    }
};
