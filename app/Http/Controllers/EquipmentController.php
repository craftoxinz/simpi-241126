<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use App\Http\Requests\Equipment\StoreEquipmentRequest;
use App\Http\Requests\Equipment\UpdateEquipmentRequest;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class EquipmentController extends Controller
{
    /**
     * Display the paginated, searchable, and filterable list of equipment inventory.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Equipment::class);

        $search = $request->string('search')->trim()->value();
        $categoryId = $request->integer('category_id');
        $status = $request->string('status')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if (! in_array($status, ['active', 'inactive'], true)) {
            $status = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        $equipment = Equipment::query()
            ->select([
                'id',
                'category_id',
                'name',
                'slug',
                'description',
                'specifications',
                'capacity',
                'price_per_day',
                'is_active',
                'created_at',
                'updated_at',
            ])
            ->with([
                'category:id,name,icon',
                'primaryPhoto:id,equipment_id,path,sort_order,is_primary',
            ])
            ->withCount([
                'units',
                'units as active_units_count' => fn (Builder $query): Builder => $query->where('is_active', true),
                'units as available_units_count' => fn (Builder $query): Builder => $query
                    ->where('is_active', true)
                    ->where('status', EquipmentUnitStatus::Available),
                'units as rented_units_count' => fn (Builder $query): Builder => $query
                    ->where('is_active', true)
                    ->where('status', EquipmentUnitStatus::Rented),
                'photos',
            ])
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $nested) use ($search): void {
                    $nested
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('slug', 'like', "%{$search}%")
                        ->orWhere('description', 'like', "%{$search}%")
                        ->orWhere('specifications', 'like', "%{$search}%")
                        ->orWhere('capacity', 'like', "%{$search}%");
                });
            })
            ->when($categoryId > 0, fn (Builder $query): Builder => $query->where('category_id', $categoryId))
            ->when($status !== '', fn (Builder $query): Builder => $query->where('is_active', $status === 'active'))
            ->orderBy('name')
            ->orderBy('id')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (Equipment $item): array => [
                'id' => $item->id,
                'category_id' => $item->category_id,
                'category' => [
                    'id' => $item->category->id,
                    'name' => $item->category->name,
                    'icon' => $item->category->icon,
                ],
                'name' => $item->name,
                'slug' => $item->slug,
                'description' => $item->description,
                'specifications' => $item->specifications,
                'capacity' => $item->capacity,
                'price_per_day' => (float) $item->price_per_day,
                'is_active' => $item->is_active,
                'primary_photo_url' => $item->primaryPhoto?->url(),
                'units_count' => (int) ($item->units_count ?? 0),
                'active_units_count' => (int) ($item->active_units_count ?? 0),
                'available_units_count' => (int) ($item->available_units_count ?? 0),
                'rented_units_count' => (int) ($item->rented_units_count ?? 0),
                'photos_count' => (int) ($item->photos_count ?? 0),
                'created_at' => $item->created_at?->toISOString(),
                'updated_at' => $item->updated_at?->toISOString(),
            ]);

        /** @var object{total: int|string, active: int|string|null, categories_used: int|string|null}|null $equipmentStats */
        $equipmentStats = Equipment::query()
            ->toBase()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active')
            ->selectRaw('COUNT(DISTINCT category_id) as categories_used')
            ->first();

        $withAvailableStock = Equipment::query()
            ->whereHas('units', fn (Builder $query): Builder => $query
                ->where('is_active', true)
                ->where('status', EquipmentUnitStatus::Available))
            ->count();

        $withoutUnits = Equipment::query()
            ->doesntHave('units')
            ->count();

        $withPhotos = Equipment::query()
            ->has('photos')
            ->count();

        $categories = Category::query()
            ->select(['id', 'name', 'icon'])
            ->orderBy('name')
            ->get()
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'icon' => $category->icon,
            ])
            ->all();

        return Inertia::render('equipment/index', [
            'equipment' => $equipment,
            'categories' => $categories,
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId > 0 ? (string) $categoryId : '',
                'status' => $status,
            ],
            'stats' => [
                'total_equipment' => (int) ($equipmentStats->total ?? 0),
                'active_equipment' => (int) ($equipmentStats->active ?? 0),
                'categories_used' => (int) ($equipmentStats->categories_used ?? 0),
                'with_available_stock' => $withAvailableStock,
                'without_units' => $withoutUnits,
                'with_photos' => $withPhotos,
            ],
        ]);
    }

    /**
     * Store a newly created equipment item.
     */
    public function store(StoreEquipmentRequest $request): RedirectResponse
    {
        Equipment::create($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Alat berhasil ditambahkan ke inventaris.',
        ]);

        return to_route('equipment.index');
    }

    /**
     * Display the detail management view for a specific equipment item, its units, photos, and history.
     */
    public function show(Request $request, Equipment $equipment): Response
    {
        Gate::authorize('view', $equipment);

        $unitSearch = $request->string('unit_search')->trim()->value();
        $unitStatus = $request->string('unit_status')->trim()->value();
        $unitCondition = $request->string('unit_condition')->trim()->value();
        $unitActive = $request->string('unit_active')->trim()->value();

        $eventUnitId = $request->integer('event_unit_id');
        $eventDirection = $request->string('event_direction')->trim()->value();
        $eventType = $request->string('event_type')->trim()->value();

        if (! in_array($unitStatus, array_column(EquipmentUnitStatus::cases(), 'value'), true)) {
            $unitStatus = '';
        }

        $damagedConditions = [
            EquipmentUnitCondition::MinorDamage->value,
            EquipmentUnitCondition::MajorDamage->value,
        ];

        $allowedUnitConditions = [
            'damaged',
            ...array_column(EquipmentUnitCondition::cases(), 'value'),
        ];

        if (! in_array($unitCondition, $allowedUnitConditions, true)) {
            $unitCondition = '';
        }

        if (! in_array($unitActive, ['active', 'inactive'], true)) {
            $unitActive = '';
        }

        if (! in_array($eventDirection, array_column(UnitEventDirection::cases(), 'value'), true)) {
            $eventDirection = '';
        }

        if (! in_array($eventType, array_column(UnitEventType::cases(), 'value'), true)) {
            $eventType = '';
        }

        $equipment->load([
            'category:id,name,icon',
            'photos:id,equipment_id,path,sort_order,is_primary,created_at',
        ]);

        $canManagePurchasePrice = $request->user()?->can('managePurchasePrice', EquipmentUnit::class) ?? false;

        $units = $equipment->units()
            ->select([
                'id',
                'equipment_id',
                'unit_code',
                'status',
                'unit_condition',
                'purchase_price',
                'is_active',
                'notes',
                'created_at',
                'updated_at',
            ])
            ->when($unitSearch !== '', function (Builder $query) use ($unitSearch): void {
                $query->where(function (Builder $nested) use ($unitSearch): void {
                    $nested
                        ->where('unit_code', 'like', "%{$unitSearch}%")
                        ->orWhere('notes', 'like', "%{$unitSearch}%");
                });
            })
            ->when($unitStatus !== '', fn (Builder $query): Builder => $query->where('status', $unitStatus))
            ->when($unitCondition !== '', function (Builder $query) use ($unitCondition, $damagedConditions): void {
                if ($unitCondition === 'damaged') {
                    $query->whereIn('unit_condition', $damagedConditions);

                    return;
                }

                $query->where('unit_condition', $unitCondition);
            })
            ->when($unitActive !== '', fn (Builder $query): Builder => $query->where('is_active', $unitActive === 'active'))
            ->orderBy('unit_code')
            ->orderBy('id')
            ->get()
            ->map(fn (EquipmentUnit $unit): array => [
                'id' => $unit->id,
                'unit_code' => $unit->unit_code,
                'status' => $unit->status->value,
                'status_label' => $unit->status->label(),
                'unit_condition' => $unit->unit_condition->value,
                'unit_condition_label' => $unit->unit_condition->label(),
                'purchase_price' => $canManagePurchasePrice && $unit->purchase_price !== null
                    ? (float) $unit->purchase_price
                    : null,
                'is_active' => $unit->is_active,
                'notes' => $unit->notes,
                'created_at' => $unit->created_at?->toISOString(),
                'updated_at' => $unit->updated_at?->toISOString(),
            ])
            ->all();

        /** @var object{total: int|string, active: int|string|null, available: int|string|null, rented: int|string|null, maintenance: int|string|null, damaged: int|string|null}|null $unitStats */
        $unitStats = $equipment->units()
            ->toBase()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw('SUM(CASE WHEN is_active = 1 THEN 1 ELSE 0 END) as active')
            ->selectRaw('SUM(CASE WHEN is_active = 1 AND status = ? THEN 1 ELSE 0 END) as available', [EquipmentUnitStatus::Available->value])
            ->selectRaw('SUM(CASE WHEN is_active = 1 AND status = ? THEN 1 ELSE 0 END) as rented', [EquipmentUnitStatus::Rented->value])
            ->selectRaw('SUM(CASE WHEN is_active = 1 AND status = ? THEN 1 ELSE 0 END) as maintenance', [EquipmentUnitStatus::Maintenance->value])
            ->selectRaw('SUM(CASE WHEN unit_condition IN (?, ?) THEN 1 ELSE 0 END) as damaged', $damagedConditions)
            ->first();

        $eventUnitOptions = $equipment->units()
            ->withTrashed()
            ->select(['id', 'unit_code', 'deleted_at'])
            ->orderBy('unit_code')
            ->orderBy('id')
            ->get()
            ->map(fn (EquipmentUnit $unit): array => [
                'value' => (string) $unit->id,
                'label' => $unit->deleted_at !== null
                    ? "{$unit->unit_code} (Diarsipkan)"
                    : $unit->unit_code,
            ])
            ->all();

        $totalEventsCount = $equipment->unitEvents()->count();

        $unitEvents = $equipment->unitEvents()
            ->select([
                'unit_events.id',
                'unit_events.equipment_unit_id',
                'unit_events.type',
                'unit_events.direction',
                'unit_events.unit_condition',
                'unit_events.notes',
                'unit_events.staff_id',
                'unit_events.created_at',
            ])
            ->with([
                'equipmentUnit:id,equipment_id,unit_code,deleted_at',
                'staff:id,name',
            ])
            ->when($eventUnitId > 0, fn (Builder $query): Builder => $query->where('unit_events.equipment_unit_id', $eventUnitId))
            ->when($eventDirection !== '', fn (Builder $query): Builder => $query->where('unit_events.direction', $eventDirection))
            ->when($eventType !== '', fn (Builder $query): Builder => $query->where('unit_events.type', $eventType))
            ->orderByDesc('unit_events.created_at')
            ->orderByDesc('unit_events.id')
            ->paginate(10, ['*'], 'event_page')
            ->withQueryString()
            ->through(fn (UnitEvent $event): array => [
                'id' => $event->id,
                'equipment_unit_id' => $event->equipment_unit_id,
                'unit_code' => $event->equipmentUnit->unit_code,
                'unit_archived' => $event->equipmentUnit->deleted_at !== null,
                'type' => $event->type->value,
                'type_label' => $event->type->label(),
                'direction' => $event->direction->value,
                'direction_label' => $event->direction->label(),
                'unit_condition' => $event->unit_condition?->value,
                'unit_condition_label' => $event->unit_condition?->label(),
                'notes' => $event->notes,
                'staff_name' => $event->staff->name,
                'created_at' => $event->created_at->toISOString(),
            ]);

        $photos = $equipment->photos
            ->map(fn ($photo): array => [
                'id' => $photo->id,
                'path' => $photo->path,
                'url' => $photo->url(),
                'sort_order' => $photo->sort_order,
                'is_primary' => $photo->is_primary,
                'created_at' => $photo->created_at?->toISOString(),
            ])
            ->all();

        $categories = Category::query()
            ->select(['id', 'name', 'icon'])
            ->orderBy('name')
            ->get()
            ->map(fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'icon' => $category->icon,
            ])
            ->all();

        $primaryPhoto = collect($photos)->firstWhere('is_primary', true) ?? ($photos[0] ?? null);

        return Inertia::render('equipment/show', [
            'equipment' => [
                'id' => $equipment->id,
                'category_id' => $equipment->category_id,
                'category' => [
                    'id' => $equipment->category->id,
                    'name' => $equipment->category->name,
                    'icon' => $equipment->category->icon,
                ],
                'name' => $equipment->name,
                'slug' => $equipment->slug,
                'description' => $equipment->description,
                'specifications' => $equipment->specifications,
                'capacity' => $equipment->capacity,
                'price_per_day' => (float) $equipment->price_per_day,
                'is_active' => $equipment->is_active,
                'primary_photo_url' => $primaryPhoto['url'] ?? null,
                'created_at' => $equipment->created_at?->toISOString(),
                'updated_at' => $equipment->updated_at?->toISOString(),
            ],
            'units' => $units,
            'photos' => $photos,
            'categories' => $categories,
            'unitEvents' => $unitEvents,
            'eventUnitOptions' => $eventUnitOptions,
            'eventFilters' => [
                'event_unit_id' => $eventUnitId > 0 ? (string) $eventUnitId : '',
                'event_direction' => $eventDirection,
                'event_type' => $eventType,
            ],
            'unitFilters' => [
                'unit_search' => $unitSearch,
                'unit_status' => $unitStatus,
                'unit_condition' => $unitCondition,
                'unit_active' => $unitActive,
            ],
            'unitStats' => [
                'total' => (int) ($unitStats->total ?? 0),
                'active' => (int) ($unitStats->active ?? 0),
                'available' => (int) ($unitStats->available ?? 0),
                'rented' => (int) ($unitStats->rented ?? 0),
                'maintenance' => (int) ($unitStats->maintenance ?? 0),
                'damaged' => (int) ($unitStats->damaged ?? 0),
                'photos_count' => count($photos),
                'events_count' => $totalEventsCount,
            ],
            'statusOptions' => EquipmentUnitStatus::options(),
            'conditionOptions' => EquipmentUnitCondition::options(),
            'eventDirectionOptions' => UnitEventDirection::options(),
            'eventTypeOptions' => UnitEventType::options(),
            'canManagePurchasePrice' => $canManagePurchasePrice,
        ]);
    }

    /**
     * Update the specified equipment item.
     */
    public function update(UpdateEquipmentRequest $request, Equipment $equipment): RedirectResponse
    {
        $equipment->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data alat berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Soft-delete the specified equipment item.
     */
    public function destroy(Equipment $equipment): RedirectResponse
    {
        Gate::authorize('delete', $equipment);

        $equipment->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Alat berhasil dihapus dari inventaris.',
        ]);

        return to_route('equipment.index');
    }
}
