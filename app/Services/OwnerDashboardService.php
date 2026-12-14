<?php

namespace App\Services;

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitStatus;
use App\Enums\FinancialRecordType;
use App\Models\Booking;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\Review;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;

class OwnerDashboardService
{
    public const PERIODS = ['this_month', 'this_quarter', 'this_year'];

    /**
     * Build the executive dashboard dataset for Owner/Manager.
     *
     * @return array{
     *     period: array{key: string, label: string, start_date: string, end_date: string},
     *     metrics: array{
     *         total_income: float,
     *         total_expense: float,
     *         net_profit: float,
     *         profit_margin_percent: float|null,
     *         bookings_count: int,
     *         active_bookings_count: int,
     *         utilization_percent: float,
     *         rented_units_count: int,
     *         operational_units_count: int,
     *     },
     *     cashflowTrend: list<array{month_key: string, label: string, income: float, expense: float}>,
     *     topEquipment: list<array{equipment_id: int, name: string, slug: string|null, times_rented: int, revenue_estimate: float}>,
     *     fleetHealth: array{
     *         available: int,
     *         rented: int,
     *         maintenance: int,
     *         inactive: int,
     *         total: int,
     *     },
     *     reputation: array{
     *         average_rating: float|null,
     *         total_reviews: int,
     *     },
     * }
     */
    public function build(string $period = 'this_month'): array
    {
        $resolved = $this->resolvePeriod($period);
        $start = $resolved['start'];
        $end = $resolved['end'];

        $financialTotals = FinancialRecord::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->whereDate('transaction_date', '>=', $start->toDateString())
            ->whereDate('transaction_date', '<=', $end->toDateString())
            ->selectRaw('type, COALESCE(SUM(amount), 0) as total')
            ->groupBy('type')
            ->pluck('total', 'type');

        $totalIncome = (float) ($financialTotals->get(FinancialRecordType::Income->value) ?? 0);
        $totalExpense = (float) ($financialTotals->get(FinancialRecordType::Expense->value) ?? 0);
        $netProfit = $totalIncome - $totalExpense;
        $profitMargin = $totalIncome > 0
            ? round(($netProfit / $totalIncome) * 100, 1)
            : null;

        $excludedBookingStatuses = [
            BookingStatus::Cancelled->value,
            BookingStatus::Expired->value,
            BookingStatus::Rejected->value,
        ];

        $bookingsCount = Booking::query()
            ->whereNotIn('status', $excludedBookingStatuses)
            ->whereDate('created_at', '>=', $start->toDateString())
            ->whereDate('created_at', '<=', $end->toDateString())
            ->count();

        $activeBookingsCount = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->count();

        $unitCounts = EquipmentUnit::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->select('status')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(static fn (mixed $v): int => (int) $v);

        $availableUnits = (int) ($unitCounts->get(EquipmentUnitStatus::Available->value) ?? 0);
        $rentedUnits = (int) ($unitCounts->get(EquipmentUnitStatus::Rented->value) ?? 0);
        $maintenanceUnits = (int) ($unitCounts->get(EquipmentUnitStatus::Maintenance->value) ?? 0);
        $inactiveUnits = (int) ($unitCounts->get(EquipmentUnitStatus::Inactive->value) ?? 0);
        $totalUnits = $availableUnits + $rentedUnits + $maintenanceUnits + $inactiveUnits;
        $operationalUnits = $availableUnits + $rentedUnits + $maintenanceUnits;
        $utilizationPercent = $operationalUnits > 0
            ? round(($rentedUnits / $operationalUnits) * 100, 1)
            : 0.0;

        $reviewStats = Review::query()
            ->toBase()
            ->where('is_hidden', false)
            ->selectRaw('COUNT(*) as total_reviews, AVG(rating) as average_rating')
            ->first();

        $totalReviews = (int) ($reviewStats->total_reviews ?? 0);
        $averageRating = $totalReviews > 0 && $reviewStats->average_rating !== null
            ? round((float) $reviewStats->average_rating, 1)
            : null;

        return [
            'period' => [
                'key' => $resolved['key'],
                'label' => $resolved['label'],
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ],
            'metrics' => [
                'total_income' => $totalIncome,
                'total_expense' => $totalExpense,
                'net_profit' => $netProfit,
                'profit_margin_percent' => $profitMargin,
                'bookings_count' => $bookingsCount,
                'active_bookings_count' => $activeBookingsCount,
                'utilization_percent' => $utilizationPercent,
                'rented_units_count' => $rentedUnits,
                'operational_units_count' => $operationalUnits,
            ],
            'cashflowTrend' => $this->buildSixMonthTrend(),
            'topEquipment' => $this->buildTopEquipment($start, $end, $excludedBookingStatuses),
            'fleetHealth' => [
                'available' => $availableUnits,
                'rented' => $rentedUnits,
                'maintenance' => $maintenanceUnits,
                'inactive' => $inactiveUnits,
                'total' => $totalUnits,
            ],
            'reputation' => [
                'average_rating' => $averageRating,
                'total_reviews' => $totalReviews,
            ],
        ];
    }

