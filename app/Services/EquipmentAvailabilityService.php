<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitStatus;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use Carbon\CarbonImmutable;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder as QueryBuilder;
use Illuminate\Validation\ValidationException;
use InvalidArgumentException;

class EquipmentAvailabilityService
{
    /**
     * Calculate rental duration in days using hotel/rental semantics (end_date - start_date, minimum 1 day).
     */
    public function durationDays(CarbonInterface|string $startDate, CarbonInterface|string $endDate): int
    {
        [$start, $end] = $this->normalizeDateRange($startDate, $endDate);

        return (int) $start->diffInDays($end);
    }

    /**
     * Count operational (non-maintenance, non-inactive, non-deleted) physical units per equipment ID.
     *
     * @param  list<int>  $equipmentIds
     * @return array<int, int>
     */
    public function operationalStockMap(array $equipmentIds): array
    {
        $uniqueIds = $this->normalizeEquipmentIds($equipmentIds);

        if ($uniqueIds === []) {
            return [];
        }

        $stock = array_fill_keys($uniqueIds, 0);

        $rows = EquipmentUnit::query()
            ->toBase()
            ->whereIn('equipment_id', $uniqueIds)
            ->whereNull('deleted_at')
            ->whereNotIn('status', [
                EquipmentUnitStatus::Maintenance->value,
                EquipmentUnitStatus::Inactive->value,
            ])
            ->groupBy('equipment_id')
            ->select('equipment_id')
            ->selectRaw('COUNT(*) as operational_count')
            ->get();

        foreach ($rows as $row) {
            /** @var object{equipment_id: int|string, operational_count: int|string} $row */
            $stock[(int) $row->equipment_id] = (int) $row->operational_count;
        }

        return $stock;
    }

    /**
     * Sum equipment quantities currently locked by overlapping or overdue-active bookings (DATABASE.md §4.2).
     *
     * @param  list<int>  $equipmentIds
     * @return array<int, int>
     */
    public function lockedQuantityMap(
        array $equipmentIds,
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        ?int $excludeBookingId = null,
        ?CarbonInterface $today = null,
    ): array {
        $uniqueIds = $this->normalizeEquipmentIds($equipmentIds);

        if ($uniqueIds === []) {
            return [];
        }

        [$start, $end] = $this->normalizeDateRange($startDate, $endDate);
        $referenceToday = ($today ?? now())->toDateString();

        $locked = array_fill_keys($uniqueIds, 0);

        $rows = BookingItem::query()
            ->toBase()
            ->join('bookings', 'bookings.id', '=', 'booking_items.booking_id')
            ->whereIn('booking_items.equipment_id', $uniqueIds)
            ->whereIn('bookings.status', BookingStatus::lockingValues())
            ->when(
                $excludeBookingId !== null,
                fn (QueryBuilder $query): QueryBuilder => $query->where('bookings.id', '!=', $excludeBookingId),
            )
            ->where('bookings.start_date', '<', $end->addDay()->toDateString())
            ->where(function (QueryBuilder $query) use ($start, $referenceToday): void {
                $query
                    ->where('bookings.end_date', '>=', $start->toDateString())
                    ->orWhere(function (QueryBuilder $overdueQuery) use ($referenceToday): void {
                        $overdueQuery
                            ->where('bookings.status', BookingStatus::Active->value)
                            ->where('bookings.end_date', '<', $referenceToday);
                    });
            })
            ->groupBy('booking_items.equipment_id')
            ->select('booking_items.equipment_id')
            ->selectRaw('SUM(booking_items.quantity) as locked_quantity')
            ->get();

        foreach ($rows as $row) {
            /** @var object{equipment_id: int|string, locked_quantity: int|string|null} $row */
            $locked[(int) $row->equipment_id] = (int) ($row->locked_quantity ?? 0);
        }

        return $locked;
    }

    /**
     * Calculate available unit counts per equipment ID for a given rental date range.
     *
     * @param  list<int>  $equipmentIds
     * @return array<int, int>
     */
    public function availableStockMap(
        array $equipmentIds,
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        ?int $excludeBookingId = null,
        ?CarbonInterface $today = null,
    ): array {
        $uniqueIds = $this->normalizeEquipmentIds($equipmentIds);

        if ($uniqueIds === []) {
            return [];
        }

        $operational = $this->operationalStockMap($uniqueIds);
        $locked = $this->lockedQuantityMap($uniqueIds, $startDate, $endDate, $excludeBookingId, $today);

        $available = [];

        foreach ($uniqueIds as $equipmentId) {
            $available[$equipmentId] = max(0, ($operational[$equipmentId] ?? 0) - ($locked[$equipmentId] ?? 0));
        }

        return $available;
    }

