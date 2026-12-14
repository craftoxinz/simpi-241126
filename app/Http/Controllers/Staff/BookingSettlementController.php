<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\User;
use App\Services\AppNotificationService;
use App\Services\BookingSettlementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class BookingSettlementController extends Controller
{
    public function __construct(
        public BookingSettlementService $settlementService,
        public AppNotificationService $notificationService,
    ) {}

    /**
     * Confirm final rental settlement for a returned booking.
     */
    public function store(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        /** @var User $staff */
        $staff = $request->user();

        $this->settlementService->confirmSettlement(
            booking: $booking,
            staff: $staff,
            payUnpaidCharges: $request->boolean('pay_unpaid_charges'),
        );
        $this->notificationService->notifyCustomerBookingSettled($booking);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pelunasan pesanan {$booking->invoice_no} berhasil dikonfirmasi.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }
}
