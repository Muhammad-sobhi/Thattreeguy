<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prospects', function (Blueprint $table) {
            // Readable text of the pages that were visited, kept so AI can classify/write later.
            $table->text('page_excerpt')->nullable()->after('description');
            $table->string('category')->nullable()->index()->after('page_excerpt');
            $table->string('summary', 500)->nullable()->after('category');
            $table->timestamp('ai_checked_at')->nullable()->after('summary');
        });

        Schema::table('prospect_campaigns', function (Blueprint $table) {
            $table->boolean('ai_personalize')->default(false)->after('image_url');
        });

        Schema::table('prospect_emails', function (Blueprint $table) {
            // null = written from the template; pending/done/failed = AI rewrite state
            $table->string('ai_status')->nullable()->after('status');
        });
    }

    public function down(): void
    {
        Schema::table('prospect_emails', fn (Blueprint $table) => $table->dropColumn('ai_status'));
        Schema::table('prospect_campaigns', fn (Blueprint $table) => $table->dropColumn('ai_personalize'));
        Schema::table('prospects', function (Blueprint $table) {
            $table->dropIndex(['category']);
            $table->dropColumn(['page_excerpt', 'category', 'summary', 'ai_checked_at']);
        });
    }
};
