<?php

namespace Database\Factories;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EquipmentUnit>
 */
class EquipmentUnitFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $prefix = strtoupper(fake()->lexify('???-???'));
        $number = str_pad((string) fake()->unique()->numberBetween(1, 999), 3, '0', STR_PAD_LEFT);

        return [
            'equipment_id' => Equipment::factory(),
            'unit_code' => "{$prefix}-{$number}",
            'status' => EquipmentUnitStatus::Available,
            'unit_condition' => EquipmentUnitCondition::Good,
            'purchase_price' => null,
            'is_active' => true,
            'notes' => null,
        ];
    }

    /**
     * Mark the unit as currently rented.
     */
    public function rented(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => EquipmentUnitStatus::Rented,
        ]);
    }

    /**
     * Mark the unit as inactive (out of rotation).
     */
    public function inactive(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_active' => false,
        ]);
    }

    /**
     * Mark the unit with minor damage.
     */
    public function minorDamage(): static
    {
        return $this->state(fn (array $attributes): array => [
            'unit_condition' => EquipmentUnitCondition::MinorDamage,
        ]);
    }

    /**
     * Mark the unit with major damage.
     */
    public function majorDamage(): static
    {
        return $this->state(fn (array $attributes): array => [
            'unit_condition' => EquipmentUnitCondition::MajorDamage,
        ]);
    }

    /**
     * Assign a purchase price to the unit.
     */
    public function withPurchasePrice(int|float|string $amount = 750000): static
    {
        return $this->state(fn (array $attributes): array => [
            'purchase_price' => $amount,
        ]);
    }
}
