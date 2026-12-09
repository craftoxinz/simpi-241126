<?php

namespace Database\Factories;

use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Models\Booking;
use App\Models\CancellationRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<CancellationRequest>
 */
class CancellationRequestFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'booking_id' => Booking::factory()->cancelRequested(),
            'reason' => 'Jadwal pendakian diundur karena cuaca.',
            'previous_status' => BookingStatus::Pending,
            'status' => CancellationRequestStatus::Pending,
            'decided_by' => null,
            'decided_at' => null,
            'decision_note' => null,
        ];
    }

    /**
     * Mark the cancellation request as approved by staff.
     */
    public function approved(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => CancellationRequestStatus::Approved,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now(),
            'decision_note' => 'Pengajuan pembatalan disetujui.',
        ]);
    }

    /**
     * Mark the cancellation request as rejected by staff.
     */
    public function rejected(?User $staff = null): static
    {
        return $this->state(fn (array $attributes): array => [
            'status' => CancellationRequestStatus::Rejected,
            'decided_by' => $staff instanceof User ? $staff->id : User::factory()->cashier(),
            'decided_at' => now(),
            'decision_note' => 'Pengajuan pembatalan ditolak karena mendekati jadwal ambil.',
        ]);
    }
}
