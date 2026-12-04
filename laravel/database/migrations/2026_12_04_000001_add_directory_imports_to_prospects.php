<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('prospect_imports', function (Blueprint $table) {
            // "file" = uploaded list of websites, "directory" = a directory link read page by page.
            $table->string('type', 20)->default('file')->after('id');
            $table->string('source_url', 2048)->nullable()->after('file_name');
            $table->json('plan')->nullable()->after('status');
            $table->unsignedInteger('pages_read')->default(0)->after('skipped_rows');
            $table->string('error')->nullable()->after('plan');
        });

        Schema::table('prospects', function (Blueprint $table) {
            // Directory listings may have no website of their own.
            $table->string('website')->nullable()->change();
            $table->string('domain')->nullable()->change();
            // The listing's own page or API record, read for its contact details.
            $table->string('detail_url', 768)->nullable()->index()->after('source_url');
            // Status shown by the directory, e.g. "Licensed".
            $table->string('listing_status', 100)->nullable()->after('detail_url');
        });
    }

    public function down(): void
    {
        Schema::table('prospects', function (Blueprint $table) {
            $table->dropIndex(['detail_url']);
            $table->dropColumn(['detail_url', 'listing_status']);
        });

        Schema::table('prospect_imports', function (Blueprint $table) {
            $table->dropColumn(['type', 'source_url', 'plan', 'pages_read', 'error']);
        });
    }
};
