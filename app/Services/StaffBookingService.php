<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\Booking;
use App\Models\CancellationRequest;
use App\Models\DownPayment;
use App\Models\FinancialRecord;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class StaffBookingService
{
    /**
     * Accept a pending booking, confirm its 50% down payment, and record automatic rental income (FR-02.6, FR-04.2, BR-08, BR-11).
     *
     * @throws ValidationException
     */
    public function acceptBooking(Booking $booking, User $staff): Booking
    {
        return DB::transaction(function () use ($booking, $staff): Booking {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with('downPayment')
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::Pending) {
                throw ValidationException::withMessages([
                    'booking' => 'Hanya pesanan berstatus Menunggu Konfirmasi yang dapat diterima.',
                ]);
            }

            $now = CarbonImmutable::now();

            if ($locked->expires_at->lessThanOrEqualTo($now)) {
                throw ValidationException::withMessages([
                    'booking' => 'Pesanan ini telah melewati batas waktu konfirmasi dan tidak dapat diterima.',
                ]);
            }

            $downPayment = $locked->downPayment;

            if (! $downPayment instanceof DownPayment) {
                $downPayment = DownPayment::query()->create([
                    'booking_id' => $locked->id,
                    'amount' => round((float) $locked->total_price * Booking::DOWN_PAYMENT_RATE, 2),
                    'status' => DownPaymentStatus::Unpaid,
                ]);
            }

            $downPayment->forceFill([
                'status' => DownPaymentStatus::Confirmed,
                'confirmed_by' => $staff->id,
                'confirmed_at' => $now,
                'refunded_at' => null,
            ])->save();

            $locked->forceFill([
                'status' => BookingStatus::Accepted,
                'decided_by' => $staff->id,
                'decided_at' => $now,
                'rejection_reason' => null,
            ])->save();

            FinancialRecord::query()->create([
                'type' => FinancialRecordType::Income,
                'category' => FinancialRecordCategory::Rental,
                'amount' => $downPayment->amount,
                'transaction_date' => $now->toDateString(),
                'description' => "DP 50% pesanan {$locked->invoice_no}",
                'booking_id' => $locked->id,
                'equipment_unit_id' => null,
                'is_automatic' => true,
                'created_by' => $staff->id,
            ]);

            return $locked->fresh(['downPayment', 'decidedBy']) ?? $locked;
        });
    }

    /**
     * Reject a pending booking and release its locked stock (FR-02.6, BR-02, BR-08).
     *
     * @throws ValidationException
     */
    public function rejectBooking(
        Booking $booking,
        User $staff,
        string $reason,
        ?DownPaymentStatus $dpResolution = null,
    ): Booking {
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($booking, $staff, $cleanReason, $dpResolution): Booking {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with('downPayment')
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::Pending) {
                throw ValidationException::withMessages([
                    'booking' => 'Hanya pesanan berstatus Menunggu Konfirmasi yang dapat ditolak.',
                ]);
            }

            $now = CarbonImmutable::now();

            $locked->forceFill([
                'status' => BookingStatus::Rejected,
                'decided_by' => $staff->id,
                'decided_at' => $now,
                'rejection_reason' => $cleanReason,
            ])->save();

            $downPayment = $locked->downPayment;

            if ($downPayment instanceof DownPayment && $downPayment->status === DownPaymentStatus::PendingVerification) {
                if ($dpResolution === DownPaymentStatus::Refunded) {
                    $downPayment->forceFill([
                        'status' => DownPaymentStatus::Refunded,
                        'refunded_at' => $now,
                    ])->save();
                } else {
                    $downPayment->forceFill([
                        'status' => DownPaymentStatus::Unpaid,
                    ])->save();
                }
            }

            return $locked->fresh(['downPayment', 'decidedBy']) ?? $locked;
        });
    }

    /**
     * Approve a customer's cancellation request, release locked stock, and resolve DP status (FR-02.8, BR-02, BR-04).
     *
     * @throws ValidationException
     */
    public function approveCancellation(
        Booking $booking,
        User $staff,
        ?DownPaymentStatus $dpResolution = null,
        ?string $decisionNote = null,
    ): Booking {
        $cleanNote = is_string($decisionNote) && trim($decisionNote) !== '' ? trim($decisionNote) : null;

        return DB::transaction(function () use ($booking, $staff, $dpResolution, $cleanNote): Booking {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with('downPayment')
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::CancelRequested) {
                throw ValidationException::withMessages([
                    'booking' => 'Pesanan ini tidak sedang dalam status Pengajuan Pembatalan.',
                ]);
            }

            $pendingRequest = $locked->cancellationRequests()
                ->where('status', CancellationRequestStatus::Pending->value)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $pendingRequest instanceof CancellationRequest) {
                throw ValidationException::withMessages([
                    'booking' => 'Tidak ditemukan pengajuan pembatalan yang menunggu keputusan.',
                ]);
            }

            $now = CarbonImmutable::now();

            $pendingRequest->forceFill([
                'status' => CancellationRequestStatus::Approved,
                'decided_by' => $staff->id,
                'decided_at' => $now,
                'decision_note' => $cleanNote,
            ])->save();

            $locked->forceFill([
                'status' => BookingStatus::Cancelled,
            ])->save();

            $downPayment = $locked->downPayment;

            if ($downPayment instanceof DownPayment && in_array($downPayment->status, [
                DownPaymentStatus::Confirmed,
                DownPaymentStatus::PendingVerification,
            ], true)) {
                $previousDpStatus = $downPayment->status;
                $resolution = in_array($dpResolution, [DownPaymentStatus::Refunded, DownPaymentStatus::Forfeited], true)
                    ? $dpResolution
                    : DownPaymentStatus::Refunded;

                if ($resolution === DownPaymentStatus::Refunded) {
                    $downPayment->forceFill([
                        'status' => DownPaymentStatus::Refunded,
                        'refunded_at' => $now,
                    ])->save();

                    if ($previousDpStatus === DownPaymentStatus::Confirmed) {
                        FinancialRecord::query()
                            ->where('booking_id', $locked->id)
                            ->where('type', FinancialRecordType::Income->value)
                            ->where('category', FinancialRecordCategory::Rental->value)
                            ->where('is_automatic', true)
                            ->delete();
                    }
                } else {
                    $downPayment->forceFill([
                        'status' => DownPaymentStatus::Forfeited,
                        'confirmed_by' => $downPayment->confirmed_by ?? $staff->id,
                        'confirmed_at' => $downPayment->confirmed_at ?? $now,
                    ])->save();

                    if ($previousDpStatus === DownPaymentStatus::PendingVerification) {
                        FinancialRecord::query()->create([
                            'type' => FinancialRecordType::Income,
                            'category' => FinancialRecordCategory::Rental,
                            'amount' => $downPayment->amount,
                            'transaction_date' => $now->toDateString(),
                            'description' => "DP 50% hangus pesanan {$locked->invoice_no}",
                            'booking_id' => $locked->id,
                            'equipment_unit_id' => null,
                            'is_automatic' => true,
                            'created_by' => $staff->id,
                        ]);
                    }
                }
            }

            return $locked->fresh(['downPayment', 'cancellationRequests']) ?? $locked;
        });
    }

    /**
     * Reject a customer's cancellation request and restore the booking to its previous status (FR-02.8, BR-04).
     *
     * @throws ValidationException
     */
    public function rejectCancellation(
        Booking $booking,
        User $staff,
        ?string $decisionNote = null,
    ): Booking {
        $cleanNote = is_string($decisionNote) && trim($decisionNote) !== '' ? trim($decisionNote) : null;

        return DB::transaction(function () use ($booking, $staff, $cleanNote): Booking {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::CancelRequested) {
                throw ValidationException::withMessages([
                    'booking' => 'Pesanan ini tidak sedang dalam status Pengajuan Pembatalan.',
                ]);
            }

            $pendingRequest = $locked->cancellationRequests()
                ->where('status', CancellationRequestStatus::Pending->value)
                ->latest('id')
                ->lockForUpdate()
                ->first();

            if (! $pendingRequest instanceof CancellationRequest) {
                throw ValidationException::withMessages([
                    'booking' => 'Tidak ditemukan pengajuan pembatalan yang menunggu keputusan.',
                ]);
            }

            $now = CarbonImmutable::now();

            $pendingRequest->forceFill([
                'status' => CancellationRequestStatus::Rejected,
                'decided_by' => $staff->id,
                'decided_at' => $now,
                'decision_note' => $cleanNote,
            ])->save();

            $locked->forceFill([
                'status' => $pendingRequest->previous_status,
            ])->save();

            return $locked->fresh(['cancellationRequests']) ?? $locked;
        });
    }
}