    /**
     * Calculate available unit count for a single equipment item on a given rental date range.
     */
    public function availableStockForEquipment(
        int $equipmentId,
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        ?int $excludeBookingId = null,
        ?CarbonInterface $today = null,
    ): int {
        return $this->availableStockMap([$equipmentId], $startDate, $endDate, $excludeBookingId, $today)[$equipmentId] ?? 0;
    }

    /**
     * Lock equipment rows in ascending ID order inside an active DB transaction and verify stock availability (FR-02.4, FR-02.5).
     *
     * @param  array<int, int>  $requestedQuantities  Map of equipment_id => requested quantity
     * @return array<int, Equipment> Locked Equipment models keyed by equipment ID
     *
     * @throws ValidationException
     */
    public function lockAndVerifyAvailability(
        array $requestedQuantities,
        CarbonInterface|string $startDate,
        CarbonInterface|string $endDate,
        ?int $excludeBookingId = null,
        ?CarbonInterface $today = null,
    ): array {
        if ($requestedQuantities === []) {
            throw ValidationException::withMessages([
                'items' => 'Pilih minimal satu alat untuk disewa.',
            ]);
        }

        $normalizedRequests = [];

        foreach ($requestedQuantities as $equipmentId => $quantity) {
            $id = (int) $equipmentId;
            $qty = (int) $quantity;

            if ($id <= 0 || $qty <= 0) {
                throw ValidationException::withMessages([
                    'items' => 'Jumlah sewa setiap alat harus minimal 1 unit.',
                ]);
            }

            $normalizedRequests[$id] = ($normalizedRequests[$id] ?? 0) + $qty;
        }

        $equipmentIds = array_keys($normalizedRequests);
        sort($equipmentIds, SORT_NUMERIC);

        $lockedEquipment = Equipment::query()
            ->whereIn('id', $equipmentIds)
            ->orderBy('id')
            ->lockForUpdate()
            ->get()
            ->keyBy('id');

        $errors = [];
        $resolvedModels = [];

        foreach ($equipmentIds as $equipmentId) {
            $equipment = $lockedEquipment->get($equipmentId);

            if (! $equipment instanceof Equipment || ! $equipment->is_active) {
                $errors[] = 'Salah satu alat yang dipilih tidak lagi tersedia di katalog.';

                continue;
            }

            $resolvedModels[$equipmentId] = $equipment;
        }

        if ($errors !== []) {
            throw ValidationException::withMessages([
                'items' => $errors[0],
            ]);
        }

        $availableMap = $this->availableStockMap(
            equipmentIds: $equipmentIds,
            startDate: $startDate,
            endDate: $endDate,
            excludeBookingId: $excludeBookingId,
            today: $today,
        );

        foreach ($equipmentIds as $equipmentId) {
            $requested = $normalizedRequests[$equipmentId];
            $available = $availableMap[$equipmentId] ?? 0;

            if ($requested > $available) {
                $equipmentName = $resolvedModels[$equipmentId]->name;
                $errors[] = $available === 0
                    ? "Stok {$equipmentName} tidak tersedia pada rentang tanggal yang dipilih."
                    : "Stok {$equipmentName} hanya tersisa {$available} unit pada rentang tanggal yang dipilih.";
            }
        }

        if ($errors !== []) {
            throw ValidationException::withMessages([
                'items' => $errors,
            ]);
        }

        return $resolvedModels;
    }

    /**
     * Normalize and validate a rental date range (hotel/rental style: end_date must be strictly after start_date).
     *
     * @return array{0: CarbonImmutable, 1: CarbonImmutable}
     */
    protected function normalizeDateRange(CarbonInterface|string $startDate, CarbonInterface|string $endDate): array
    {
        $start = ($startDate instanceof CarbonInterface
            ? CarbonImmutable::instance($startDate)
            : CarbonImmutable::parse($startDate)
        )->startOfDay();

        $end = ($endDate instanceof CarbonInterface
            ? CarbonImmutable::instance($endDate)
            : CarbonImmutable::parse($endDate)
        )->startOfDay();

        if ($end->lessThanOrEqualTo($start)) {
            throw new InvalidArgumentException('Tanggal selesai harus setelah tanggal mulai (minimal 1 hari sewa).');
        }

        return [$start, $end];
    }

    /**
     * Return sorted unique positive equipment IDs.
     *
     * @param  list<int>  $equipmentIds
     * @return list<int>
     */
    protected function normalizeEquipmentIds(array $equipmentIds): array
    {
        $ids = array_values(array_unique(array_filter(
            array_map(static fn (int|string $id): int => (int) $id, $equipmentIds),
            static fn (int $id): bool => $id > 0,
        )));

        sort($ids, SORT_NUMERIC);

        return $ids;
    }
}
