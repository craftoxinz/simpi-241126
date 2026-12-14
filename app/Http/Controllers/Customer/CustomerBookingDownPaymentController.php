<?php

namespace App\Http\Controllers\Customer;

use App\Http\Controllers\Controller;
use App\Http\Requests\Customer\UploadDownPaymentProofRequest;
use App\Models\Booking;
use App\Services\AppNotificationService;
use App\Services\BookingService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\UploadedFile;
use Inertia\Inertia;

class CustomerBookingDownPaymentController extends Controller
{
    public function __construct(
        public BookingService $bookingService,
        public AppNotificationService $notificationService,
    ) {}

    /**
     * Store or replace the down payment transfer proof for a customer booking.
     */
    public function store(UploadDownPaymentProofRequest $request, Booking $booking): RedirectResponse
    {
        /** @var UploadedFile $proof */
        $proof = $request->file('proof');

        $this->bookingService->uploadDownPaymentProof($booking, $proof);
        $this->notificationService->notifyStaffDownPaymentUploaded($booking);

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Bukti transfer DP 50% berhasil diunggah dan sedang menunggu verifikasi kasir.',
        ]);

        return to_route('customer.bookings.show', $booking);
    }
}
