<?php

namespace App\Http\Controllers\Customer;

use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\PreviewCheckoutRequest;
use App\Http\Requests\Customer\StoreBookingRequest;
use App\Models\Booking;
use App\Models\User;
use App\Services\BookingService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CustomerCheckoutController extends Controller
{
    public function __construct(
        public BookingService $bookingService,
    ) {}

    /**
     * Display the customer cart & checkout page.
     */
    public function show(Request $request): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $user->role !== UserRole::Customer) {
            abort(HttpResponse::HTTP_FORBIDDEN);
        }

        return Inertia::render('customer/checkout', [
            'customer' => [
                'name' => $user->name,
                'email' => $user->email,
                'phone_number' => $user->phone_number,
            ],
            'policy' => [
                'down_payment_rate' => Booking::DOWN_PAYMENT_RATE,
                'self_cancel_window_hours' => Booking::SELF_CANCEL_WINDOW_HOURS,
                'expiration_hours' => Booking::EXPIRATION_HOURS,
            ],
        ]);
    }

    /**
     * Return server-authoritative pricing and real-time stock availability for the customer's bag.
     */
    public function preview(PreviewCheckoutRequest $request): JsonResponse
    {
        /** @var string $startDate */
        $startDate = $request->validated('start_date');
        /** @var string $endDate */
        $endDate = $request->validated('end_date');

        $preview = $this->bookingService->previewCheckout(
            startDate: $startDate,
            endDate: $endDate,
            requestedQuantities: $request->requestedQuantities(),
        );

        return response()->json($preview);
    }

    /**
     * Atomically lock stock, create the booking, and redirect to the digital invoice & payment page.
     */
    public function store(StoreBookingRequest $request): RedirectResponse
    {
        /** @var User $customer */
        $customer = $request->user();
        /** @var string $startDate */
        $startDate = $request->validated('start_date');
        /** @var string $endDate */
        $endDate = $request->validated('end_date');
        /** @var string|null $notes */
        $notes = $request->validated('notes');

        $booking = $this->bookingService->createCustomerBooking(
            customer: $customer,
            startDate: $startDate,
            endDate: $endDate,
            requestedQuantities: $request->requestedQuantities(),
            notes: $notes,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => "Pesanan {$booking->invoice_no} berhasil dibuat. Silakan lanjutkan pembayaran DP 50%.",
        ]);

        return to_route('customer.bookings.show', $booking);
    }
}
