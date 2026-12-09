<?php

namespace Database\Factories;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Booking>
 */
class BookingFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        $startDate = now()->addDays(2)->startOfDay();
        $endDate = $startDate->copy()->addDays(2);
        $sequence = str_pad((string) fake()->unique()->numberBetween(1, 9999), 4, '0', STR_PAD_LEFT);

        return [
            'invoice_no' => 'INV-'.now()->format('Ymd').'-'.$sequence,
            'user_id' => User::factory(),
            'start_date' => $startDate->toDateString(),
            'end_date' => $endDate->toDateString(),
            'total_price' => 150000,
            'status' => BookingStatus::Pending,
            'payment_status' => BookingPaymentStatus::Unsettled,
            'expires_at' => now()->addHours(Booking::EXPIRATION_HOURS),
            'decided_by' => null,
            'decided_at' => null,
            'rejection_reason' => null,
            'handed_over_at' => null,
            'returned_at' => null,
            'settled_at' => null,
            'settled_by' => null,
            'notes' => null,
        ];
    }

    /**
     * Mark the booking as accepted by staff.
     */
    public function accepted(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Accepted,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now(),
        ]);
    }

    /**
     * Mark the booking as currently active (handed over).
     */
    public function active(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Active,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now()->subDay(),
            'handed_over_at' => now(),
        ]);
    }

    /**
     * Mark the booking as returned and settled.
     */
    public function returned(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Returned,
            'payment_status' => BookingPaymentStatus::Settled,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now()->subDays(3),
            'handed_over_at' => now()->subDays(2),
            'returned_at' => now(),
            'settled_at' => now(),
            'settled_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
        ]);
    }

    /**
     * Mark the booking as cancelled.
     */
    public function cancelled(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Cancelled,
        ]);
    }

    /**
     * Mark the booking as awaiting cancellation decision.
     */
    public function cancelRequested(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::CancelRequested,
        ]);
    }

    /**
     * Mark the booking as rejected by staff.
     */
    public function rejected(?User $staff = null, string $reason = 'Bukti DP tidak valid.'): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Rejected,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now(),
            'rejection_reason' => $reason,
        ]);
    }

    /**
     * Mark the booking as expired.
     */
    public function expired(): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => BookingStatus::Expired,
            'expires_at' => now()->subHour(),
        ]);
    }
}
