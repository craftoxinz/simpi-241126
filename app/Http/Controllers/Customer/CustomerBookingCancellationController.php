<?php

namespace App\Http\Controllers\Customer;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\RequestBookingCancellationRequest;
use App\Models\Booking;
use App\Models\User;
use App\Services\AppNotificationService;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CustomerBookingCancellationController extends Controller
{
    public function __construct(
        public BookingService $bookingService,
        public AppNotificationService $notificationService,
    ) {}

    /**
     * Self-cancel a customer booking within the 6-hour cancellation window (BR-04).
     */
    public function cancel(Request $request, Booking $booking): RedirectResponse
    {
        $user = $request->user();

        if (! $user instanceof User || $user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            abort(HttpResponse::HTTP_FORBIDDEN);
        }

        Gate::authorize('selfCancel', $booking);

        $this->bookingService->selfCancel($booking);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->invoice_no} berhasil dibatalkan.",
        ]);

        return to_route('customer.bookings.show', $booking);
    }

    /**
     * Submit a cancellation request after the 6-hour cancellation window (BR-04).
     */
    public function request(RequestBookingCancellationRequest $request, Booking $booking): RedirectResponse
    {
        /** @var string $reason */
        $reason = $request->validated('reason');

        $this->bookingService->requestCancellation($booking, $reason);
        $this->notificationService->notifyStaffCancellationRequested($booking);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Pengajuan pembatalan berhasil dikirim dan sedang menunggu peninjauan kasir/pemilik.',
        ]);

        return to_route('customer.bookings.show', $booking);
    }
}
