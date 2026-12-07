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
        Schema::table('equipment', function (Blueprint $table) {
            $table->index(['deleted_at', 'is_active', 'name'], 'equipment_deleted_active_name_index');
        });

        Schema::table('equipment_units', function (Blueprint $table) {
            $table->index(['equipment_id', 'deleted_at', 'status'], 'equipment_units_equipment_deleted_status_index');
        });

        Schema::table('equipment_photos', function (Blueprint $table) {
            $table->index(['equipment_id', 'is_primary', 'sort_order', 'id'], 'equipment_photos_primary_order_index');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('equipment_photos', function (Blueprint $table) {
            $table->dropIndex('equipment_photos_primary_order_index');
        });

        Schema::table('equipment_units', function (Blueprint $table) {
            $table->dropIndex('equipment_units_equipment_deleted_status_index');
        });

        Schema::table('equipment', function (Blueprint $table) {
            $table->dropIndex('equipment_deleted_active_name_index');
        });
    }
};
