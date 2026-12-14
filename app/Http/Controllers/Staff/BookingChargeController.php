<?php

namespace App\Http\Controllers\Staff;

use App\Enums\BookingChargeType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\StoreBookingChargeRequest;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\User;
use App\Services\BookingSettlementService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response;

class BookingChargeController extends Controller
{
    public function __construct(
        public BookingSettlementService $settlementService,
    ) {}

    /**
     * Add a late fee or damage compensation charge to a booking.
     */
    public function store(StoreBookingChargeRequest $request, Booking $booking): RedirectResponse
    {
        /** @var User $staff */
        $staff = $request->user();

        $unitId = $request->validated('equipment_unit_id');

        $this->settlementService->addCharge(
            booking: $booking,
            staff: $staff,
            type: BookingChargeType::from((string) $request->validated('type')),
            amount: (float) $request->validated('amount'),
            description: $request->validated('description'),
            equipmentUnitId: is_numeric($unitId) ? (int) $unitId : null,
            markAsPaidNow: $request->boolean('mark_as_paid_now'),
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Biaya tambahan berhasil dicatat.',
        ]);

        return to_route('staff.bookings.show', $booking);
    }

    /**
     * Confirm payment for an unpaid booking charge.
     */
    public function pay(Request $request, Booking $booking, BookingCharge $charge): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        if ($charge->booking_id !== $booking->id) {
            abort(Response::HTTP_NOT_FOUND);
        }

        /** @var User $staff */
        $staff = $request->user();

        $this->settlementService->confirmChargePayment($charge, $staff);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pembayaran biaya tambahan dikonfirmasi dan dicatat ke keuangan.',
        ]);

        return to_route('staff.bookings.show', $booking);
    }

    /**
     * Delete an unpaid booking charge.
     */
    public function destroy(Booking $booking, BookingCharge $charge): RedirectResponse
    {
        Gate::authorize('manage', $booking);

        if ($charge->booking_id !== $booking->id) {
            abort(Response::HTTP_NOT_FOUND);
        }

        $this->settlementService->deleteUnpaidCharge($charge);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Biaya tambahan dihapus.',
        ]);

        return to_route('staff.bookings.show', $booking);
    }
}
