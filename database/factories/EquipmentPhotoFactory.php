<?php

namespace Database\Factories;

use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<EquipmentPhoto>
 */
class EquipmentPhotoFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'equipment_id' => Equipment::factory(),
            'path' => 'equipment-photos/sample-'.fake()->unique()->lexify('??????').'.jpg',
            'sort_order' => 0,
            'is_primary' => false,
        ];
    }

    /**
     * Mark the photo as the primary catalog photo.
     */
    public function primary(): static
    {
        return $this->state(fn (array $attributes): array => [
            'is_primary' => true,
        ]);
    }
}
