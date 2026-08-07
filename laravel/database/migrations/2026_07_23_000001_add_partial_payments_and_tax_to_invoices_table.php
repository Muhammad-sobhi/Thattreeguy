<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->decimal('amount_paid', 10, 2)->default(0)->after('total');
            $table->decimal('balance_due', 10, 2)->default(0)->after('amount_paid');
            $table->decimal('tax_rate', 5, 2)->default(0)->after('tax');
            $table->string('terms')->default('Due on receipt')->after('status');
            $table->text('notes')->nullable()->after('terms');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('invoices', function (Blueprint $table) {
            $table->dropColumn(['amount_paid', 'balance_due', 'tax_rate', 'terms', 'notes']);
        });
    }
};
