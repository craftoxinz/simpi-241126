<?php

namespace App\Services;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CollateralStatus;
use App\Enums\CollateralType;
use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Collateral;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class RentalFulfillmentService
{
    /**
     * Record receipt of the customer's original KTP collateral prior to handover (FR-08.8, BR-10).
     *
     * @throws ValidationException
     */
    public function recordCollateralReceived(Booking $booking, User $staff): Collateral
    {
        return DB::transaction(function () use ($booking, $staff): Collateral {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with('collateral')
                ->findOrFail($booking->id);

            if ($locked->status !== BookingStatus::Accepted) {
                throw ValidationException::withMessages([
                    'collateral' => 'Penerimaan KTP hanya dapat dicatat untuk pesanan berstatus Diterima.',
                ]);
            }

            if ($locked->collateral instanceof Collateral) {
                throw ValidationException::withMessages([
                    'collateral' => 'Jaminan KTP untuk pesanan ini sudah tercatat.',
                ]);
            }

            return Collateral::query()->create([
                'booking_id' => $locked->id,
                'type' => CollateralType::Ktp,
                'status' => CollateralStatus::Received,
                'received_at' => CarbonImmutable::now(),
                'received_by' => $staff->id,
            ]);
        });
    }

    /**
     * Record return of the customer's KTP collateral after booking return and full payment (FR-08.8, BR-10).
     *
     * @throws ValidationException
     */
    public function recordCollateralReturned(Booking $booking, User $staff): Collateral
    {
        return DB::transaction(function () use ($booking, $staff): Collateral {
            /** @var Booking $locked */
            $locked = Booking::query()
                ->lockForUpdate()
                ->with('collateral')
                ->findOrFail($booking->id);

            $collateral = $locked->collateral;

            if (! $collateral instanceof Collateral || $collateral->status !== CollateralStatus::Received) {
                throw ValidationException::withMessages([
                    'collateral' => 'Jaminan KTP tidak sedang ditahan untuk pesanan ini.',
                ]);
            }

            if ($locked->status !== BookingStatus::Returned) {
                throw ValidationException::withMessages([
                    'collateral' => 'KTP hanya dapat dikembalikan setelah seluruh alat dikembalikan.',
                ]);
            }

            if ($locked->payment_status !== BookingPaymentStatus::Settled) {
                throw ValidationException::withMessages([
                    'collateral' => 'KTP hanya dapat dikembalikan setelah pelunasan sewa dikonfirmasi.',
                ]);
            }

            if ($locked->charges()->whereNull('paid_at')->exists()) {
                throw ValidationException::withMessages([
                    'collateral' => 'KTP hanya dapat dikembalikan setelah seluruh denda atau ganti rugi dilunasi.',
                ]);
            }

            $collateral->forceFill([
                'status' => CollateralStatus::Returned,
                'returned_at' => CarbonImmutable::now(),
                'returned_by' => $staff->id,
            ])->save();

            return $collateral;
        });
    }

    /**
     * Look up a physical unit by QR/manual unit_code and determine valid handover or return context (FR-08.3).
     *
     * @return array<string, mixed>|null
     */
    public function lookupUnitForScan(string $unitCode, ?Booking $contextBooking = null): ?array
    {
        $normalized = strtoupper(trim($unitCode));

        if ($normalized === '') {
            return null;
        }

        $unit = EquipmentUnit::query()
            ->with(['equipment:id,category_id,name', 'equipment.category:id,name'])
            ->where('unit_code', $normalized)
            ->first();

        if (! $unit instanceof EquipmentUnit) {
            return null;
        }

        $activeBooking = null;
        $canReturn = false;

        if ($unit->status === EquipmentUnitStatus::Rented) {
            $openHandover = $this->findOpenHandoverEvent($unit);

            if ($openHandover instanceof UnitEvent && $openHandover->booking instanceof Booking) {
                $booking = $openHandover->booking;
                $canReturn = true;
                $activeBooking = [
                    'id' => $booking->id,
                    'invoice_no' => $booking->invoice_no,
                    'customer_name' => $booking->user->name,
                    'start_date' => $booking->start_date->toDateString(),
                    'end_date' => $booking->end_date->toDateString(),
                    'is_overdue' => $booking->end_date->isBefore(today()),
                ];
            }
        }

        $canHandover = false;
        $handoverBlockReason = null;

        if ($contextBooking instanceof Booking) {
            $contextBooking->loadMissing(['collateral', 'items']);

            if (! in_array($contextBooking->status, [BookingStatus::Accepted, BookingStatus::Active], true)) {
                $handoverBlockReason = 'Pesanan tidak dalam status siap serah terima.';
            } elseif (! $contextBooking->collateral instanceof Collateral || $contextBooking->collateral->status !== CollateralStatus::Received) {
                $handoverBlockReason = 'Jaminan KTP belum dicatat diterima untuk pesanan ini (BR-06).';
            } elseif ($unit->status !== EquipmentUnitStatus::Available) {
                $handoverBlockReason = "Unit sedang berstatus {$unit->status->label()}, tidak tersedia untuk diserahkan.";
            } else {
                $matchingItem = $contextBooking->items->firstWhere('equipment_id', $unit->equipment_id);

                if (! $matchingItem instanceof BookingItem) {
                    $handoverBlockReason = 'Alat ini tidak termasuk dalam daftar pesanan yang dipilih.';
                } else {
                    $handedOverCount = UnitEvent::query()
                        ->where('booking_item_id', $matchingItem->id)
                        ->where('type', UnitEventType::Handover->value)
                        ->count();

                    if ($handedOverCount >= $matchingItem->quantity) {
                        $handoverBlockReason = 'Jumlah unit untuk alat ini pada pesanan tersebut sudah terpenuhi.';
                    } else {
                        $canHandover = true;
                    }
                }
            }
        }

        return [
            'id' => $unit->id,
            'unit_code' => $unit->unit_code,
            'equipment_id' => $unit->equipment_id,
            'equipment_name' => $unit->equipment->name,
            'category_name' => $unit->equipment->category->name,
            'status' => $unit->status->value,
            'status_label' => $unit->status->label(),
            'unit_condition' => $unit->unit_condition->value,
            'unit_condition_label' => $unit->unit_condition->label(),
            'can_handover' => $canHandover,
            'handover_block_reason' => $handoverBlockReason,
            'can_return' => $canReturn,
            'active_booking' => $activeBooking,
        ];
    }

    /**
     * Confirm physical unit handover for a booking (FR-08.4, FR-08.5, FR-08.6, FR-08.7, BR-06).
     *
     * @throws ValidationException
     */
    public function confirmHandover(
        Booking $booking,
        EquipmentUnit $unit,
        User $staff,
        ?string $notes = null,
    ): UnitEvent {
        $cleanNotes = is_string($notes) && trim($notes) !== '' ? trim($notes) : null;

        return DB::transaction(function () use ($booking, $unit, $staff, $cleanNotes): UnitEvent {
            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->lockForUpdate()
                ->with(['collateral', 'items'])
                ->findOrFail($booking->id);

            /** @var EquipmentUnit $lockedUnit */
            $lockedUnit = EquipmentUnit::query()
                ->lockForUpdate()
                ->findOrFail($unit->id);

            if (! in_array($lockedBooking->status, [BookingStatus::Accepted, BookingStatus::Active], true)) {
                throw ValidationException::withMessages([
                    'unit_code' => 'Serah terima hanya dapat dilakukan untuk pesanan berstatus Diterima atau Sedang Disewa.',
                ]);
            }

            if (! $lockedBooking->collateral instanceof Collateral || $lockedBooking->collateral->status !== CollateralStatus::Received) {
                throw ValidationException::withMessages([
                    'unit_code' => 'Catat penerimaan jaminan KTP terlebih dahulu sebelum serah terima alat (BR-06).',
                ]);
            }

            if ($lockedUnit->status !== EquipmentUnitStatus::Available) {
                throw ValidationException::withMessages([
                    'unit_code' => "Unit {$lockedUnit->unit_code} sedang berstatus {$lockedUnit->status->label()} dan tidak dapat diserahkan.",
                ]);
            }

            $matchingItem = $lockedBooking->items->firstWhere('equipment_id', $lockedUnit->equipment_id);

            if (! $matchingItem instanceof BookingItem) {
                throw ValidationException::withMessages([
                    'unit_code' => "Unit {$lockedUnit->unit_code} tidak sesuai dengan daftar alat pada pesanan {$lockedBooking->invoice_no}.",
                ]);
            }

            $handedOverCount = UnitEvent::query()
                ->where('booking_item_id', $matchingItem->id)
                ->where('type', UnitEventType::Handover->value)
                ->count();

            if ($handedOverCount >= $matchingItem->quantity) {
                throw ValidationException::withMessages([
                    'unit_code' => 'Kuota serah terima untuk jenis alat ini pada pesanan tersebut sudah lengkap.',
                ]);
            }

            $now = CarbonImmutable::now();

            $event = UnitEvent::query()->create([
                'equipment_unit_id' => $lockedUnit->id,
                'booking_id' => $lockedBooking->id,
                'booking_item_id' => $matchingItem->id,
                'type' => UnitEventType::Handover,
                'direction' => UnitEventType::Handover->direction(),
                'unit_condition' => $lockedUnit->unit_condition,
                'notes' => $cleanNotes,
                'staff_id' => $staff->id,
                'created_at' => $now,
            ]);

            $lockedUnit->forceFill([
                'status' => EquipmentUnitStatus::Rented,
            ])->save();

            if ($lockedBooking->status === BookingStatus::Accepted) {
                $lockedBooking->forceFill([
                    'status' => BookingStatus::Active,
                    'handed_over_at' => $now,
                ])->save();
            }

            return $event;
        });
    }

    /**
     * Confirm physical unit return, update unit condition/status, and mark booking returned once all units are back (FR-08.4, FR-08.5, FR-09.2).
     *
     * @return array{event: UnitEvent, booking: Booking, booking_completed: bool}
     *
     * @throws ValidationException
     */
    public function confirmReturn(
        EquipmentUnit $unit,
        User $staff,
        EquipmentUnitCondition $condition,
        ?string $notes = null,
        bool $sendToMaintenance = false,
    ): array {
        $cleanNotes = is_string($notes) && trim($notes) !== '' ? trim($notes) : null;

        return DB::transaction(function () use ($unit, $staff, $condition, $cleanNotes, $sendToMaintenance): array {
            /** @var EquipmentUnit $lockedUnit */
            $lockedUnit = EquipmentUnit::query()
                ->lockForUpdate()
                ->findOrFail($unit->id);

            if ($lockedUnit->status !== EquipmentUnitStatus::Rented) {
                throw ValidationException::withMessages([
                    'unit_code' => "Unit {$lockedUnit->unit_code} tidak sedang berstatus Disewa.",
                ]);
            }

            $openHandover = $this->findOpenHandoverEvent($lockedUnit);

            if (! $openHandover instanceof UnitEvent || $openHandover->booking_id === null) {
                throw ValidationException::withMessages([
                    'unit_code' => "Tidak ditemukan catatan serah terima aktif untuk unit {$lockedUnit->unit_code}.",
                ]);
            }

            /** @var Booking $lockedBooking */
            $lockedBooking = Booking::query()
                ->lockForUpdate()
                ->findOrFail($openHandover->booking_id);

            $now = CarbonImmutable::now();

            $returnEvent = UnitEvent::query()->create([
                'equipment_unit_id' => $lockedUnit->id,
                'booking_id' => $lockedBooking->id,
                'booking_item_id' => $openHandover->booking_item_id,
                'type' => UnitEventType::Return,
                'direction' => UnitEventType::Return->direction(),
                'unit_condition' => $condition,
                'notes' => $cleanNotes,
                'staff_id' => $staff->id,
                'created_at' => $now,
            ]);

            $nextStatus = $sendToMaintenance
                ? EquipmentUnitStatus::Maintenance
                : EquipmentUnitStatus::Available;

            $lockedUnit->forceFill([
                'status' => $nextStatus,
                'unit_condition' => $condition,
            ])->save();

            if ($sendToMaintenance) {
                UnitEvent::query()->create([
                    'equipment_unit_id' => $lockedUnit->id,
                    'booking_id' => null,
                    'booking_item_id' => null,
                    'type' => UnitEventType::MaintenanceOut,
                    'direction' => UnitEventType::MaintenanceOut->direction(),
                    'unit_condition' => $condition,
                    'notes' => $cleanNotes !== null
                        ? "Dikirim ke perawatan setelah pengembalian {$lockedBooking->invoice_no}: {$cleanNotes}"
                        : "Dikirim ke perawatan setelah pengembalian {$lockedBooking->invoice_no}.",
                    'staff_id' => $staff->id,
                    'created_at' => $now->addSecond(),
                ]);
            }

            $handoverCount = UnitEvent::query()
                ->where('booking_id', $lockedBooking->id)
                ->where('type', UnitEventType::Handover->value)
                ->count();

            $returnCount = UnitEvent::query()
                ->where('booking_id', $lockedBooking->id)
                ->where('type', UnitEventType::Return->value)
                ->count();

            $bookingCompleted = $handoverCount > 0 && $returnCount >= $handoverCount;

            if ($bookingCompleted && $lockedBooking->status === BookingStatus::Active) {
                $lockedBooking->forceFill([
                    'status' => BookingStatus::Returned,
                    'returned_at' => $now,
                ])->save();
            }

            return [
                'event' => $returnEvent,
                'booking' => $lockedBooking,
                'booking_completed' => $bookingCompleted,
            ];
        });
    }

    /**
     * Find the latest handover event for a rented unit that has not yet been matched by a return event.
     */
    private function findOpenHandoverEvent(EquipmentUnit $unit): ?UnitEvent
    {
        $latestHandover = UnitEvent::query()
            ->with(['booking.user:id,name'])
            ->where('equipment_unit_id', $unit->id)
            ->where('type', UnitEventType::Handover->value)
            ->whereNotNull('booking_id')
            ->latest('id')
            ->first();

        if (! $latestHandover instanceof UnitEvent) {
            return null;
        }

        $alreadyReturned = UnitEvent::query()
            ->where('equipment_unit_id', $unit->id)
            ->where('booking_id', $latestHandover->booking_id)
            ->where('type', UnitEventType::Return->value)
            ->where('id', '>', $latestHandover->id)
            ->exists();

        return $alreadyReturned ? null : $latestHandover;
    }
}
