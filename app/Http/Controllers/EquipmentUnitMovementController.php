<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\UnitEventType;
use App\Http\Requests\Equipment\StoreUnitMovementRequest;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use App\Services\UnitMovementService;
use Illuminate\Http\RedirectResponse;
use Inertia\Inertia;

class EquipmentUnitMovementController extends Controller
{
    public function __construct(
        private readonly UnitMovementService $unitMovementService,
    ) {}

    /**
     * Record a quick warehouse movement action for a physical unit.
     */
    public function store(
        StoreUnitMovementRequest $request,
        Equipment $equipment,
        EquipmentUnit $unit,
    ): RedirectResponse {
        /** @var User $actor */
        $actor = $request->user();
        $validated = $request->validated();

        $type = UnitEventType::from((string) $validated['type']);
        $condition = isset($validated['unit_condition'])
            ? EquipmentUnitCondition::from((string) $validated['unit_condition'])
            : null;
        $notes = isset($validated['notes']) ? (string) $validated['notes'] : null;

        $this->unitMovementService->recordMovement(
            unit: $unit,
            type: $type,
            staff: $actor,
            condition: $condition,
            notes: $notes,
        );

        $message = match ($type) {
            UnitEventType::MaintenanceOut => "Unit {$unit->unit_code} dikirim ke perawatan.",
            UnitEventType::MaintenanceIn => "Perawatan unit {$unit->unit_code} selesai dan kembali tersedia.",
            UnitEventType::Deactivated => "Unit {$unit->unit_code} dikeluarkan dari rotasi sewa.",
            UnitEventType::Reactivated => "Unit {$unit->unit_code} diaktifkan kembali ke rotasi sewa.",
            default => 'Mutasi unit berhasil dicatat.',
        };

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $message,
        ]);

        return back();
    }
}
