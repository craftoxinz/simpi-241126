<?php

namespace App\Services;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\DownPaymentStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\DownPayment;
use App\Models\Equipment;
use App\Models\User;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\QueryException;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\ValidationException;
use Throwable;

class BookingService
{
    public function __construct(
        public EquipmentAvailabilityService $availabilityService,
    ) {}

    /**
     * Calculate the pending booking expiration timestamp: min(created_at + 7x24h, end of start_date).
     */
    public function calculateExpiresAt(CarbonInterface $createdAt, CarbonInterface $startDate): CarbonImmutable
    {
        $sevenDaysAfterCreation = CarbonImmutable::instance($createdAt)->addHours(Booking::EXPIRATION_HOURS);
        $endOfStartDate = CarbonImmutable::instance($startDate)->endOfDay();

        return $sevenDaysAfterCreation->lessThanOrEqualTo($endOfStartDate)
            ? $sevenDaysAfterCreation
            : $endOfStartDate;
    }

    /**
     * Build a live, server-authoritative checkout preview for the requested items and rental date range.
     *
     * @param  array<int, int>  $requestedQuantities  Map of equipment_id => quantity
     * @return array{
     *     start_date: string,
     *     end_date: string,
     *     duration_days: int,
     *     items: list<array{
     *         equipment_id: int,
     *         slug: string|null,
     *         name: string,
     *         category_name: string|null,
     *         primary_photo_url: string|null,
     *         price_per_day: float,
     *         requested_quantity: int,
     *         available_quantity: int,
     *         is_active: bool,
     *         line_total: float,
     *         issue: string|null,
     *     }>,
     *     daily_rate_total: float,
     *     total_price: float,
     *     down_payment_amount: float,
     *     remaining_balance: float,
     *     expires_at_estimate: string,
     *     can_checkout: bool,
     * }
     */
    public function previewCheckout(
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        array $requestedQuantities,
    ): array {
        $start = ($startDate instanceof CarbonInterface
            ? CarbonImmutable::instance($startDate)
            : CarbonImmutable::parse($startDate)
        )->startOfDay();

        $end = ($endDate instanceof CarbonInterface
            ? CarbonImmutable::instance($endDate)
            : CarbonImmutable::parse($endDate)
        )->startOfDay();

        $durationDays = $this->availabilityService->durationDays($start, $end);
        $equipmentIds = array_map(static fn (int|string $id): int => (int) $id, array_keys($requestedQuantities));

        $equipmentMap = Equipment::query()
            ->with(['category:id,name', 'primaryPhoto'])
            ->whereIn('id', $equipmentIds)
            ->get()
            ->keyBy('id');

        $availableMap = $this->availabilityService->availableStockMap($equipmentIds, $start, $end);

        $previewItems = [];
        $dailyRateTotal = 0.0;
        $totalPrice = 0.0;
        $canCheckout = $requestedQuantities !== [];

        foreach ($requestedQuantities as $equipmentId => $quantity) {
            $id = (int) $equipmentId;
            $qty = max(1, (int) $quantity);
            $equipment = $equipmentMap->get($id);

            if (! $equipment instanceof Equipment) {
                $canCheckout = false;
                $previewItems[] = [
                    'equipment_id' => $id,
                    'slug' => null,
                    'name' => 'Alat tidak ditemukan',
                    'category_name' => null,
                    'primary_photo_url' => null,
                    'price_per_day' => 0.0,
                    'requested_quantity' => $qty,
                    'available_quantity' => 0,
                    'is_active' => false,
                    'line_total' => 0.0,
                    'issue' => 'Alat ini sudah tidak tersedia di katalog. Hapus dari tas untuk melanjutkan.',
                ];

                continue;
            }

            $available = $equipment->is_active ? ($availableMap[$id] ?? 0) : 0;
            $pricePerDay = (float) $equipment->price_per_day;
            $lineTotal = round($pricePerDay * $qty * $durationDays, 2);

            $issue = null;

            if (! $equipment->is_active) {
                $issue = 'Alat ini sedang tidak aktif di katalog. Hapus dari tas untuk melanjutkan.';
                $canCheckout = false;
            } elseif ($available === 0) {
                $issue = 'Stok habis pada rentang tanggal yang dipilih.';
                $canCheckout = false;
            } elseif ($qty > $available) {
                $issue = "Stok tersisa hanya {$available} unit pada tanggal tersebut.";
                $canCheckout = false;
            }

            $dailyRateTotal += round($pricePerDay * $qty, 2);
            $totalPrice += $lineTotal;

            $previewItems[] = [
                'equipment_id' => $equipment->id,
                'slug' => $equipment->slug,
                'name' => $equipment->name,
                'category_name' => $equipment->category->name,
                'primary_photo_url' => $equipment->primaryPhoto?->url(),
                'price_per_day' => $pricePerDay,
                'requested_quantity' => $qty,
                'available_quantity' => $available,
                'is_active' => $equipment->is_active,
                'line_total' => $lineTotal,
                'issue' => $issue,
            ];
        }

        $totalPrice = round($totalPrice, 2);
        $downPaymentRate = app(StoreSettingsService::class)->downPaymentRate();
        $downPaymentAmount = round($totalPrice * $downPaymentRate, 2);
        $remainingBalance = round($totalPrice - $downPaymentAmount, 2);

        return [
            'start_date' => $start->toDateString(),
            'end_date' => $end->toDateString(),
            'duration_days' => $durationDays,
            'items' => $previewItems,
            'daily_rate_total' => round($dailyRateTotal, 2),
            'total_price' => $totalPrice,
            'down_payment_amount' => $downPaymentAmount,
            'remaining_balance' => $remainingBalance,
            'expires_at_estimate' => $this->calculateExpiresAt(now(), $start)->toIso8601String(),
            'can_checkout' => $canCheckout,
        ];
    }

