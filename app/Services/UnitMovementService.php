<?php

namespace App\Services;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

class UnitMovementService
{
    /**
     * Create a new physical unit and record its initial stock-in event atomically.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function createUnit(Equipment $equipment, array $attributes, User $staff): EquipmentUnit
    {
        return DB::transaction(function () use ($equipment, $attributes, $staff): EquipmentUnit {
            /** @var EquipmentUnit $unit */
            $unit = $equipment->units()->create($attributes);

            $this->writeEvent(
                unit: $unit,
                type: UnitEventType::StockIn,
                staff: $staff,
                condition: $unit->unit_condition,
                notes: $unit->notes,
            );

            return $unit;
        });
    }

    /**
     * Update a physical unit and automatically record a ledger event when lifecycle state changes.
     *
     * @param  array<string, mixed>  $attributes
     */
    public function updateUnit(EquipmentUnit $unit, array $attributes, User $staff): EquipmentUnit
    {
        return DB::transaction(function () use ($unit, $attributes, $staff): EquipmentUnit {
            /** @var EquipmentUnit $lockedUnit */
            $lockedUnit = EquipmentUnit::query()
                ->lockForUpdate()
                ->findOrFail($unit->id);

            $previousStatus = $lockedUnit->status;
            $previousCondition = $lockedUnit->unit_condition;

            $rawNextStatus = $attributes['status'] ?? $previousStatus;
            $nextStatus = $rawNextStatus instanceof EquipmentUnitStatus
                ? $rawNextStatus
                : EquipmentUnitStatus::from((string) $rawNextStatus);

            if ($previousStatus === EquipmentUnitStatus::Rented && $nextStatus === EquipmentUnitStatus::Inactive) {
                throw ValidationException::withMessages([
                    'status' => 'Unit yang sedang disewa tidak dapat dinonaktifkan sebelum dikembalikan.',
                ]);
            }

            $lockedUnit->update($attributes);

            $eventType = $this->resolveUpdateEventType(
                previousStatus: $previousStatus,
                nextStatus: $lockedUnit->status,
                previousCondition: $previousCondition,
                nextCondition: $lockedUnit->unit_condition,
            );

            if ($eventType !== null) {
                $this->writeEvent(
                    unit: $lockedUnit,
                    type: $eventType,
                    staff: $staff,
                    condition: $lockedUnit->unit_condition,
                    notes: $lockedUnit->notes,
                );
            }

            return $lockedUnit;
        });
    }

    /**
     * Archive (soft-delete) a physical unit and record a retirement event atomically.
     */
    public function retireUnit(EquipmentUnit $unit, User $staff, ?string $notes = null): void
    {
        DB::transaction(function () use ($unit, $staff, $notes): void {
            /** @var EquipmentUnit $lockedUnit */
            $lockedUnit = EquipmentUnit::query()
                ->lockForUpdate()
                ->findOrFail($unit->id);

            if ($lockedUnit->status === EquipmentUnitStatus::Rented) {
                throw ValidationException::withMessages([
                    'unit' => 'Unit yang sedang disewa tidak dapat dihapus sebelum dikembalikan.',
                ]);
            }

            if ($lockedUnit->status === EquipmentUnitStatus::Maintenance) {
                throw ValidationException::withMessages([
                    'unit' => 'Unit yang sedang dalam perawatan tidak dapat dihapus sebelum perawatan selesai atau unit dinonaktifkan.',
                ]);
            }

            $this->writeEvent(
                unit: $lockedUnit,
                type: UnitEventType::Retired,
                staff: $staff,
                condition: $lockedUnit->unit_condition,
                notes: $notes ?? $lockedUnit->notes,
            );

            $lockedUnit->delete();
        });
    }

    /**
     * Execute a quick warehouse movement action with strict status-transition guards.
     */
    public function recordMovement(
        EquipmentUnit $unit,
        UnitEventType $type,
        User $staff,
        ?EquipmentUnitCondition $condition = null,
        ?string $notes = null,
    ): UnitEvent {
        return DB::transaction(function () use ($unit, $type, $staff, $condition, $notes): UnitEvent {
            /** @var EquipmentUnit $lockedUnit */
            $lockedUnit = EquipmentUnit::query()
                ->lockForUpdate()
                ->findOrFail($unit->id);

            $updates = [];

            if ($notes !== null) {
                $updates['notes'] = $notes;
            }

            match ($type) {
                UnitEventType::MaintenanceOut => $this->prepareMaintenanceOut($lockedUnit, $condition, $updates),
                UnitEventType::MaintenanceIn => $this->prepareMaintenanceIn($lockedUnit, $condition, $updates),
                UnitEventType::Deactivated => $this->prepareDeactivation($lockedUnit, $condition, $updates),
                UnitEventType::Reactivated => $this->prepareReactivation($lockedUnit, $condition, $updates),
                default => throw ValidationException::withMessages([
                    'type' => 'Jenis mutasi gudang tidak valid.',
                ]),
            };

            $lockedUnit->update($updates);

            return $this->writeEvent(
                unit: $lockedUnit,
                type: $type,
                staff: $staff,
                condition: $lockedUnit->unit_condition,
                notes: $notes,
            );
        });
    }

    /**
     * Validate and prepare attributes for sending a unit to maintenance.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareMaintenanceOut(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if ($unit->status !== EquipmentUnitStatus::Available) {
            throw ValidationException::withMessages([
                'type' => 'Hanya unit aktif yang tersedia yang dapat dikirim ke perawatan.',
            ]);
        }

        $updates['status'] = EquipmentUnitStatus::Maintenance;

        if ($condition !== null) {
            $updates['unit_condition'] = $condition;
        }
    }

    /**
     * Validate and prepare attributes for returning a unit from maintenance.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareMaintenanceIn(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if ($unit->status !== EquipmentUnitStatus::Maintenance) {
            throw ValidationException::withMessages([
                'type' => 'Hanya unit yang sedang dalam perawatan yang dapat diselesaikan perawatannya.',
            ]);
        }

        $updates['status'] = EquipmentUnitStatus::Available;
        $updates['unit_condition'] = $condition ?? EquipmentUnitCondition::Good;

        if (! array_key_exists('notes', $updates)) {
            $updates['notes'] = null;
        }
    }

    /**
     * Validate and prepare attributes for deactivating a unit.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareDeactivation(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if ($unit->status === EquipmentUnitStatus::Inactive) {
            throw ValidationException::withMessages([
                'type' => 'Unit ini sudah berstatus nonaktif.',
            ]);
        }

        if ($unit->status === EquipmentUnitStatus::Rented) {
            throw ValidationException::withMessages([
                'type' => 'Unit yang sedang disewa tidak dapat dinonaktifkan sebelum dikembalikan.',
            ]);
        }

        $updates['status'] = EquipmentUnitStatus::Inactive;

        if ($condition !== null) {
            $updates['unit_condition'] = $condition;
        }
    }

    /**
     * Validate and prepare attributes for reactivating an inactive unit.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareReactivation(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if ($unit->status !== EquipmentUnitStatus::Inactive) {
            throw ValidationException::withMessages([
                'type' => 'Unit ini sudah aktif.',
            ]);
        }

        $updates['status'] = EquipmentUnitStatus::Available;

        if ($condition !== null) {
            $updates['unit_condition'] = $condition;
        }

        if (! array_key_exists('notes', $updates)) {
            $updates['notes'] = null;
        }
    }

    /**
     * Determine which ledger event should be recorded for a direct unit edit.
     */
    protected function resolveUpdateEventType(
        EquipmentUnitStatus $previousStatus,
        EquipmentUnitStatus $nextStatus,
        EquipmentUnitCondition $previousCondition,
        EquipmentUnitCondition $nextCondition,
    ): ?UnitEventType {
        if ($previousStatus !== EquipmentUnitStatus::Inactive && $nextStatus === EquipmentUnitStatus::Inactive) {
            return UnitEventType::Deactivated;
        }

        if ($previousStatus === EquipmentUnitStatus::Inactive && $nextStatus !== EquipmentUnitStatus::Inactive) {
            return UnitEventType::Reactivated;
        }

        if ($previousStatus !== EquipmentUnitStatus::Maintenance && $nextStatus === EquipmentUnitStatus::Maintenance) {
            return UnitEventType::MaintenanceOut;
        }

        if ($previousStatus === EquipmentUnitStatus::Maintenance && $nextStatus === EquipmentUnitStatus::Available) {
            return UnitEventType::MaintenanceIn;
        }

        if ($previousCondition !== $nextCondition) {
            return UnitEventType::ConditionUpdated;
        }

        return null;
    }

    /**
     * Persist an immutable unit event row.
     */
    protected function writeEvent(
        EquipmentUnit $unit,
        UnitEventType $type,
        User $staff,
        ?EquipmentUnitCondition $condition,
        ?string $notes,
    ): UnitEvent {
        /** @var UnitEvent $event */
        $event = $unit->events()->create([
            'type' => $type,
            'direction' => $type->direction(),
            'unit_condition' => $condition,
            'notes' => $notes,
            'staff_id' => $staff->id,
        ]);

        return $event;
    }
}
