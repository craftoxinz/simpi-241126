<?php

namespace App\Http\Controllers;

use App\Models\Booking;
use App\Models\DownPayment;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\Storage;
use Symfony\Component\HttpFoundation\Response;
use Symfony\Component\HttpFoundation\StreamedResponse;

class BookingDownPaymentProofController extends Controller
{
    /**
     * Stream the private down payment proof file to authorized owners or staff.
     */
    public function show(Booking $booking): StreamedResponse
    {
        Gate::authorize('view', $booking);

        $booking->loadMissing('downPayment');
        $downPayment = $booking->downPayment;

        if (! $downPayment instanceof DownPayment || ! is_string($downPayment->proof_path) || $downPayment->proof_path === '') {
            abort(Response::HTTP_NOT_FOUND);
        }

        $disk = Storage::disk('local');

        if (! $disk->exists($downPayment->proof_path)) {
            abort(Response::HTTP_NOT_FOUND);
        }

        return $disk->response($downPayment->proof_path, null, [
            'Cache-Control' => 'private, no-store, max-age=0',
        ]);
    }
}
