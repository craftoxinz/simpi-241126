<?php

namespace Database\Factories;

use App\Enums\DownPaymentStatus;
use App\Models\Booking;
use App\Models\DownPayment;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<DownPayment>
 */
class DownPaymentFactory extends Factory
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
            'amount' => 75000,
            'status' => DownPaymentStatus::Unpaid,
            'proof_path' => null,
            'proof_uploaded_at' => null,
            'confirmed_by' => null,
            'confirmed_at' => null,
            'refunded_at' => null,
        ];
    }

    /**
     * Mark the down payment as awaiting cashier verification.
     */
    public function pendingVerification(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => DownPaymentStatus::PendingVerification,
            'proof_path' => 'down-payment-proofs/proof-'.fake()->uuid().'.jpg',
            'proof_uploaded_at' => now(),
        ]);
    }

    /**
     * Mark the down payment as confirmed by staff.
     */
    public function confirmed(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => DownPaymentStatus::Confirmed,
            'proof_path' => 'down-payment-proofs/proof-'.fake()->uuid().'.jpg',
            'proof_uploaded_at' => now()->subHour(),
            'confirmed_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'confirmed_at' => now(),
        ]);
    }

    /**
     * Mark the down payment as refunded.
     */
    public function refunded(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => DownPaymentStatus::Refunded,
            'refunded_at' => now(),
        ]);
    }

    /**
     * Mark the down payment as forfeited.
     */
    public function forfeited(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => DownPaymentStatus::Forfeited,
            'proof_path' => 'down-payment-proofs/proof-'.fake()->uuid().'.jpg',
            'proof_uploaded_at' => now()->subHours(2),
            'confirmed_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'confirmed_at' => now()->subHour(),
            'refunded_at' => null,
        ]);
    }
}
