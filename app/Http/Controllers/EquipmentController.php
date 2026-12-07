<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Http\Requests\Equipment\StoreEquipmentRequest;
use App\Http\Requests\Equipment\UpdateEquipmentRequest;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Services\UnitCodeSuggestionService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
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
        $photo = $request->string('photo')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if (! in_array($status, ['active', 'inactive'], true)) {
            $status = '';
        }

        if (! in_array($photo, ['with_photo', 'without_photo'], true)) {
            $photo = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        return Inertia::render('equipment/index', [
            'equipment' => function () use ($search, $categoryId, $status, $photo, $perPage) {
                $unitCountsSubquery = EquipmentUnit::query()
                    ->toBase()
                    ->whereNull('deleted_at')
                    ->select('equipment_id')
                    ->selectRaw('COUNT(*) as units_count')
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as available_units_count', [EquipmentUnitStatus::Available->value])
                    ->selectRaw('SUM(CASE WHEN status IN (?, ?) THEN 1 ELSE 0 END) as blocking_units_count', [
                        EquipmentUnitStatus::Rented->value,
                        EquipmentUnitStatus::Maintenance->value,
                    ])
                    ->groupBy('equipment_id');

                return Equipment::query()
                    ->select([
                        'equipment.id',
                        'equipment.category_id',
                        'equipment.name',
                        'equipment.slug',
                        'equipment.description',
                        'equipment.specifications',
                        'equipment.capacity',
                        'equipment.price_per_day',
                        'equipment.is_active',
                    ])
                    ->selectRaw('COALESCE(unit_counts.units_count, 0) as units_count')
                    ->selectRaw('COALESCE(unit_counts.available_units_count, 0) as available_units_count')
                    ->selectRaw('COALESCE(unit_counts.blocking_units_count, 0) as blocking_units_count')
                    ->addSelect([
                        'primary_photo_path' => EquipmentPhoto::query()
                            ->select('path')
                            ->whereColumn('equipment_id', 'equipment.id')
                            ->orderByDesc('is_primary')
                            ->orderBy('sort_order')
                            ->orderBy('id')
                            ->limit(1),
                    ])
                    ->leftJoinSub($unitCountsSubquery, 'unit_counts', 'unit_counts.equipment_id', '=', 'equipment.id')
                    ->with([
                        'category:id,name,icon',
                    ])
                    ->when($search !== '', function (Builder $query) use ($search): void {
                        $query->where(function (Builder $nested) use ($search): void {
                            $nested
                                ->where('equipment.name', 'like', "%{$search}%")
                                ->orWhere('equipment.slug', 'like', "%{$search}%")
                                ->orWhere('equipment.description', 'like', "%{$search}%")
                                ->orWhere('equipment.specifications', 'like', "%{$search}%")
                                ->orWhere('equipment.capacity', 'like', "%{$search}%");
                        });
                    })
                    ->when($categoryId > 0, fn (Builder $query): Builder => $query->where('equipment.category_id', $categoryId))
                    ->when($status !== '', fn (Builder $query): Builder => $query->where('equipment.is_active', $status === 'active'))
                    ->when($photo === 'with_photo', fn (Builder $query): Builder => $query->whereHas('photos'))
                    ->when($photo === 'without_photo', fn (Builder $query): Builder => $query->whereDoesntHave('photos'))
                    ->orderBy('equipment.name')
                    ->orderBy('equipment.id')
                    ->paginate($perPage)
                    ->withQueryString()
                    ->through(function (Equipment $item): array {
                        $primaryPhotoPath = $item->getAttribute('primary_photo_path');
                        /** @var int|string|null $unitsCount */
                        $unitsCount = $item->getAttribute('units_count');
                        /** @var int|string|null $availableUnitsCount */
                        $availableUnitsCount = $item->getAttribute('available_units_count');
                        /** @var int|string|null $blockingUnitsCount */
                        $blockingUnitsCount = $item->getAttribute('blocking_units_count');

                        return [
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
                            'primary_photo_url' => EquipmentPhoto::publicUrl(
                                is_string($primaryPhotoPath) ? $primaryPhotoPath : null,
                            ),
                            'units_count' => (int) ($unitsCount ?? 0),
                            'available_units_count' => (int) ($availableUnitsCount ?? 0),
                            'can_delete' => (int) ($blockingUnitsCount ?? 0) === 0,
                        ];
                    });
            },
            'categories' => fn (): array => $this->categoryOptions(),
            'filters' => [
                'search' => $search,
                'category_id' => $categoryId > 0 ? (string) $categoryId : '',
                'status' => $status,
                'photo' => $photo,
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
     * Display the detail management view for a specific equipment item, its units, and photos.
     */
    public function show(
        Request $request,
        Equipment $equipment,
        UnitCodeSuggestionService $unitCodeSuggestionService,
    ): Response {
        Gate::authorize('view', $equipment);

        $unitSearch = $request->string('unit_search')->trim()->value();
        $unitStatus = $request->string('unit_status')->trim()->value();
        $unitCondition = $request->string('unit_condition')->trim()->value();

        if (! in_array($unitStatus, array_column(EquipmentUnitStatus::cases(), 'value'), true)) {
            $unitStatus = '';
        }

        if (! in_array($unitCondition, array_column(EquipmentUnitCondition::cases(), 'value'), true)) {
            $unitCondition = '';
        }

        $canManagePurchasePrice = $request->user()?->can('managePurchasePrice', EquipmentUnit::class) ?? false;

        /** @var list<array{id: int, url: string, original_name: string|null, file_extension: string, file_size: int|null, sort_order: int, is_primary: bool}>|null $resolvedPhotos */
        $resolvedPhotos = null;
        $resolvePhotos = function () use ($equipment, &$resolvedPhotos): array {
            if ($resolvedPhotos !== null) {
                return $resolvedPhotos;
            }

            return $resolvedPhotos = $equipment->photos()
                ->select(['id', 'equipment_id', 'path', 'original_name', 'file_size', 'sort_order', 'is_primary'])
                ->get()
                ->map(fn (EquipmentPhoto $photo): array => [
                    'id' => $photo->id,
                    'url' => $photo->url(),
                    'original_name' => $photo->original_name,
                    'file_extension' => $photo->fileExtension(),
                    'file_size' => $photo->file_size,
                    'sort_order' => $photo->sort_order,
                    'is_primary' => $photo->is_primary,
                ])
                ->all();
        };

        return Inertia::render('equipment/show', [
            'equipment' => function () use ($equipment, $resolvePhotos): array {
                $equipment->loadMissing('category:id,name,icon');
                $photos = $resolvePhotos();
                $primaryPhoto = collect($photos)->firstWhere('is_primary', true) ?? ($photos[0] ?? null);

                return [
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
                ];
            },
            'units' => fn (): array => $equipment->units()
                ->select([
                    'id',
                    'equipment_id',
                    'unit_code',
                    'status',
                    'unit_condition',
                    'purchase_price',
                    'notes',
                ])
                ->when($unitSearch !== '', function (Builder $query) use ($unitSearch): void {
                    $query->where(function (Builder $nested) use ($unitSearch): void {
                        $nested
                            ->where('unit_code', 'like', "%{$unitSearch}%")
                            ->orWhere('notes', 'like', "%{$unitSearch}%");
                    });
                })
                ->when($unitStatus !== '', fn (Builder $query): Builder => $query->where('status', $unitStatus))
                ->when($unitCondition !== '', fn (Builder $query): Builder => $query->where('unit_condition', $unitCondition))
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
                    'notes' => $unit->notes,
                ])
                ->all(),
            'photos' => $resolvePhotos,
            'categories' => fn (): array => $this->categoryOptions(),
            'unitFilters' => [
                'unit_search' => $unitSearch,
                'unit_status' => $unitStatus,
                'unit_condition' => $unitCondition,
            ],
            'summary' => function () use ($equipment): array {
                /** @var object{total: int|string, available: int|string|null}|null $unitSummary */
                $unitSummary = $equipment->units()
                    ->toBase()
                    ->selectRaw('COUNT(*) as total')
                    ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as available', [EquipmentUnitStatus::Available->value])
                    ->first();

                return [
                    'total_units' => (int) ($unitSummary->total ?? 0),
                    'available_units' => (int) ($unitSummary->available ?? 0),
                ];
            },
            'unitCodeSuggestion' => fn (): array => $unitCodeSuggestionService->suggestForEquipment($equipment),
            'statusOptions' => fn (): array => EquipmentUnitStatus::options(),
            'conditionOptions' => fn (): array => EquipmentUnitCondition::options(),
            'canManagePurchasePrice' => $canManagePurchasePrice,
        ]);
    }

    /**
     * Update the specified equipment item.
     */
    public function update(UpdateEquipmentRequest $request, Equipment $equipment): RedirectResponse
    {
        $previousSlug = $equipment->slug;

        $equipment->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data alat berhasil diperbarui.',
        ]);

        if ($previousSlug !== $equipment->slug) {
            $previousUrl = url()->previous();
            $previousPath = parse_url($previousUrl, PHP_URL_PATH);
            $oldShowPath = route('equipment.show', ['equipment' => $previousSlug], false);

            if (is_string($previousPath) && rtrim($previousPath, '/') === rtrim($oldShowPath, '/')) {
                $query = parse_url($previousUrl, PHP_URL_QUERY);
                $targetUrl = route('equipment.show', $equipment);

                if (is_string($query) && $query !== '') {
                    $targetUrl .= '?'.$query;
                }

                return redirect()->to($targetUrl);
            }
        }

        return back();
    }

    /**
     * Soft-delete the specified equipment item.
     */
    public function destroy(Equipment $equipment): RedirectResponse
    {
        Gate::authorize('delete', $equipment);

        /** @var string|null $blockReason */
        $blockReason = DB::transaction(function () use ($equipment): ?string {
            /** @var Equipment $lockedEquipment */
            $lockedEquipment = Equipment::query()
                ->lockForUpdate()
                ->findOrFail($equipment->id);

            /** @var object{rented_count: int|string|null, maintenance_count: int|string|null}|null $blockingCounts */
            $blockingCounts = $lockedEquipment->units()
                ->toBase()
                ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as rented_count', [EquipmentUnitStatus::Rented->value])
                ->selectRaw('SUM(CASE WHEN status = ? THEN 1 ELSE 0 END) as maintenance_count', [EquipmentUnitStatus::Maintenance->value])
                ->first();

            $hasRentedUnits = ((int) ($blockingCounts->rented_count ?? 0)) > 0;
            $hasMaintenanceUnits = ((int) ($blockingCounts->maintenance_count ?? 0)) > 0;

            if ($hasRentedUnits && $hasMaintenanceUnits) {
                return 'Alat tidak dapat dihapus karena masih ada unit fisik yang sedang disewa atau dalam perawatan.';
            }

            if ($hasRentedUnits) {
                return 'Alat tidak dapat dihapus karena masih ada unit fisik yang sedang disewa.';
            }

            if ($hasMaintenanceUnits) {
                return 'Alat tidak dapat dihapus karena masih ada unit fisik yang sedang dalam perawatan.';
            }

            $lockedEquipment->delete();

            return null;
        });

        if ($blockReason !== null) {
            Inertia::flash('toast', [
                'type' => 'error',
                'message' => $blockReason,
            ]);

            return back();
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Alat berhasil dihapus dari inventaris.',
        ]);

        $previousUrl = url()->previous();
        $previousPath = parse_url($previousUrl, PHP_URL_PATH);
        $indexPath = route('equipment.index', absolute: false);

        if (is_string($previousPath) && rtrim($previousPath, '/') === rtrim($indexPath, '/')) {
            return back();
        }

        return to_route('equipment.index');
    }

    /**
     * Load lightweight category options for filters and equipment forms.
     *
     * @return list<array{id: int, name: string, icon: string|null}>
     */
    protected function categoryOptions(): array
    {
        return array_values(
            Category::query()
                ->select(['id', 'name', 'icon'])
                ->orderBy('name')
                ->orderBy('id')
                ->toBase()
                ->get()
                ->map(fn (\stdClass $category): array => [
                    'id' => (int) $category->id,
                    'name' => (string) $category->name,
                    'icon' => $category->icon !== null ? (string) $category->icon : null,
                ])
                ->all(),
        );
    }
}
