<?php

namespace App\Http\Controllers\Staff;

use App\Enums\DownPaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\RejectBookingRequest;
use App\Models\Booking;
use App\Models\User;
use App\Services\AppNotificationService;
use App\Services\StaffBookingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class BookingDecisionController extends Controller
{
    public function __construct(
        public StaffBookingService $staffBookingService,
        public AppNotificationService $notificationService,
    ) {}

    /**
     * Accept a pending booking and confirm its down payment.
     */
    public function accept(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        /** @var User $staff */
        $staff = $request->user();

        $this->staffBookingService->acceptBooking($booking, $staff);
        $this->notificationService->notifyCustomerBookingAccepted($booking);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->invoice_no} diterima dan DP 50% terkonfirmasi.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }

    /**
     * Reject a pending booking and release locked stock.
     */
    public function reject(RejectBookingRequest $request, Booking $booking): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $dpResolutionValue = $request->validated('dp_resolution');
        $dpResolution = is_string($dpResolutionValue) ? DownPaymentStatus::tryFrom($dpResolutionValue) : null;

        $reason = (string) $request->validated('reason');

        $this->staffBookingService->rejectBooking(
            booking: $booking,
            staff: $staff,
            reason: $reason,
            dpResolution: $dpResolution,
        );
        $this->notificationService->notifyCustomerBookingRejected($booking, $reason);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->invoice_no} ditolak dan stok alat dilepaskan.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }
}
