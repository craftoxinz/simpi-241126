<?php

namespace App\Policies;

use App\Enums\CancellationRequestStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\User;

class BookingPolicy
{
    /**
     * Determine whether the user can view the staff bookings list.
     */
    public function viewAny(User $user): bool
    {
        return $this->canManageBookings($user);
    }

    /**
     * Determine whether the user can view the booking and its payment proof.
     */
    public function view(User $user, Booking $booking): bool
    {
        if ($booking->user_id === $user->id) {
            return true;
        }

        return $this->canManageBookings($user);
    }

    /**
     * Determine whether the staff member can process booking decisions, fulfillment, charges, or settlement.
     */
    public function manage(User $user, Booking $booking): bool
    {
        return $this->canManageBookings($user);
    }

    /**
     * Determine whether the customer can upload or replace a down payment proof for this booking.
     */
    public function uploadDownPaymentProof(User $user, Booking $booking): bool
    {
        if ($user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            return false;
        }

        return $booking->canUploadDownPaymentProof();
    }

    /**
     * Determine whether the customer can self-cancel this booking within the 6-hour window (BR-04).
     */
    public function selfCancel(User $user, Booking $booking): bool
    {
        if ($user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            return false;
        }

        return $booking->canSelfCancel();
    }

    /**
     * Determine whether the customer can submit a cancellation request after the 6-hour window (BR-04).
     */
    public function requestCancellation(User $user, Booking $booking): bool
    {
        if ($user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            return false;
        }

        if (! $booking->canRequestCancellation()) {
            return false;
        }

        $hasPendingRequest = $booking->relationLoaded('cancellationRequests')
            ? $booking->cancellationRequests->contains(
                static fn ($request): bool => $request->status === CancellationRequestStatus::Pending,
            )
            : $booking->cancellationRequests()
                ->where('status', CancellationRequestStatus::Pending->value)
                ->exists();

        return ! $hasPendingRequest;
    }

    /**
     * Determine whether the user's role is permitted to manage bookings (PRD §6.12).
     */
    private function canManageBookings(User $user): bool
    {
        return in_array($user->role, [
            UserRole::Admin,
            UserRole::OwnerManager,
            UserRole::Cashier,
        ], true);
    }
}