    /**
     * @return array{key: string, label: string, start: CarbonImmutable, end: CarbonImmutable}
     */
    private function resolvePeriod(string $period): array
    {
        $today = Date::today()->toImmutable();

        if (! in_array($period, self::PERIODS, true)) {
            $period = 'this_month';
        }

        return match ($period) {
            'this_quarter' => [
                'key' => 'this_quarter',
                'label' => 'Kuartal '.$today->quarter.' '.$today->year,
                'start' => $today->startOfQuarter(),
                'end' => $today->endOfQuarter(),
            ],
            'this_year' => [
                'key' => 'this_year',
                'label' => 'Tahun '.$today->year,
                'start' => $today->startOfYear(),
                'end' => $today->endOfYear(),
            ],
            default => [
                'key' => 'this_month',
                'label' => $today->settings(['locale' => 'id'])->translatedFormat('F Y'),
                'start' => $today->startOfMonth(),
                'end' => $today->endOfMonth(),
            ],
        };
    }

    /**
     * Build 6-month income vs expense trend ending with the current month.
     *
     * @return list<array{month_key: string, label: string, income: float, expense: float}>
     */
    private function buildSixMonthTrend(): array
    {
        $endMonth = Date::today()->toImmutable()->startOfMonth();
        $startMonth = $endMonth->subMonthsNoOverflow(5);

        $records = FinancialRecord::query()
            ->toBase()
            ->whereNull('deleted_at')
            ->whereDate('transaction_date', '>=', $startMonth->toDateString())
            ->whereDate('transaction_date', '<=', $endMonth->endOfMonth()->toDateString())
            ->get(['transaction_date', 'type', 'amount']);

        $buckets = [];
        for ($i = 0; $i < 6; $i++) {
            $month = $startMonth->addMonthsNoOverflow($i);
            $key = $month->format('Y-m');
            $buckets[$key] = [
                'month_key' => $key,
                'label' => $month->settings(['locale' => 'id'])->translatedFormat('M Y'),
                'income' => 0.0,
                'expense' => 0.0,
            ];
        }

        foreach ($records as $record) {
            $key = substr((string) $record->transaction_date, 0, 7);
            if (! isset($buckets[$key])) {
                continue;
            }

            if ($record->type === FinancialRecordType::Income->value) {
                $buckets[$key]['income'] += (float) $record->amount;
            } elseif ($record->type === FinancialRecordType::Expense->value) {
                $buckets[$key]['expense'] += (float) $record->amount;
            }
        }

        return array_values($buckets);
    }

    /**
     * Build Top 5 most rented equipment items for the selected period.
     *
     * @param  list<string>  $excludedBookingStatuses
     * @return list<array{equipment_id: int, name: string, slug: string|null, times_rented: int, revenue_estimate: float}>
     */
    private function buildTopEquipment(
        CarbonImmutable $start,
        CarbonImmutable $end,
        array $excludedBookingStatuses,
    ): array {
        $rows = DB::table('booking_items')
            ->join('bookings', 'bookings.id', '=', 'booking_items.booking_id')
            ->join('equipment', 'equipment.id', '=', 'booking_items.equipment_id')
            ->whereNotIn('bookings.status', $excludedBookingStatuses)
            ->whereDate('bookings.created_at', '>=', $start->toDateString())
            ->whereDate('bookings.created_at', '<=', $end->toDateString())
            ->get([
                'equipment.id as equipment_id',
                'equipment.name',
                'equipment.slug',
                'equipment.deleted_at',
                'booking_items.quantity',
                'booking_items.price_per_day',
                'bookings.start_date',
                'bookings.end_date',
            ]);

        /** @var array<int, array{equipment_id: int, name: string, slug: string|null, times_rented: int, revenue_estimate: float}> $grouped */
        $grouped = [];

        foreach ($rows as $row) {
            $equipmentId = (int) $row->equipment_id;
            $days = max(1, (int) CarbonImmutable::parse((string) $row->start_date)->diffInDays(CarbonImmutable::parse((string) $row->end_date)));
            $qty = (int) $row->quantity;
            $revenue = $qty * (float) $row->price_per_day * $days;

            if (! isset($grouped[$equipmentId])) {
                $grouped[$equipmentId] = [
                    'equipment_id' => $equipmentId,
                    'name' => (string) $row->name,
                    'slug' => $row->deleted_at === null ? (string) $row->slug : null,
                    'times_rented' => 0,
                    'revenue_estimate' => 0.0,
                ];
            }

            $grouped[$equipmentId]['times_rented'] += $qty;
            $grouped[$equipmentId]['revenue_estimate'] += $revenue;
        }

        usort(
            $grouped,
            static fn (array $a, array $b): int => ($b['times_rented'] <=> $a['times_rented'])
                ?: ($b['revenue_estimate'] <=> $a['revenue_estimate']),
        );

        return array_slice($grouped, 0, 5);
    }
}
