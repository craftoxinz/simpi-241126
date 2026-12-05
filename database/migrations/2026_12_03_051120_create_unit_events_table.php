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
        Schema::create('unit_events', function (Blueprint $table): void {
            $table->id();
            $table->foreignId('equipment_unit_id')->constrained('equipment_units');
            $table->string('type', 30);
            $table->string('direction', 15);
            $table->string('unit_condition', 50)->nullable();
            $table->text('notes')->nullable();
            $table->foreignId('staff_id')->constrained('users');
            $table->timestamp('created_at')->useCurrent();

            $table->index(['equipment_unit_id', 'created_at']);
            $table->index(['direction', 'created_at']);
            $table->index(['type', 'created_at']);
            $table->index('created_at');
        });
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        Schema::dropIfExists('unit_events');
    }
};
