<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\StoreReviewRequest;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Review;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class CustomerBookingReviewController extends Controller
{
    /**
     * Store a customer's review for a specific equipment item in a returned booking (FR-14.1–FR-14.4, BR-15).
     */
    public function store(StoreReviewRequest $request, Booking $booking, BookingItem $bookingItem): RedirectResponse
    {
        if ($bookingItem->booking_id !== $booking->id) {
            abort(Response::HTTP_NOT_FOUND);
        }

        /** @var User $customer */
        $customer = $request->user();
        $rawComment = $request->validated('comment');
        $cleanComment = is_string($rawComment) && trim($rawComment) !== '' ? trim($rawComment) : null;

        DB::transaction(function () use ($bookingItem, $customer, $request, $cleanComment): void {
            /** @var BookingItem $lockedItem */
            $lockedItem = BookingItem::query()
                ->lockForUpdate()
                ->with('review')
                ->findOrFail($bookingItem->id);

            if ($lockedItem->review instanceof Review) {
                throw ValidationException::withMessages([
                    'rating' => 'Anda sudah memberikan ulasan untuk alat ini pada pesanan tersebut.',
                ]);
            }

            Review::query()->create([
                'booking_item_id' => $lockedItem->id,
                'equipment_id' => $lockedItem->equipment_id,
                'user_id' => $customer->id,
                'rating' => (int) $request->validated('rating'),
                'comment' => $cleanComment,
                'is_hidden' => false,
            ]);
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Terima kasih! Ulasan Anda berhasil dikirim.',
        ]);

        return to_route('customer.bookings.show', $booking);
    }
}
