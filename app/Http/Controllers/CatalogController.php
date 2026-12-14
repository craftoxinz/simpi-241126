<?php

namespace App\Http\Controllers;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\Review;
use App\Services\EquipmentAvailabilityService;
use App\Support\CatalogEquipmentPresenter;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class CatalogController extends Controller
{
    public function __construct(
        private readonly EquipmentAvailabilityService $availabilityService,
    ) {}

    /**
     * Display the public equipment catalog with search, category, date-range availability, and sorting (FR-01.1–01.4, FR-02.1).
     */
    public function index(Request $request): Response
    {
        $search = trim((string) $request->string('search'));
        $categorySlug = trim((string) $request->string('category'));
        $availability = (string) $request->string('availability', 'all');

        if (! in_array($availability, ['all', 'available'], true)) {
            $availability = 'all';
        }

        $rawSort = trim((string) $request->string('sort'));
        $sort = in_array($rawSort, ['latest', 'name', 'name_desc', 'price_asc', 'price_desc'], true)
            ? $rawSort
            : null;

        $rawStartDate = trim((string) $request->string('start_date'));
        $rawEndDate = trim((string) $request->string('end_date'));
        [$startDate, $endDate, $rentalDurationDays, $dateError] = $this->resolveDateRange($rawStartDate, $rawEndDate);

        $query = CatalogEquipmentPresenter::applyCardQuery(
            Equipment::query()->where('is_active', true),
        );

        if ($search !== '') {
            $like = '%'.addcslashes($search, '%_\\').'%';
            $query->where(function (Builder $searchQuery) use ($like): void {
                $searchQuery
                    ->where('name', 'like', $like)
                    ->orWhere('capacity', 'like', $like)
                    ->orWhere('description', 'like', $like)
                    ->orWhere('specifications', 'like', $like)
                    ->orWhereHas('category', static function (Builder $categoryQuery) use ($like): void {
                        $categoryQuery->where('name', 'like', $like);
                    });
            });
        }

        if ($categorySlug !== '' && $categorySlug !== 'all') {
            $query->whereHas('category', static function (Builder $categoryQuery) use ($categorySlug): void {
                $categoryQuery->where('slug', $categorySlug);
            });
        }

        $hasDateRange = $startDate instanceof CarbonImmutable && $endDate instanceof CarbonImmutable;
        $availableMap = [];

        if ($hasDateRange) {
            /** @var list<int> $candidateIds */
            $candidateIds = (clone $query)
                ->reorder()
                ->pluck('id')
                ->map(static fn (int|string $id): int => (int) $id)
                ->all();

            $availableMap = $this->availabilityService->availableStockMap(
                equipmentIds: $candidateIds,
                startDate: $startDate,
                endDate: $endDate,
            );

            $availableIds = array_keys(array_filter(
                $availableMap,
                static fn (int $count): bool => $count > 0,
            ));

            if ($availability === 'available') {
                if ($availableIds === []) {
                    $query->whereRaw('1 = 0');
                } else {
                    $query->whereIn('id', $availableIds);
                }
            } elseif ($availableIds !== [] && count($availableIds) < count($candidateIds)) {
                $placeholders = implode(', ', array_fill(0, count($availableIds), '?'));
                $query->orderByRaw("CASE WHEN equipment.id IN ({$placeholders}) THEN 0 ELSE 1 END", $availableIds);
            }
        } elseif ($availability === 'available') {
            $query->whereHas('units', static function (Builder $unitQuery): void {
                $unitQuery->whereNotIn('status', [
                    EquipmentUnitStatus::Maintenance->value,
                    EquipmentUnitStatus::Inactive->value,
                ]);
            });
        } else {
            $query
                ->withExists([
                    'units as has_operational_units' => static fn (Builder $unitQuery): Builder => $unitQuery->whereNotIn('status', [
                        EquipmentUnitStatus::Maintenance->value,
                        EquipmentUnitStatus::Inactive->value,
                    ]),
                ])
                ->orderByDesc('has_operational_units');
        }

        match ($sort) {
            'name' => $query->orderBy('name'),
            'name_desc' => $query->orderByDesc('name'),
            'price_asc' => $query->orderBy('price_per_day')->orderBy('name'),
            'price_desc' => $query->orderByDesc('price_per_day')->orderBy('name'),
            default => $query->orderByDesc('created_at')->orderByDesc('id'),
        };

        $paginated = $query->paginate(12)->withQueryString();

        $paginated->through(static function (Equipment $equipment) use ($availableMap, $hasDateRange): array {
            $availableUnits = $hasDateRange
                ? ($availableMap[$equipment->id] ?? 0)
                : null;

            return CatalogEquipmentPresenter::card($equipment, $availableUnits);
        });

        $categories = Category::query()
            ->select(['id', 'name', 'slug'])
            ->withCount([
                'equipment as active_equipment_count' => static fn (Builder $equipmentQuery): Builder => $equipmentQuery->where('is_active', true),
            ])
            ->whereHas('equipment', static fn (Builder $equipmentQuery): Builder => $equipmentQuery->where('is_active', true))
            ->orderBy('name')
            ->get()
            ->map(static fn (Category $category): array => [
                'id' => $category->id,
                'name' => $category->name,
                'slug' => $category->slug,
                'equipment_count' => (int) ($category->getAttribute('active_equipment_count') ?? 0),
            ])
            ->values()
            ->all();

        return Inertia::render('catalog/index', [
            'equipment' => $paginated,
            'categories' => $categories,
            'filters' => [
                'search' => $search,
                'category' => $categorySlug !== '' ? $categorySlug : 'all',
                'availability' => $availability,
                'sort' => $sort,
                'start_date' => $rawStartDate,
                'end_date' => $rawEndDate,
            ],
            'rentalDurationDays' => $rentalDurationDays,
            'dateError' => $dateError,
            'today' => now()->toDateString(),
        ]);
    }

    /**
     * Display the public equipment detail page with gallery, live date-range stock check, and related items (FR-01.5, FR-02.1, FR-02.10).
     */
    public function show(Request $request, Equipment $equipment): Response
    {
        abort_unless($equipment->is_active, 404);

        $equipment->load([
            'category:id,name,slug',
            'photos',
        ]);

        $equipment->loadCount([
            'units as operational_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery->whereNotIn('status', [
                EquipmentUnitStatus::Maintenance->value,
                EquipmentUnitStatus::Inactive->value,
            ]),
            'units as good_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery
                ->whereNotIn('status', [
                    EquipmentUnitStatus::Maintenance->value,
                    EquipmentUnitStatus::Inactive->value,
                ])
                ->where('unit_condition', EquipmentUnitCondition::Good->value),
            'units as minor_damage_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery
                ->whereNotIn('status', [
                    EquipmentUnitStatus::Maintenance->value,
                    EquipmentUnitStatus::Inactive->value,
                ])
                ->where('unit_condition', EquipmentUnitCondition::MinorDamage->value),
            'visibleReviews as reviews_count',
        ]);
        $equipment->loadAvg('visibleReviews as reviews_avg_rating', 'rating');

        $rawStartDate = trim((string) $request->string('start_date'));
        $rawEndDate = trim((string) $request->string('end_date'));
        [$startDate, $endDate, $rentalDurationDays, $dateError] = $this->resolveDateRange($rawStartDate, $rawEndDate);

        $operationalUnits = (int) ($equipment->getAttribute('operational_units_count') ?? 0);

        $availableUnits = ($startDate instanceof CarbonImmutable && $endDate instanceof CarbonImmutable)
            ? $this->availabilityService->availableStockForEquipment($equipment->id, $startDate, $endDate)
            : $operationalUnits;

        $relatedModels = CatalogEquipmentPresenter::applyCardQuery(
            Equipment::query()
                ->where('is_active', true)
                ->where('id', '!=', $equipment->id),
        )
            ->orderByRaw('CASE WHEN category_id = ? THEN 0 ELSE 1 END', [$equipment->category_id])
            ->orderByDesc('operational_units_count')
            ->orderBy('name')
            ->limit(4)
            ->get();

        /** @var list<int> $relatedIds */
        $relatedIds = $relatedModels
            ->pluck('id')
            ->map(static fn (int|string $id): int => (int) $id)
            ->all();

        $relatedAvailableMap = ($startDate instanceof CarbonImmutable && $endDate instanceof CarbonImmutable)
            ? $this->availabilityService->availableStockMap($relatedIds, $startDate, $endDate)
            : [];

        $relatedEquipment = $relatedModels
            ->map(static function (Equipment $item) use ($relatedAvailableMap, $startDate, $endDate): array {
                $itemAvailable = ($startDate instanceof CarbonImmutable && $endDate instanceof CarbonImmutable)
                    ? ($relatedAvailableMap[$item->id] ?? 0)
                    : null;

                return CatalogEquipmentPresenter::card($item, $itemAvailable);
            })
            ->values()
            ->all();

        $totalReviews = (int) ($equipment->getAttribute('reviews_count') ?? 0);
        $rawAvgRating = $equipment->getAttribute('reviews_avg_rating');
        $averageRating = $totalReviews > 0 && $rawAvgRating !== null
            ? round((float) $rawAvgRating, 1)
            : null;

        $ratingCounts = Review::query()
            ->visible()
            ->where('equipment_id', $equipment->id)
            ->toBase()
            ->select('rating')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('rating')
            ->pluck('total', 'rating')
            ->map(static fn (mixed $count): int => (int) $count)
            ->all();

        $distribution = [];
        for ($star = 5; $star >= 1; $star--) {
            $distribution[] = [
                'star' => $star,
                'count' => $ratingCounts[$star] ?? 0,
            ];
        }

        $reviews = Review::query()
            ->visible()
            ->where('equipment_id', $equipment->id)
            ->with('user:id,name')
            ->latest('created_at')
            ->latest('id')
            ->limit(12)
            ->get()
            ->map(static fn (Review $review): array => [
                'id' => $review->id,
                'customer_name' => $review->user->name,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        return Inertia::render('catalog/show', [
            'equipment' => CatalogEquipmentPresenter::detail($equipment, $availableUnits),
            'reviewSummary' => [
                'average_rating' => $averageRating,
                'total_reviews' => $totalReviews,
                'distribution' => $distribution,
            ],
            'reviews' => $reviews,
            'relatedEquipment' => $relatedEquipment,
            'filters' => [
                'start_date' => $rawStartDate,
                'end_date' => $rawEndDate,
            ],
            'rentalDurationDays' => $rentalDurationDays,
            'dateError' => $dateError,
            'today' => now()->toDateString(),
        ]);
    }

    /**
     * Parse and validate optional hotel-style rental date query parameters (end_date > start_date, start_date >= today).
     *
     * @return array{0: CarbonImmutable|null, 1: CarbonImmutable|null, 2: int|null, 3: string|null}
     */
    private function resolveDateRange(string $rawStartDate, string $rawEndDate): array
    {
        if ($rawStartDate === '' && $rawEndDate === '') {
            return [null, null, null, null];
        }

        if ($rawStartDate === '' || $rawEndDate === '') {
            return [null, null, null, 'Lengkapi tanggal mulai dan tanggal selesai untuk mengecek stok sesuai jadwal.'];
        }

        $start = $this->parseIsoDate($rawStartDate);
        $end = $this->parseIsoDate($rawEndDate);

        if (! $start instanceof CarbonImmutable || ! $end instanceof CarbonImmutable) {
            return [null, null, null, 'Format tanggal tidak valid. Gunakan format YYYY-MM-DD.'];
        }

        $today = CarbonImmutable::today();

        if ($start->isBefore($today)) {
            return [null, null, null, 'Tanggal mulai sewa minimal hari ini.'];
        }

        if ($end->lessThanOrEqualTo($start)) {
            return [null, null, null, 'Tanggal selesai harus setelah tanggal mulai (minimal 1 hari sewa).'];
        }

        return [
            $start,
            $end,
            $this->availabilityService->durationDays($start, $end),
            null,
        ];
    }

    private function parseIsoDate(string $value): ?CarbonImmutable
    {
        if (preg_match('/^\d{4}-\d{2}-\d{2}$/', $value) !== 1) {
            return null;
        }

        $parsed = CarbonImmutable::createFromFormat('!Y-m-d', $value);

        if (! $parsed instanceof CarbonImmutable || $parsed->toDateString() !== $value) {
            return null;
        }

        return $parsed->startOfDay();
    }
}
