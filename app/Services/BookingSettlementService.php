<?php

namespace App\Services;

use App\Enums\BookingChargeType;
use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\DownPayment;
use App\Models\FinancialRecord;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class BookingSettlementService
{
    /**
     * Record a late fee or damage compensation charge on an active or returned booking (FR-13.2, BR-09).
     *
     * @throws ValidationException
     */
    public function addCharge(
        Booking $booking,
        User $staff,
        BookingChargeType $type,
        float $amount,
        ?string $description = null,
        ?int $equipmentUnitId = null,
        bool $markAsPaidNow = false,
    ): BookingCharge {
        $cleanDescription = is_string($description) && trim($description) !== '' ? trim($description) : null;
        $normalizedAmount = round($amount, 2);

        return DB::transaction(function () use (
            $booking,
            $staff,
            $type,
            $normalizedAmount,
            $cleanDescription,
            $equipmentUnitId,
            $markAsPaidNow,
        ): BookingCharge {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->findOrFail($booking->id);

            if (! in_array($locked->status, [BookingStatus::Active, BookingStatus::Returned], true)) {
                throw ValidationException::withMessages([
                    'amount' => 'Denda atau ganti rugi hanya dapat dicatat pada pesanan berstatus Sedang Disewa atau Selesai.',
                ]);
            }

            $charge = BookingCharge::query()->create([
                'booking_id' => $locked->id,
                'type' => $type,
                'amount' => $normalizedAmount,
                'description' => $cleanDescription,
                'equipment_unit_id' => $equipmentUnitId,
                'created_by' => $staff->id,
                'paid_at' => null,
                'financial_record_id' => null,
            ]);

            if ($markAsPaidNow) {
                return $this->markChargePaidLocked($locked, $charge, $staff, CarbonImmutable::now());
            }

            return $charge;
        });
    }

    /**
     * Confirm payment for an unpaid booking charge and create its automatic income record (FR-13.2, BR-11).
     *
     * @throws ValidationException
     */
    public function confirmChargePayment(BookingCharge $charge, User $staff): BookingCharge
    {
        return DB::transaction(function () use ($charge, $staff): BookingCharge {
            /** @var BookingCharge $lockedCharge */
            $lockedCharge = BookingCharge::query()
                ->lockForUpdate()
                ->with('booking')
                ->findOrFail($charge->id);

            if ($lockedCharge->isPaid()) {
                throw ValidationException::withMessages([
                    'charge' => 'Biaya tambahan ini sudah ditandai lunas.',
                ]);
            }

            return $this->markChargePaidLocked(
                $lockedCharge->booking,
                $lockedCharge,
                $staff,
                CarbonImmutable::now(),
            );
        });
    }

    /**
     * Delete an unpaid booking charge (e.g. entered by mistake).
     *
     * @throws ValidationException
     */
    public function deleteUnpaidCharge(BookingCharge $charge): void
    {
        DB::transaction(function () use ($charge): void {
            /** @var BookingCharge $lockedCharge */
            $lockedCharge = BookingCharge::query()
                ->lockForUpdate()
                ->findOrFail($charge->id);

            if ($lockedCharge->isPaid()) {
                throw ValidationException::withMessages([
                    'charge' => 'Biaya tambahan yang sudah dibayar tidak dapat dihapus.',
                ]);
            }

            $lockedCharge->delete();
        });
    }

    /**
     * Confirm final rental settlement (remaining 50%) and optionally mark all unpaid charges as paid (FR-04.5, BR-09, BR-11).
     *
     * @throws ValidationException
     */
    public function confirmSettlement(Booking $booking, User $staff, bool $payUnpaidCharges = false): Booking
    {
        return DB::transaction(function () use ($booking, $staff, $payUnpaidCharges): Booking {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with(['downPayment', 'charges'])
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::Returned) {
                throw ValidationException::withMessages([
                    'settlement' => 'Pelunasan hanya dapat dikonfirmasi setelah seluruh alat dikembalikan.',
                ]);
            }

            if ($locked->payment_status === BookingPaymentStatus::Settled) {
                throw ValidationException::withMessages([
                    'settlement' => 'Pelunasan untuk pesanan ini sudah dikonfirmasi.',
                ]);
            }

            $now = CarbonImmutable::now();
            $downPaymentAmount = $locked->downPayment instanceof DownPayment
                ? (float) $locked->downPayment->amount
                : round((float) $locked->total_price * Booking::DOWN_PAYMENT_RATE, 2);

            $remainingBalance = round(max(0, (float) $locked->total_price - $downPaymentAmount), 2);

            if ($remainingBalance > 0) {
                FinancialRecord::query()->create([
                    'type' => FinancialRecordType::Income,
                    'category' => FinancialRecordCategory::Rental,
                    'amount' => $remainingBalance,
                    'transaction_date' => $now->toDateString(),
                    'description' => "Pelunasan sisa sewa pesanan {$locked->invoice_no}",
                    'booking_id' => $locked->id,
                    'equipment_unit_id' => null,
                    'is_automatic' => true,
                    'created_by' => $staff->id,
                ]);
            }

            $locked->forceFill([
                'payment_status' => BookingPaymentStatus::Settled,
                'settled_at' => $now,
                'settled_by' => $staff->id,
            ])->save();

            if ($payUnpaidCharges) {
                foreach ($locked->charges as $charge) {
                    if (! $charge->isPaid()) {
                        $this->markChargePaidLocked($locked, $charge, $staff, $now);
                    }
                }
            }

            return $locked->fresh(['charges', 'settledBy']) ?? $locked;
        });
    }

    /**
     * Record the automatic income entry for a charge and mark it paid inside an active transaction.
     */
    private function markChargePaidLocked(
        Booking $booking,
        BookingCharge $charge,
        User $staff,
        CarbonImmutable $now,
    ): BookingCharge {
        $description = $charge->description !== null && $charge->description !== ''
            ? "{$charge->type->label()} ({$booking->invoice_no}): {$charge->description}"
            : "{$charge->type->label()} pesanan {$booking->invoice_no}";

        $record = FinancialRecord::query()->create([
            'type' => FinancialRecordType::Income,
            'category' => $charge->type->financialCategory(),
            'amount' => $charge->amount,
            'transaction_date' => $now->toDateString(),
            'description' => $description,
            'booking_id' => $booking->id,
            'equipment_unit_id' => $charge->equipment_unit_id,
            'is_automatic' => true,
            'created_by' => $staff->id,
        ]);

        $charge->forceFill([
            'paid_at' => $now,
            'financial_record_id' => $record->id,
        ])->save();

        return $charge;
    }
}
