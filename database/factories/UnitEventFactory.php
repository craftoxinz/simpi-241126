<?php

namespace Database\Factories;

use App\Enums\EquipmentUnitCondition;
use App\Enums\UnitEventType;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<UnitEvent>
 */
class UnitEventFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $type = UnitEventType::StockIn;

        return [
            'equipment_unit_id' => EquipmentUnit::factory(),
            'type' => $type,
            'direction' => $type->direction(),
            'unit_condition' => EquipmentUnitCondition::Good,
            'notes' => null,
            'staff_id' => User::factory()->warehouseStaff(),
            'created_at' => now(),
        ];
    }

    /**
     * Set a specific unit event type and automatically align its direction.
     */
    public function ofType(UnitEventType $type): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => $type,
            'direction' => $type->direction(),
        ]);
    }
}
