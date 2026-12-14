<?php

namespace App\Policies;

use App\Enums\BookingStatus;
use App\Enums\UserRole;
use App\Models\BookingItem;
use App\Models\Review;
use App\Models\User;

class ReviewPolicy
{
    /**
     * Determine whether the user can view the staff review moderation list (PRD §6.12).
     */
    public function viewAny(User $user): bool
    {
        return $this->canModerate($user);
    }

    /**
     * Determine whether the user can hide or unhide a review (FR-14.6, PRD §6.12).
     */
    public function moderate(User $user, Review $review): bool
    {
        return $this->canModerate($user);
    }

    /**
     * Determine whether the customer can submit a review for a specific booking item (FR-14.1–FR-14.3, BR-15).
     */
    public function create(User $user, BookingItem $bookingItem): bool
    {
        if ($user->role !== UserRole::Customer) {
            return false;
        }

        $bookingItem->loadMissing('booking');

        if ($bookingItem->booking->user_id !== $user->id) {
            return false;
        }

        if ($bookingItem->booking->status !== BookingStatus::Returned) {
            return false;
        }

        return $bookingItem->relationLoaded('review')
            ? $bookingItem->review === null
            : $bookingItem->review()->doesntExist();
    }

    /**
     * Determine whether the user's role is permitted to moderate reviews.
     */
    private function canModerate(User $user): bool
    {
        return in_array($user->role, [
            UserRole::Admin,
            UserRole::OwnerManager,
        ], true);
    }
}
