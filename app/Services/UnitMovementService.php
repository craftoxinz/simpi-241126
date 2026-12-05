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

            $previousActive = $lockedUnit->is_active;
            $previousStatus = $lockedUnit->status;
            $previousCondition = $lockedUnit->unit_condition;

            $nextActive = array_key_exists('is_active', $attributes)
                ? (bool) $attributes['is_active']
                : $previousActive;

            if ($previousStatus === EquipmentUnitStatus::Rented && ! $nextActive) {
                throw ValidationException::withMessages([
                    'is_active' => 'Unit yang sedang disewa tidak dapat dinonaktifkan sebelum dikembalikan.',
                ]);
            }

            $lockedUnit->update($attributes);

            $eventType = $this->resolveUpdateEventType(
                previousActive: $previousActive,
                nextActive: $lockedUnit->is_active,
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
        if (! $unit->is_active || $unit->status !== EquipmentUnitStatus::Available) {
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
        if (! $unit->is_active || $unit->status !== EquipmentUnitStatus::Maintenance) {
            throw ValidationException::withMessages([
                'type' => 'Hanya unit yang sedang dalam perawatan yang dapat diselesaikan perawatannya.',
            ]);
        }

        $updates['status'] = EquipmentUnitStatus::Available;
        $updates['unit_condition'] = $condition ?? EquipmentUnitCondition::Good;
    }

    /**
     * Validate and prepare attributes for removing a unit from active rental rotation.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareDeactivation(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if (! $unit->is_active) {
            throw ValidationException::withMessages([
                'type' => 'Unit ini sudah berada di luar rotasi sewa.',
            ]);
        }

        if ($unit->status === EquipmentUnitStatus::Rented) {
            throw ValidationException::withMessages([
                'type' => 'Unit yang sedang disewa tidak dapat dikeluarkan dari rotasi sebelum dikembalikan.',
            ]);
        }

        $updates['is_active'] = false;
        $updates['status'] = EquipmentUnitStatus::Available;

        if ($condition !== null) {
            $updates['unit_condition'] = $condition;
        }
    }

    /**
     * Validate and prepare attributes for returning an inactive unit back to rental rotation.
     *
     * @param  array<string, mixed>  $updates
     */
    protected function prepareReactivation(
        EquipmentUnit $unit,
        ?EquipmentUnitCondition $condition,
        array &$updates,
    ): void {
        if ($unit->is_active) {
            throw ValidationException::withMessages([
                'type' => 'Unit ini sudah aktif dalam rotasi sewa.',
            ]);
        }

        $updates['is_active'] = true;
        $updates['status'] = EquipmentUnitStatus::Available;

        if ($condition !== null) {
            $updates['unit_condition'] = $condition;
        }
    }

    /**
     * Determine which ledger event should be recorded for a direct unit edit.
     */
    protected function resolveUpdateEventType(
        bool $previousActive,
        bool $nextActive,
        EquipmentUnitStatus $previousStatus,
        EquipmentUnitStatus $nextStatus,
        EquipmentUnitCondition $previousCondition,
        EquipmentUnitCondition $nextCondition,
    ): ?UnitEventType {
        if ($previousActive && ! $nextActive) {
            return UnitEventType::Deactivated;
        }

        if (! $previousActive && $nextActive) {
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
