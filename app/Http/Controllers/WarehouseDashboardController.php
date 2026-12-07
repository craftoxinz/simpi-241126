<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Services\EquipmentStockThresholdService;
use App\Services\UnitCodeSuggestionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class WarehouseDashboardController extends Controller
{
    public function __construct(
        protected EquipmentStockThresholdService $stockThresholdService,
        protected UnitCodeSuggestionService $unitCodeSuggestionService,
    ) {}

    /**
     * Display the operational warehouse dashboard summarizing fleet stock,
     * maintenance/damage alerts, low-stock watchlist, and recent inventory logs.
     */
    public function __invoke(Request $request): Response
    {
        Gate::authorize('viewAny', Equipment::class);

        $catalogMetrics = null;
        $resolveCatalogMetrics = function () use (&$catalogMetrics): array {
            if ($catalogMetrics !== null) {
                return $catalogMetrics;
            }

            $unitCountsSubquery = EquipmentUnit::query()
                ->toBase()
                ->whereNull('deleted_at')
                ->select('equipment_id')
                ->selectRaw('COUNT(*) as units_count')
                ->selectRaw('SUM(CASE WHEN status != ? THEN 1 ELSE 0 END) as operational_units_count', [EquipmentUnitStatus::Inactive->value])
                ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as available_units_count', [EquipmentUnitStatus::Available->value])
                ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as maintenance_units_count', [EquipmentUnitStatus::Maintenance->value])
                ->groupBy('equipment_id');

            $photoCountsSubquery = EquipmentPhoto::query()
                ->toBase()
                ->select('equipment_id')
                ->selectRaw('COUNT(*) as photos_count')
                ->groupBy('equipment_id');

            $equipmentItems = Equipment::query()
                ->select([
                    'equipment.id',
                    'equipment.category_id',
                    'equipment.name',
                    'equipment.slug',
                    'equipment.is_active',
                ])
                ->selectRaw('COALESCE(unit_counts.units_count, 0) as units_count')
                ->selectRaw('COALESCE(unit_counts.operational_units_count, 0) as operational_units_count')
                ->selectRaw('COALESCE(unit_counts.available_units_count, 0) as available_units_count')
                ->selectRaw('COALESCE(unit_counts.maintenance_units_count, 0) as maintenance_units_count')
                ->selectRaw('COALESCE(photo_counts.photos_count, 0) as photos_count')
                ->leftJoinSub($unitCountsSubquery, 'unit_counts', 'unit_counts.equipment_id', '=', 'equipment.id')
                ->leftJoinSub($photoCountsSubquery, 'photo_counts', 'photo_counts.equipment_id', '=', 'equipment.id')
                ->orderBy('equipment.name')
                ->toBase()
                ->get();

            $hasActiveEquipment = false;

            foreach ($equipmentItems as $item) {
                if ((bool) $item->is_active) {
                    $hasActiveEquipment = true;

                    break;
                }
            }

            $dailyOutflowsByEquipment = [];

            if ($hasActiveEquipment) {
                $outflowWindowStart = now()
                    ->subDays(EquipmentStockThresholdService::DEMAND_WINDOW_DAYS - 1)
                    ->startOfDay();

                $dailyOutflowRows = DB::table('unit_events')
                    ->join('equipment_units', 'equipment_units.id', '=', 'unit_events.equipment_unit_id')
                    ->join('equipment', function ($join): void {
                        $join->on('equipment.id', '=', 'equipment_units.equipment_id')
                            ->whereNull('equipment.deleted_at')
                            ->where('equipment.is_active', true);
                    })
                    ->whereIn('unit_events.type', [
                        UnitEventType::Handover->value,
                        UnitEventType::MaintenanceOut->value,
                    ])
                    ->where('unit_events.created_at', '>=', $outflowWindowStart)
                    ->selectRaw('equipment_units.equipment_id as equipment_id')
                    ->selectRaw('DATE(unit_events.created_at) as event_date')
                    ->selectRaw('COUNT(*) as outflow_count')
                    ->groupBy('equipment_units.equipment_id', DB::raw('DATE(unit_events.created_at)'))
                    ->get();

                foreach ($dailyOutflowRows as $row) {
                    $equipmentId = (int) $row->equipment_id;
                    $dailyOutflowsByEquipment[$equipmentId][] = (int) $row->outflow_count;
                }
            }

            $totalEquipment = 0;
            $activeEquipment = 0;
            $hiddenEquipment = 0;
            $outOfStockCount = 0;
            $lowStockCount = 0;
            $withoutPhotosCount = 0;
            /** @var list<array{id: int, name: string}> $equipmentRows */
            $equipmentRows = [];
            /** @var list<array{
             *     id: int,
             *     category_id: int,
             *     name: string,
             *     slug: string,
             *     units_count: int,
             *     operational_units_count: int,
             *     available_units_count: int,
             *     maintenance_units_count: int,
             *     stock_status: 'out_of_stock'|'low_stock',
             *     threshold: int,
             *     threshold_source: 'demand'|'fleet_buffer',
             *     outflow_30d: int,
             *     availability_ratio: float
             * }> $watchlist */
            $watchlist = [];

            foreach ($equipmentItems as $item) {
                /** @var object{id: int|string, category_id: int|string, name: string, slug: string, is_active: int|bool, units_count: int|string|null, operational_units_count: int|string|null, available_units_count: int|string|null, maintenance_units_count: int|string|null, photos_count: int|string|null} $item */
                $itemId = (int) $item->id;
                $totalEquipment++;
                $equipmentRows[] = [
                    'id' => $itemId,
                    'name' => $item->name,
                ];

                if (! (bool) $item->is_active) {
                    $hiddenEquipment++;

                    continue;
                }

                $activeEquipment++;

                $unitsCount = (int) ($item->units_count ?? 0);
                $operationalUnitsCount = (int) ($item->operational_units_count ?? 0);
                $availableUnitsCount = (int) ($item->available_units_count ?? 0);
                $maintenanceUnitsCount = (int) ($item->maintenance_units_count ?? 0);
                $photosCount = (int) ($item->photos_count ?? 0);

                if ($photosCount === 0) {
                    $withoutPhotosCount++;
                }

                $evaluation = $this->stockThresholdService->evaluate(
                    operationalUnits: $operationalUnitsCount,
                    availableUnits: $availableUnitsCount,
                    dailyOutflows: $dailyOutflowsByEquipment[$itemId] ?? [],
                );

                if ($evaluation['stock_status'] === 'out_of_stock') {
                    $outOfStockCount++;
                } elseif ($evaluation['stock_status'] === 'low_stock') {
                    $lowStockCount++;
                } else {
                    continue;
                }

                $watchlist[] = [
                    'id' => $itemId,
                    'category_id' => (int) $item->category_id,
                    'name' => $item->name,
                    'slug' => $item->slug,
                    'units_count' => $unitsCount,
                    'operational_units_count' => $operationalUnitsCount,
                    'available_units_count' => $availableUnitsCount,
                    'maintenance_units_count' => $maintenanceUnitsCount,
                    'stock_status' => $evaluation['stock_status'],
                    'threshold' => $evaluation['threshold'],
                    'threshold_source' => $evaluation['threshold_source'],
                    'outflow_30d' => $evaluation['outflow_30d'],
                    'availability_ratio' => $evaluation['availability_ratio'],
                ];
            }

            usort($watchlist, static function (array $left, array $right): int {
                $leftPriority = $left['stock_status'] === 'out_of_stock' ? 0 : 1;
                $rightPriority = $right['stock_status'] === 'out_of_stock' ? 0 : 1;

                if ($leftPriority !== $rightPriority) {
                    return $leftPriority <=> $rightPriority;
                }

                $ratioCompare = $left['availability_ratio'] <=> $right['availability_ratio'];

                if ($ratioCompare !== 0) {
                    return $ratioCompare;
                }

                $leftDeficit = $left['threshold'] - $left['available_units_count'];
                $rightDeficit = $right['threshold'] - $right['available_units_count'];

                if ($leftDeficit !== $rightDeficit) {
                    return $rightDeficit <=> $leftDeficit;
                }

                return strcmp($left['name'], $right['name']);
            });

            $topWatchlist = array_slice($watchlist, 0, 5);
            $hydratedWatchlist = [];

            if ($topWatchlist !== []) {
                $watchlistEquipmentIds = array_column($topWatchlist, 'id');
                $watchlistCategoryIds = array_values(array_unique(array_column($topWatchlist, 'category_id')));

                /** @var array<int, array{id: int, name: string, icon: string|null}> $categoriesById */
                $categoriesById = [];
                $categoryRows = Category::query()
                    ->select(['id', 'name', 'icon'])
                    ->whereIn('id', $watchlistCategoryIds)
                    ->toBase()
                    ->get();

                foreach ($categoryRows as $categoryRow) {
                    /** @var object{id: int|string, name: string, icon: string|null} $categoryRow */
                    $categoryId = (int) $categoryRow->id;
                    $categoriesById[$categoryId] = [
                        'id' => $categoryId,
                        'name' => $categoryRow->name,
                        'icon' => $categoryRow->icon,
                    ];
                }

                /** @var array<int, string> $primaryPhotosByEquipment */
                $primaryPhotosByEquipment = [];
                $photoRows = EquipmentPhoto::query()
                    ->select(['equipment_id', 'path'])
                    ->whereIn('equipment_id', $watchlistEquipmentIds)
                    ->orderByDesc('is_primary')
                    ->orderBy('sort_order')
                    ->orderBy('id')
                    ->toBase()
                    ->get();

                foreach ($photoRows as $photoRow) {
                    /** @var object{equipment_id: int|string, path: string} $photoRow */
                    $photoEquipmentId = (int) $photoRow->equipment_id;

                    if (! isset($primaryPhotosByEquipment[$photoEquipmentId])) {
                        $primaryPhotosByEquipment[$photoEquipmentId] = $photoRow->path;
                    }
                }

                foreach ($topWatchlist as $entry) {
                    $hydratedWatchlist[] = [
                        'id' => $entry['id'],
                        'name' => $entry['name'],
                        'slug' => $entry['slug'],
                        'category' => $categoriesById[$entry['category_id']] ?? [
                            'id' => $entry['category_id'],
                            'name' => '',
                            'icon' => null,
                        ],
                        'primary_photo_url' => EquipmentPhoto::publicUrl(
                            $primaryPhotosByEquipment[$entry['id']] ?? null,
                        ),
                        'units_count' => $entry['units_count'],
                        'operational_units_count' => $entry['operational_units_count'],
                        'available_units_count' => $entry['available_units_count'],
                        'maintenance_units_count' => $entry['maintenance_units_count'],
                        'stock_status' => $entry['stock_status'],
                        'threshold' => $entry['threshold'],
                        'threshold_source' => $entry['threshold_source'],
                        'outflow_30d' => $entry['outflow_30d'],
                        'availability_ratio' => $entry['availability_ratio'],
                    ];
                }
            }

            return $catalogMetrics = [
                'summary' => [
                    'total_equipment' => $totalEquipment,
                    'active_equipment' => $activeEquipment,
                    'hidden_equipment' => $hiddenEquipment,
                    'out_of_stock_equipment' => $outOfStockCount,
                    'low_stock_equipment' => $lowStockCount,
                    'equipment_without_photos' => $withoutPhotosCount,
                ],
                'watchlist' => $hydratedWatchlist,
                'equipment_rows' => $equipmentRows,
            ];
        };

        return Inertia::render('staff/dashboard/warehouse', [
            'unitSummary' => function (): array {
                /** @var object{total: int|string|null, operational: int|string|null, available: int|string|null, rented: int|string|null, maintenance: int|string|null, inactive: int|string|null, good_condition: int|string|null, minor_damage: int|string|null, major_damage: int|string|null, operational_minor_damage: int|string|null, operational_major_damage: int|string|null, needs_attention: int|string|null}|null $counts */
                $counts = EquipmentUnit::query()
                    ->join('equipment', function ($join): void {
                        $join->on('equipment.id', '=', 'equipment_units.equipment_id')
                            ->whereNull('equipment.deleted_at');
                    })
                    ->whereNull('equipment_units.deleted_at')
                    ->toBase()
                    ->selectRaw('COUNT(*) as total')
                    ->selectRaw('SUM(CASE WHEN equipment_units.status != ? THEN 1 ELSE 0 END) as operational', [EquipmentUnitStatus::Inactive->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.status = ? THEN 1 ELSE 0 END) as available', [EquipmentUnitStatus::Available->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.status = ? THEN 1 ELSE 0 END) as rented', [EquipmentUnitStatus::Rented->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.status = ? THEN 1 ELSE 0 END) as maintenance', [EquipmentUnitStatus::Maintenance->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.status = ? THEN 1 ELSE 0 END) as inactive', [EquipmentUnitStatus::Inactive->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.unit_condition = ? THEN 1 ELSE 0 END) as good_condition', [EquipmentUnitCondition::Good->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.unit_condition = ? THEN 1 ELSE 0 END) as minor_damage', [EquipmentUnitCondition::MinorDamage->value])
                    ->selectRaw('SUM(CASE WHEN equipment_units.unit_condition = ? THEN 1 ELSE 0 END) as major_damage', [EquipmentUnitCondition::MajorDamage->value])
                    ->selectRaw(
                        'SUM(CASE WHEN equipment_units.status != ? AND equipment_units.unit_condition = ? THEN 1 ELSE 0 END) as operational_minor_damage',
                        [
                            EquipmentUnitStatus::Inactive->value,
                            EquipmentUnitCondition::MinorDamage->value,
                        ],
                    )
                    ->selectRaw(
                        'SUM(CASE WHEN equipment_units.status != ? AND equipment_units.unit_condition = ? THEN 1 ELSE 0 END) as operational_major_damage',
                        [
                            EquipmentUnitStatus::Inactive->value,
                            EquipmentUnitCondition::MajorDamage->value,
                        ],
                    )
                    ->selectRaw(
                        'SUM(CASE WHEN equipment_units.status != ? AND (equipment_units.status = ? OR equipment_units.unit_condition IN (?, ?)) THEN 1 ELSE 0 END) as needs_attention',
                        [
                            EquipmentUnitStatus::Inactive->value,
                            EquipmentUnitStatus::Maintenance->value,
                            EquipmentUnitCondition::MinorDamage->value,
                            EquipmentUnitCondition::MajorDamage->value,
                        ],
                    )
                    ->first();

                return [
                    'total' => (int) ($counts->total ?? 0),
                    'operational' => (int) ($counts->operational ?? 0),
                    'available' => (int) ($counts->available ?? 0),
                    'rented' => (int) ($counts->rented ?? 0),
                    'maintenance' => (int) ($counts->maintenance ?? 0),
                    'inactive' => (int) ($counts->inactive ?? 0),
                    'good_condition' => (int) ($counts->good_condition ?? 0),
                    'minor_damage' => (int) ($counts->minor_damage ?? 0),
                    'major_damage' => (int) ($counts->major_damage ?? 0),
                    'operational_minor_damage' => (int) ($counts->operational_minor_damage ?? 0),
                    'operational_major_damage' => (int) ($counts->operational_major_damage ?? 0),
                    'needs_attention' => (int) ($counts->needs_attention ?? 0),
                ];
            },
            'catalogSummary' => fn (): array => $resolveCatalogMetrics()['summary'],
            'attentionUnits' => fn (): array => EquipmentUnit::query()
                ->select([
                    'equipment_units.id',
                    'equipment_units.equipment_id',
                    'equipment_units.unit_code',
                    'equipment_units.status',
                    'equipment_units.unit_condition',
                    'equipment_units.notes',
                    'equipment_units.updated_at',
                ])
                ->whereHas('equipment')
                ->where('equipment_units.status', '!=', EquipmentUnitStatus::Inactive->value)
                ->where(function (Builder $query): void {
                    $query
                        ->where('equipment_units.status', EquipmentUnitStatus::Maintenance->value)
                        ->orWhereIn('equipment_units.unit_condition', [
                            EquipmentUnitCondition::MinorDamage->value,
                            EquipmentUnitCondition::MajorDamage->value,
                        ]);
                })
                ->with(['equipment:id,name,slug'])
                ->orderByRaw(
                    'CASE WHEN equipment_units.status = ? THEN 0 WHEN equipment_units.unit_condition = ? THEN 1 ELSE 2 END',
                    [
                        EquipmentUnitStatus::Maintenance->value,
                        EquipmentUnitCondition::MajorDamage->value,
                    ],
                )
                ->orderByDesc('equipment_units.updated_at')
                ->orderByDesc('equipment_units.id')
                ->limit(6)
                ->get()
                ->map(fn (EquipmentUnit $unit): array => [
                    'id' => $unit->id,
                    'equipment_id' => $unit->equipment_id,
                    'equipment_name' => $unit->equipment->name,
                    'equipment_slug' => $unit->equipment->slug,
                    'unit_code' => $unit->unit_code,
                    'status' => $unit->status->value,
                    'status_label' => $unit->status->label(),
                    'unit_condition' => $unit->unit_condition->value,
                    'unit_condition_label' => $unit->unit_condition->label(),
                    'notes' => $unit->notes,
                    'updated_at' => $unit->updated_at?->toISOString(),
                ])
                ->all(),
            'lowStockEquipment' => fn (): array => $resolveCatalogMetrics()['watchlist'],
            'equipmentOptions' => function () use (&$catalogMetrics): array {
                return $this->unitCodeSuggestionService->equipmentOptions(
                    $catalogMetrics !== null ? $catalogMetrics['equipment_rows'] : null,
                );
            },
            'statusOptions' => fn (): array => EquipmentUnitStatus::options(),
            'conditionOptions' => fn (): array => EquipmentUnitCondition::options(),
            'canManagePurchasePrice' => fn (): bool => $request->user()?->can('managePurchasePrice', EquipmentUnit::class) ?? false,
            'recentLogs' => fn (): array => UnitEvent::query()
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
                ->orderByDesc('created_at')
                ->orderByDesc('id')
                ->limit(6)
                ->get()
                ->map(function (UnitEvent $event): array {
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
                })
                ->all(),
            'recentActivitySummary' => function (): array {
                $periodStart = now()->subDays(6)->startOfDay();

                /** @var object{total: int|string|null, in_count: int|string|null, out_count: int|string|null, status_count: int|string|null, audit_count: int|string|null}|null $counts */
                $counts = UnitEvent::query()
                    ->where('created_at', '>=', $periodStart)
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
        ]);
    }
}
