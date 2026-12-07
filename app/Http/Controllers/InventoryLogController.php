<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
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
     * Display the global chronological inventory movement log with filters and monthly stats.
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

        if (! in_array($type, array_column(UnitEventType::cases(), 'value'), true)) {
            $type = '';
        }

        if (! in_array($period, ['today', '7d', '30d', 'this_month'], true)) {
            $period = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        $equipmentRecords = Equipment::query()
            ->select(['id', 'name'])
            ->orderBy('name')
            ->get();

        $equipmentOptions = $equipmentRecords
            ->map(fn (Equipment $equipment): array => [
                'value' => (string) $equipment->id,
                'label' => $equipment->name,
            ])
            ->all();

        if ($equipmentId > 0 && ! $equipmentRecords->contains('id', $equipmentId)) {
            $archivedEquipment = Equipment::query()
                ->withTrashed()
                ->select(['id', 'name', 'deleted_at'])
                ->find($equipmentId);

            if ($archivedEquipment !== null) {
                $equipmentOptions[] = [
                    'value' => (string) $archivedEquipment->id,
                    'label' => $archivedEquipment->deleted_at !== null
                        ? "{$archivedEquipment->name} (Diarsipkan)"
                        : $archivedEquipment->name,
                ];
            } else {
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

        $logs = UnitEvent::query()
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
                    'equipment_id' => $equipment->id,
                    'equipment_slug' => $equipment->slug,
                    'equipment_name' => $equipment->name,
                    'equipment_archived' => $equipment->deleted_at !== null,
                    'equipment_unit_id' => $unit->id,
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
            });

        $monthStart = now()->startOfMonth();

        /** @var object{total: int|string, month_total: int|string|null, month_in: int|string|null, month_out: int|string|null}|null $eventStats */
        $eventStats = UnitEvent::query()
            ->toBase()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) as month_total', [$monthStart])
            ->selectRaw('SUM(CASE WHEN created_at >= ? AND direction = ? THEN 1 ELSE 0 END) as month_in', [$monthStart, UnitEventDirection::In->value])
            ->selectRaw('SUM(CASE WHEN created_at >= ? AND direction = ? THEN 1 ELSE 0 END) as month_out', [$monthStart, UnitEventDirection::Out->value])
            ->first();

        $maintenanceUnitsCount = EquipmentUnit::query()
            ->whereHas('equipment')
            ->where('status', EquipmentUnitStatus::Maintenance)
            ->count();

        $canViewEquipment = $request->user()?->can('viewAny', Equipment::class) ?? false;

        return Inertia::render('inventory-logs/index', [
            'logs' => $logs,
            'filters' => [
                'search' => $search,
                'equipment_id' => $equipmentId > 0 ? (string) $equipmentId : '',
                'direction' => $direction,
                'type' => $type,
                'period' => $period,
            ],
            'stats' => [
                'total_events' => (int) ($eventStats->total ?? 0),
                'month_events' => (int) ($eventStats->month_total ?? 0),
                'month_in' => (int) ($eventStats->month_in ?? 0),
                'month_out' => (int) ($eventStats->month_out ?? 0),
                'maintenance_units' => $maintenanceUnitsCount,
            ],
            'equipmentOptions' => $equipmentOptions,
            'directionOptions' => UnitEventDirection::options(),
            'typeOptions' => UnitEventType::options(),
            'canViewEquipment' => $canViewEquipment,
        ]);
    }
}
