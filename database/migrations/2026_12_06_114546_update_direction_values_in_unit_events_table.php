<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        DB::table('unit_events')
            ->whereIn('type', ['deactivated', 'reactivated'])
            ->update(['direction' => 'status']);

        DB::table('unit_events')
            ->where('type', 'condition_updated')
            ->update(['direction' => 'audit']);
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        DB::table('unit_events')
            ->where('type', 'deactivated')
            ->update(['direction' => 'out']);

        DB::table('unit_events')
            ->where('type', 'reactivated')
            ->update(['direction' => 'in']);

        DB::table('unit_events')
            ->where('type', 'condition_updated')
            ->update(['direction' => 'neutral']);
    }
};