    /**
     * Atomically verify stock with row locks and create a customer booking, its items, and its initial 50% down payment.
     *
     * @param  array<int, int>  $requestedQuantities  Map of equipment_id => quantity
     *
     * @throws ValidationException
     */
    public function createCustomerBooking(
        User $customer,
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        array $requestedQuantities,
        ?string $notes = null,
    ): Booking {
        $start = ($startDate instanceof CarbonInterface
            ? CarbonImmutable::instance($startDate)
            : CarbonImmutable::parse($startDate)
        )->startOfDay();

        $end = ($endDate instanceof CarbonInterface
            ? CarbonImmutable::instance($endDate)
            : CarbonImmutable::parse($endDate)
        )->startOfDay();

        $durationDays = $this->availabilityService->durationDays($start, $end);
        $cleanNotes = is_string($notes) && trim($notes) !== '' ? trim($notes) : null;

        $attempts = 0;

        while (true) {
            $attempts++;

            try {
                return DB::transaction(function () use ($customer, $start, $end, $durationDays, $requestedQuantities, $cleanNotes): Booking {
                    $lockedEquipment = $this->availabilityService->lockAndVerifyAvailability(
                        requestedQuantities: $requestedQuantities,
                        startDate: $start,
                        endDate: $end,
                    );

                    $now = CarbonImmutable::now();
                    $invoiceNo = $this->generateNextInvoiceNumber($now);
                    $expiresAt = $this->calculateExpiresAt($now, $start);

                    $itemPayloads = [];
                    $totalPrice = 0.0;

                    foreach ($requestedQuantities as $equipmentId => $quantity) {
                        $id = (int) $equipmentId;
                        $qty = (int) $quantity;
                        $equipment = $lockedEquipment[$id];
                        $unitPrice = round((float) $equipment->price_per_day, 2);
                        $subtotal = round($unitPrice * $qty * $durationDays, 2);

                        $totalPrice += $subtotal;

                        $itemPayloads[] = [
                            'equipment_id' => $equipment->id,
                            'quantity' => $qty,
                            'price_per_day' => $unitPrice,
                        ];
                    }

                    $totalPrice = round($totalPrice, 2);
                    $downPaymentRate = app(StoreSettingsService::class)->downPaymentRate();
                    $downPaymentAmount = round($totalPrice * $downPaymentRate, 2);

                    $booking = Booking::query()->create([
                        'invoice_no' => $invoiceNo,
                        'user_id' => $customer->id,
                        'start_date' => $start->toDateString(),
                        'end_date' => $end->toDateString(),
                        'total_price' => $totalPrice,
                        'status' => BookingStatus::Pending,
                        'payment_status' => BookingPaymentStatus::Unsettled,
                        'expires_at' => $expiresAt,
                        'notes' => $cleanNotes,
                    ]);

                    foreach ($itemPayloads as $payload) {
                        BookingItem::query()->create([
                            'booking_id' => $booking->id,
                            ...$payload,
                        ]);
                    }

                    DownPayment::query()->create([
                        'booking_id' => $booking->id,
                        'amount' => $downPaymentAmount,
                        'status' => DownPaymentStatus::Unpaid,
                    ]);

                    return $booking->load(['items.equipment', 'downPayment']);
                });
            } catch (QueryException $exception) {
                if ($attempts < 3 && $this->isInvoiceUniqueViolation($exception)) {
                    continue;
                }

                throw $exception;
            }
        }
    }

