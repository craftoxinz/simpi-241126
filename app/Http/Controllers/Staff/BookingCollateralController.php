<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\User;
use App\Services\RentalFulfillmentService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;

class BookingCollateralController extends Controller
{
    public function __construct(
        public RentalFulfillmentService $fulfillmentService,
    ) {}

    /**
     * Record receipt of the customer's original KTP collateral.
     */
    public function store(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        /** @var User $staff */
        $staff = $request->user();

        $this->fulfillmentService->recordCollateralReceived($booking, $staff);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Jaminan KTP untuk {$booking->invoice_no} berhasil dicatat diterima.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }

    /**
     * Record return of the customer's KTP collateral after full settlement.
     */
    public function returnCollateral(Request $request, Booking $booking): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        /** @var User $staff */
        $staff = $request->user();

        $this->fulfillmentService->recordCollateralReturned($booking, $staff);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Jaminan KTP untuk {$booking->invoice_no} telah dicatat dikembalikan.",
        ]);

        return to_route('staff.bookings.show', $booking);
    }
}
