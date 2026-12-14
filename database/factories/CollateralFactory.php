<?php

namespace Database\Factories;

use App\Enums\CollateralStatus;
use App\Enums\CollateralType;
use App\Models\Booking;
use App\Models\Collateral;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Collateral>
 */
class CollateralFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'booking_id' => Booking::factory(),
            'type' => CollateralType::Ktp,
            'status' => CollateralStatus::Received,
            'received_at' => now(),
            'received_by' => User::factory()->cashier(),
            'returned_at' => null,
            'returned_by' => null,
        ];
    }

    /**
     * Mark the collateral as returned to the customer.
     */
    public function returned(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => CollateralStatus::Returned,
            'returned_at' => now(),
            'returned_by' => $staff !== null ? $staff->id : User::factory()->cashier(),
        ]);
    }
}
