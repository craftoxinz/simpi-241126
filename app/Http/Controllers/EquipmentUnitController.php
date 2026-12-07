<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Http\Requests\Equipment\StoreEquipmentUnitRequest;
use App\Http\Requests\Equipment\UpdateEquipmentUnitRequest;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use App\Services\UnitMovementService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentUnitController extends Controller
{
    public function __construct(
        private readonly UnitMovementService $unitMovementService,
    ) {}

    /**
     * Display the global physical units inventory across all equipment.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', EquipmentUnit::class);

        $search = $request->string('search')->trim()->value();
        $equipmentId = $request->integer('equipment_id');
        $status = $request->string('status')->trim()->value();
        $condition = $request->string('condition')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if ($equipmentId > 0 && ! Equipment::query()->whereKey($equipmentId)->exists()) {
            $equipmentId = 0;
        }

        if (! in_array($status, array_column(EquipmentUnitStatus::cases(), 'value'), true)) {
            $status = '';
        }

        if (! in_array($condition, array_column(EquipmentUnitCondition::cases(), 'value'), true)) {
            $condition = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        $canManagePurchasePrice = $request->user()?->can('managePurchasePrice', EquipmentUnit::class) ?? false;

        return Inertia::render('equipment-units/index', [
            'units' => fn () => EquipmentUnit::query()
                ->whereHas('equipment')
                ->select([
                    'id',
                    'equipment_id',
                    'unit_code',
                    'status',
                    'unit_condition',
                    'purchase_price',
                    'notes',
                ])
                ->with([
                    'equipment:id,category_id,name,slug',
                    'equipment.category:id,name',
                ])
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested
                            ->where('unit_code', 'like', "%{$search}%")
                            ->orWhere('notes', 'like', "%{$search}%")
                            ->orWhereHas('equipment', function (Builder $equipmentQuery) use ($search): void {
                                $equipmentQuery->where('name', 'like', "%{$search}%");
                            });
                    });
                })
                ->when($equipmentId > 0, fn (Builder $query): Builder => $query->where('equipment_id', $equipmentId))
                ->when($status !== '', fn (Builder $query): Builder => $query->where('status', $status))
                ->when($condition !== '', fn (Builder $query): Builder => $query->where('unit_condition', $condition))
                ->orderBy('unit_code')
                ->orderBy('id')
                ->paginate($perPage)
                ->withQueryString()
                ->through(fn (EquipmentUnit $unit): array => [
                    'id' => $unit->id,
                    'equipment_id' => $unit->equipment_id,
                    'equipment_slug' => $unit->equipment->slug,
                    'equipment_name' => $unit->equipment->name,
                    'category_name' => $unit->equipment->category->name,
                    'unit_code' => $unit->unit_code,
                    'status' => $unit->status->value,
                    'status_label' => $unit->status->label(),
                    'unit_condition' => $unit->unit_condition->value,
                    'unit_condition_label' => $unit->unit_condition->label(),
                    'purchase_price' => $canManagePurchasePrice && $unit->purchase_price !== null
                        ? (float) $unit->purchase_price
                        : null,
                    'notes' => $unit->notes,
                ]),
            'equipmentOptions' => fn (): array => Equipment::query()
                ->select(['id', 'name'])
                ->orderBy('name')
                ->get()
                ->map(fn (Equipment $equipment): array => [
                    'value' => (string) $equipment->id,
                    'label' => $equipment->name,
                ])
                ->all(),
            'filters' => [
                'search' => $search,
                'equipment_id' => $equipmentId > 0 ? (string) $equipmentId : '',
                'status' => $status,
                'condition' => $condition,
            ],
            'stats' => function () use ($equipmentId): array {
                /** @var object{total: int|string, available: int|string|null, rented: int|string|null, maintenance: int|string|null, inactive: int|string|null}|null $stats */
                $stats = EquipmentUnit::query()
                    ->whereHas('equipment')
                    ->when($equipmentId > 0, fn (Builder $query): Builder => $query->where('equipment_id', $equipmentId))
                    ->toBase()
                    ->selectRaw('COUNT(*) as total')
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as available', [EquipmentUnitStatus::Available->value])
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as rented', [EquipmentUnitStatus::Rented->value])
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as maintenance', [EquipmentUnitStatus::Maintenance->value])
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as inactive', [EquipmentUnitStatus::Inactive->value])
                    ->first();

                return [
                    'total' => (int) ($stats->total ?? 0),
                    'available' => (int) ($stats->available ?? 0),
                    'rented' => (int) ($stats->rented ?? 0),
                    'maintenance' => (int) ($stats->maintenance ?? 0),
                    'inactive' => (int) ($stats->inactive ?? 0),
                ];
            },
            'statusOptions' => EquipmentUnitStatus::options(),
            'conditionOptions' => EquipmentUnitCondition::options(),
            'canManagePurchasePrice' => $canManagePurchasePrice,
        ]);
    }

    /**
     * Store a newly created physical unit under an equipment item.
     */
    public function store(StoreEquipmentUnitRequest $request, Equipment $equipment): RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        $this->unitMovementService->createUnit(
            equipment: $equipment,
            attributes: $request->validated(),
            staff: $actor,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Unit fisik berhasil ditambahkan.',
        ]);

        return back();
    }

    /**
     * Update the specified physical unit.
     */
    public function update(
        UpdateEquipmentUnitRequest $request,
        Equipment $equipment,
        EquipmentUnit $unit,
    ): RedirectResponse {
        /** @var User $actor */
        $actor = $request->user();

        $this->unitMovementService->updateUnit(
            unit: $unit,
            attributes: $request->validated(),
            staff: $actor,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data unit fisik berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Soft-delete the specified physical unit.
     */
    public function destroy(Request $request, Equipment $equipment, EquipmentUnit $unit): RedirectResponse
    {
        Gate::authorize('delete', $unit);

        /** @var User $actor */
        $actor = $request->user();

        $this->unitMovementService->retireUnit(
            unit: $unit,
            staff: $actor,
        );

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Unit fisik berhasil dihapus.',
        ]);

        return back();
    }
}
