<?php

use App\Enums\EquipmentUnitStatus;
use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('equipment_units')
            ->where('is_active', false)
            ->update(['status' => EquipmentUnitStatus::Inactive->value]);

        Schema::table('equipment_units', function (Blueprint $table): void {
            $table->dropColumn('is_active');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::table('equipment_units', function (Blueprint $table): void {
            $table->boolean('is_active')->default(true)->after('purchase_price');
        });

        DB::table('equipment_units')
            ->where('status', EquipmentUnitStatus::Inactive->value)
            ->update([
                'is_active' => false,
                'status' => EquipmentUnitStatus::Available->value,
            ]);
    }
};
