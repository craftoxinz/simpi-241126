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
        Schema::table('unit_events', function (Blueprint $table): void {
            $table->foreignId('booking_id')
                ->nullable()
                ->after('equipment_unit_id')
                ->constrained('bookings');

            $table->foreignId('booking_item_id')
                ->nullable()
                ->after('booking_id')
                ->constrained('booking_items');

            $table->index(['booking_item_id', 'type']);
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('unit_events', function (Blueprint $table): void {
            $table->dropIndex(['booking_item_id', 'type']);
            $table->dropConstrainedForeignId('booking_item_id');
            $table->dropConstrainedForeignId('booking_id');
        });
    }
};
