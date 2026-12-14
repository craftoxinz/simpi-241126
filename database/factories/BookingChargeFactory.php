<?php

namespace Database\Factories;

use App\Enums\BookingChargeType;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\FinancialRecord;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<BookingCharge>
 */
class BookingChargeFactory extends Factory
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
            'type' => BookingChargeType::LateFee,
            'amount' => 25000,
            'description' => 'Keterlambatan pengembalian 1 hari',
            'equipment_unit_id' => null,
            'created_by' => User::factory()->cashier(),
            'paid_at' => null,
            'financial_record_id' => null,
        ];
    }

    /**
     * Configure the charge as damage compensation.
     */
    public function damageCompensation(): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => BookingChargeType::DamageCompensation,
            'description' => 'Ganti rugi kerusakan alat',
        ]);
    }

    /**
     * Mark the charge as paid with a linked financial record.
     */
    public function paid(?FinancialRecord $financialRecord = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'paid_at' => now(),
            'financial_record_id' => $financialRecord !== null ? $financialRecord->id : FinancialRecord::factory(),
        ]);
    }
}
