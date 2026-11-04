<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('prospect_imports', function (Blueprint $table) {
            $table->id();
            $table->string('file_name');
            $table->unsignedInteger('total_rows')->default(0);
            $table->unsignedInteger('processed_rows')->default(0);
            $table->unsignedInteger('skipped_rows')->default(0);
            $table->string('status')->default('processing');
            $table->timestamps();
        });

        Schema::create('prospects', function (Blueprint $table) {
            $table->id();
            $table->foreignId('prospect_import_id')->nullable()->constrained()->nullOnDelete();
            $table->string('website');
            $table->string('domain')->unique();
            $table->string('company_name')->nullable();
            $table->string('email')->nullable()->index();
            $table->json('emails')->nullable();
            $table->string('phone')->nullable();
            $table->string('address')->nullable();
            $table->string('city')->nullable();
            $table->text('description')->nullable();
            $table->string('source_url')->nullable();
            $table->string('status')->default('pending')->index();
            $table->string('error')->nullable();
            $table->timestamp('scraped_at')->nullable();
            $table->timestamps();
        });

        Schema::create('marketing_suppressions', function (Blueprint $table) {
            $table->id();
            $table->string('email')->unique();
            $table->string('reason')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('prospects');
        Schema::dropIfExists('prospect_imports');
        Schema::dropIfExists('marketing_suppressions');
    }
};
