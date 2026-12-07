<?php

namespace App\Http\Controllers;

use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use App\Models\Equipment;
use App\Models\UnitEvent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class InventoryLogController extends Controller
{
    /**
     * Display the global chronological inventory movement log with filters and direction tab counts.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', UnitEvent::class);

        $search = $request->string('search')->trim()->value();
        $equipmentId = $request->integer('equipment_id');
        $direction = $request->string('direction')->trim()->value();
        $type = $request->string('type')->trim()->value();
        $period = $request->string('period')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if (! in_array($direction, array_column(UnitEventDirection::cases(), 'value'), true)) {
            $direction = '';
        }

        $resolvedType = UnitEventType::tryFrom($type);

        if ($resolvedType === null) {
            $type = '';
        } elseif ($direction !== '' && $resolvedType->direction()->value !== $direction) {
            $type = '';
        }

        if (! in_array($period, ['today', '7d', '30d', 'this_month'], true)) {
            $period = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        $selectedEquipment = null;

        if ($equipmentId > 0) {
            $selectedEquipment = Equipment::query()
                ->withTrashed()
                ->select(['id', 'name', 'deleted_at'])
                ->find($equipmentId);

            if ($selectedEquipment === null) {
                $equipmentId = 0;
            }
        }

        $periodStart = match ($period) {
            'today' => now()->startOfDay(),
            '7d' => now()->subDays(6)->startOfDay(),
            '30d' => now()->subDays(29)->startOfDay(),
            'this_month' => now()->startOfMonth(),
            default => null,
        };

        $canViewEquipment = $request->user()?->can('viewAny', Equipment::class) ?? false;

        return Inertia::render('inventory-logs/index', [
            'logs' => fn () => UnitEvent::query()
                ->select([
                    'id',
                    'equipment_unit_id',
                    'type',
                    'direction',
                    'unit_condition',
                    'notes',
                    'staff_id',
                    'created_at',
                ])
                ->with([
                    'equipmentUnit:id,equipment_id,unit_code,deleted_at',
                    'equipmentUnit.equipment' => fn (BelongsTo $query): BelongsTo => $query
                        ->withTrashed()
                        ->select(['id', 'name', 'slug', 'deleted_at']),
                    'staff:id,name',
                ])
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested
                            ->where('notes', 'like', "%{$search}%")
                            ->orWhereHas('equipmentUnit', function (Builder $unitQuery) use ($search): void {
                                $unitQuery
                                    ->withTrashed()
                                    ->where('unit_code', 'like', "%{$search}%")
                                    ->orWhereHas('equipment', function (Builder $equipmentQuery) use ($search): void {
                                        $equipmentQuery
                                            ->withTrashed()
                                            ->where('name', 'like', "%{$search}%");
                                    });
                            })
                            ->orWhereHas('staff', function (Builder $staffQuery) use ($search): void {
                                $staffQuery->where('name', 'like', "%{$search}%");
                            });
                    });
                })
                ->when($equipmentId > 0, function (Builder $query) use ($equipmentId): void {
                    $query->whereHas('equipmentUnit', function (Builder $unitQuery) use ($equipmentId): void {
                        $unitQuery
                            ->withTrashed()
                            ->where('equipment_id', $equipmentId);
                    });
                })
                ->when($direction !== '', fn (Builder $query): Builder => $query->where('direction', $direction))
                ->when($type !== '', fn (Builder $query): Builder => $query->where('type', $type))
                ->when($periodStart !== null, fn (Builder $query): Builder => $query->where('created_at', '>=', $periodStart))
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->paginate($perPage)
                ->withQueryString()
                ->through(function (UnitEvent $event): array {
                    $unit = $event->equipmentUnit;
                    /** @var Equipment $equipment */
                    $equipment = $unit->equipment;

                    return [
                        'id' => $event->id,
                        'equipment_slug' => $equipment->slug,
                        'equipment_name' => $equipment->name,
                        'equipment_archived' => $equipment->deleted_at !== null,
                        'unit_code' => $unit->unit_code,
                        'unit_archived' => $unit->deleted_at !== null,
                        'type' => $event->type->value,
                        'type_label' => $event->type->label(),
                        'direction' => $event->direction->value,
                        'direction_label' => $event->direction->label(),
                        'unit_condition' => $event->unit_condition?->value,
                        'unit_condition_label' => $event->unit_condition?->label(),
                        'notes' => $event->notes,
                        'staff_name' => $event->staff->name,
                        'created_at' => $event->created_at->toISOString(),
                    ];
                }),
            'filters' => [
                'search' => $search,
                'equipment_id' => $equipmentId > 0 ? (string) $equipmentId : '',
                'direction' => $direction,
                'type' => $type,
                'period' => $period,
            ],
            'stats' => function () use ($equipmentId, $periodStart): array {
                /** @var object{total: int|string, in_count: int|string|null, out_count: int|string|null, status_count: int|string|null, audit_count: int|string|null}|null $counts */
                $counts = UnitEvent::query()
                    ->when($equipmentId > 0, function (Builder $query) use ($equipmentId): void {
                        $query->whereHas('equipmentUnit', function (Builder $unitQuery) use ($equipmentId): void {
                            $unitQuery
                                ->withTrashed()
                                ->where('equipment_id', $equipmentId);
                        });
                    })
                    ->when($periodStart !== null, fn (Builder $query): Builder => $query->where('created_at', '>=', $periodStart))
                    ->toBase()
                    ->selectRaw('COUNT(*) as total')
                    ->selectRaw('SUM(CASE WHEN direction = ? THEN 1 ELSE 0 END) as in_count', [UnitEventDirection::In->value])
                    ->selectRaw('SUM(CASE WHEN direction = ? THEN 1 ELSE 0 END) as out_count', [UnitEventDirection::Out->value])
                    ->selectRaw('SUM(CASE WHEN direction = ? THEN 1 ELSE 0 END) as status_count', [UnitEventDirection::Status->value])
                    ->selectRaw('SUM(CASE WHEN direction = ? THEN 1 ELSE 0 END) as audit_count', [UnitEventDirection::Audit->value])
                    ->first();

                return [
                    'total' => (int) ($counts->total ?? 0),
                    'in' => (int) ($counts->in_count ?? 0),
                    'out' => (int) ($counts->out_count ?? 0),
                    'status' => (int) ($counts->status_count ?? 0),
                    'audit' => (int) ($counts->audit_count ?? 0),
                ];
            },
            'equipmentOptions' => function () use ($selectedEquipment): array {
                $options = Equipment::query()
                    ->select(['id', 'name'])
                    ->orderBy('name')
                    ->get()
                    ->map(fn (Equipment $equipment): array => [
                        'value' => (string) $equipment->id,
                        'label' => $equipment->name,
                    ])
                    ->all();

                if ($selectedEquipment !== null && $selectedEquipment->deleted_at !== null) {
                    $options[] = [
                        'value' => (string) $selectedEquipment->id,
                        'label' => "{$selectedEquipment->name} (Diarsipkan)",
                    ];
                }

                return $options;
            },
            'typeOptions' => UnitEventType::options(),
            'canViewEquipment' => $canViewEquipment,
        ]);
    }
}
