<?php

namespace App\Http\Controllers\Staff;

use App\Enums\DownPaymentStatus;
use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\DecideCancellationRequest;
use App\Models\Booking;
use App\Models\User;
use App\Services\AppNotificationService;
use App\Services\StaffBookingService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class BookingCancellationDecisionController extends Controller
{
    public function __construct(
        public StaffBookingService $staffBookingService,
        public AppNotificationService $notificationService,
    ) {}

    /**
     * Approve a pending cancellation request.
     */
    public function approve(DecideCancellationRequest $request, Booking $booking): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $dpResolutionValue = $request->validated('dp_resolution');
        $dpResolution = is_string($dpResolutionValue) ? DownPaymentStatus::tryFrom($dpResolutionValue) : null;

        $this->staffBookingService->approveCancellation(
            booking: $booking,
            staff: $staff,
            dpResolution: $dpResolution,
            decisionNote: $request->validated('decision_note'),
        );
        $this->notificationService->notifyCustomerCancellationDecided($booking, true);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengajuan pembatalan {$booking->invoice_no} disetujui dan stok dilepaskan.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }

    /**
     * Reject a pending cancellation request and restore the booking's previous status.
     */
    public function reject(DecideCancellationRequest $request, Booking $booking): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $this->staffBookingService->rejectCancellation(
            booking: $booking,
            staff: $staff,
            decisionNote: $request->validated('decision_note'),
        );
        $this->notificationService->notifyCustomerCancellationDecided($booking, false);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pengajuan pembatalan {$booking->invoice_no} ditolak; status pesanan dipulihkan.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }
}