    /**
     * Store or replace the customer's down payment transfer proof on the private local disk.
     *
     * @throws ValidationException
     */
    public function uploadDownPaymentProof(Booking $booking, UploadedFile $file): DownPayment
    {
        $extension = strtolower($file->guessExtension() ?: $file->getClientOriginalExtension() ?: 'bin');
        $directory = "down-payments/{$booking->id}";
        $filename = Str::uuid()->toString().'.'.$extension;
        $storedPath = Storage::disk('local')->putFileAs($directory, $file, $filename);

        if (! is_string($storedPath) || $storedPath === '') {
            throw ValidationException::withMessages([
                'proof' => 'Gagal menyimpan berkas bukti pembayaran. Silakan coba lagi.',
            ]);
        }

        try {
            return DB::transaction(function () use ($booking, $storedPath): DownPayment {
                /** @var Booking $lockedBooking */
                $lockedBooking = Booking::query()
                    ->with('downPayment')
                    ->whereKey($booking->id)
                    ->lockForUpdate()
                    ->firstOrFail();

                if (! $lockedBooking->canUploadDownPaymentProof()) {
                    throw ValidationException::withMessages([
                        'proof' => 'Bukti pembayaran DP tidak dapat diunggah karena pesanan sudah tidak menunggu konfirmasi atau telah melewati batas waktu.',
                    ]);
                }

                $downPayment = $lockedBooking->downPayment;

                if (! $downPayment instanceof DownPayment) {
                    throw ValidationException::withMessages([
                        'proof' => 'Data tagihan DP untuk pesanan ini tidak ditemukan.',
                    ]);
                }

                $previousPath = $downPayment->proof_path;

                $downPayment->forceFill([
                    'proof_path' => $storedPath,
                    'proof_uploaded_at' => now(),
                    'status' => DownPaymentStatus::PendingVerification,
                ])->save();

                if (is_string($previousPath) && $previousPath !== '' && $previousPath !== $storedPath) {
                    DB::afterCommit(static function () use ($previousPath): void {
                        Storage::disk('local')->delete($previousPath);
                    });
                }

                return $downPayment;
            });
        } catch (Throwable $exception) {
            Storage::disk('local')->delete($storedPath);

            throw $exception;
        }
    }

    /**
     * Self-cancel a booking within the 6-hour cancellation window (BR-04).
     *
     * @throws ValidationException
     */
    public function selfCancel(Booking $booking): Booking
    {
        return DB::transaction(function () use ($booking): Booking {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $lockedBooking->canSelfCancel()) {
                throw ValidationException::withMessages([
                    'booking' => 'Batas pembatalan mandiri (6 jam sejak pemesanan) telah berakhir. Silakan ajukan permohonan pembatalan.',
                ]);
            }

            $lockedBooking->forceFill([
                'status' => BookingStatus::Cancelled,
            ])->save();

            return $lockedBooking;
        });
    }

    /**
     * Submit a cancellation request after the 6-hour window (BR-04).
     *
     * @throws ValidationException
     */
    public function requestCancellation(Booking $booking, string $reason): CancellationRequest
    {
        $cleanReason = trim($reason);

        return DB::transaction(function () use ($booking, $cleanReason): CancellationRequest {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->whereKey($booking->id)
                ->lockForUpdate()
                ->firstOrFail();

            if (! $lockedBooking->canRequestCancellation()) {
                throw ValidationException::withMessages([
                    'reason' => 'Pengajuan pembatalan tidak dapat dilakukan untuk status atau waktu pesanan ini.',
                ]);
            }

            $hasPendingRequest = CancellationRequest::query()
                ->where('booking_id', $lockedBooking->id)
                ->where('status', CancellationRequestStatus::Pending->value)
                ->exists();

            if ($hasPendingRequest) {
                throw ValidationException::withMessages([
                    'reason' => 'Pengajuan pembatalan untuk pesanan ini sedang menunggu peninjauan.',
                ]);
            }

            $cancellationRequest = CancellationRequest::query()->create([
                'booking_id' => $lockedBooking->id,
                'reason' => $cleanReason,
                'previous_status' => $lockedBooking->status,
                'status' => CancellationRequestStatus::Pending,
            ]);

            $lockedBooking->forceFill([
                'status' => BookingStatus::CancelRequested,
            ])->save();

            return $cancellationRequest;
        });
    }

    /**
     * Mark all pending bookings whose expires_at timestamp has elapsed as expired (FR-02.9, BR-03).
     */
    public function expireOverduePendingBookings(?CarbonInterface $now = null): int
    {
        $timestamp = $now ?? now();

        return Booking::query()
            ->where('status', BookingStatus::Pending->value)
            ->where('expires_at', '<=', $timestamp)
            ->update([
                'status' => BookingStatus::Expired->value,
                'updated_at' => $timestamp,
            ]);
    }

    /**
     * Generate the next sequential invoice number for the given day (INV-YYYYMMDD-XXXX).
     */
    protected function generateNextInvoiceNumber(CarbonInterface $date): string
    {
        $prefix = 'INV-'.$date->format('Ymd').'-';

        $latestInvoice = Booking::query()
            ->where('invoice_no', 'like', $prefix.'%')
            ->orderByDesc('invoice_no')
            ->lockForUpdate()
            ->value('invoice_no');

        $nextSequence = 1;

        if (is_string($latestInvoice) && str_starts_with($latestInvoice, $prefix)) {
            $suffix = substr($latestInvoice, strlen($prefix));

            if (ctype_digit($suffix)) {
                $nextSequence = ((int) $suffix) + 1;
            }
        }

        return sprintf('%s%04d', $prefix, $nextSequence);
    }

    /**
     * Determine whether the given QueryException was caused by a unique constraint collision on invoice_no.
     */
    protected function isInvoiceUniqueViolation(QueryException $exception): bool
    {
        $message = strtolower($exception->getMessage());

        return str_contains($message, 'invoice_no')
            && (str_contains($message, 'unique') || str_contains($message, 'duplicate'));
    }
}
