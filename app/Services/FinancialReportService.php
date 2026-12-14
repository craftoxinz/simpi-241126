<?php

namespace App\Services;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\FinancialRecord;
use Carbon\CarbonImmutable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Date;

class FinancialReportService
{
    public const PERIODS = ['this_month', 'last_month', 'this_quarter', 'this_year', 'custom'];

    /**
     * Resolve the start and end dates plus display label for a report period.
     *
     * @return array{start: CarbonImmutable, end: CarbonImmutable, label: string, period: string}
     */
    public function resolvePeriod(string $period, ?string $startDate = null, ?string $endDate = null): array
    {
        $today = Date::today()->toImmutable();

        if (! in_array($period, self::PERIODS, true)) {
            $period = 'this_month';
        }

        if ($period === 'custom') {
            $start = $this->parseDate($startDate) ?? $today->startOfMonth();
            $end = $this->parseDate($endDate) ?? $today->endOfMonth();

            if ($start->greaterThan($end)) {
                [$start, $end] = [$end, $start];
            }

            return [
                'start' => $start,
                'end' => $end,
                'label' => $start->settings(['locale' => 'id'])->translatedFormat('d M Y').' – '.$end->settings(['locale' => 'id'])->translatedFormat('d M Y'),
                'period' => 'custom',
            ];
        }

        return match ($period) {
            'last_month' => [
                'start' => $today->subMonthNoOverflow()->startOfMonth(),
                'end' => $today->subMonthNoOverflow()->endOfMonth(),
                'label' => $today->subMonthNoOverflow()->settings(['locale' => 'id'])->translatedFormat('F Y'),
                'period' => 'last_month',
            ],
            'this_quarter' => [
                'start' => $today->startOfQuarter(),
                'end' => $today->endOfQuarter(),
                'label' => 'Kuartal '.$today->quarter.' '.$today->year,
                'period' => 'this_quarter',
            ],
            'this_year' => [
                'start' => $today->startOfYear(),
                'end' => $today->endOfYear(),
                'label' => 'Tahun '.$today->year,
                'period' => 'this_year',
            ],
            default => [
                'start' => $today->startOfMonth(),
                'end' => $today->endOfMonth(),
                'label' => $today->settings(['locale' => 'id'])->translatedFormat('F Y'),
                'period' => 'this_month',
            ],
        };
    }

    /**
     * Build the full financial report dataset for a given period.
     *
     * @return array{
     *     period: array{key: string, label: string, start_date: string, end_date: string},
     *     summary: array{
     *         total_income: float,
     *         total_expense: float,
     *         net_profit: float,
     *         profit_margin_percent: float|null,
     *         income_count: int,
     *         expense_count: int,
     *         transaction_count: int,
     *     },
     *     income_by_category: list<array{category: string, label: string, total: float, count: int, percentage: float}>,
     *     expense_by_category: list<array{category: string, label: string, total: float, count: int, percentage: float}>,
     *     timeline: list<array{key: string, label: string, income: float, expense: float, net: float}>,
     *     records: list<array{
     *         id: int,
     *         transaction_date: string,
     *         type: string,
     *         type_label: string,
     *         category: string,
     *         category_label: string,
     *         source_label: string,
     *         invoice_no: string|null,
     *         equipment_unit_code: string|null,
     *         description: string|null,
     *         created_by_name: string,
     *         amount: float,
     *     }>,
     * }
     */
    public function build(string $period, ?string $startDate = null, ?string $endDate = null): array
    {
        $resolved = $this->resolvePeriod($period, $startDate, $endDate);
        $start = $resolved['start'];
        $end = $resolved['end'];

        /** @var Collection<int, FinancialRecord> $records */
        $records = FinancialRecord::query()
            ->with([
                'booking:id,invoice_no',
                'equipmentUnit' => fn ($q) => $q->withTrashed()->select('id', 'unit_code'),
                'createdBy:id,name',
            ])
            ->whereDate('transaction_date', '>=', $start->toDateString())
            ->whereDate('transaction_date', '<=', $end->toDateString())
            ->orderByDesc('transaction_date')
            ->orderByDesc('id')
            ->get();

        $incomeRecords = $records->filter(static fn (FinancialRecord $r): bool => $r->type === FinancialRecordType::Income);
        $expenseRecords = $records->filter(static fn (FinancialRecord $r): bool => $r->type === FinancialRecordType::Expense);

        $totalIncome = (float) $incomeRecords->sum(static fn (FinancialRecord $r): float => (float) $r->amount);
        $totalExpense = (float) $expenseRecords->sum(static fn (FinancialRecord $r): float => (float) $r->amount);
        $netProfit = $totalIncome - $totalExpense;
        $profitMargin = $totalIncome > 0
            ? round(($netProfit / $totalIncome) * 100, 1)
            : null;

        $useMonthlyTimeline = $start->diffInDays($end) > 31;

        return [
            'period' => [
                'key' => $resolved['period'],
                'label' => $resolved['label'],
                'start_date' => $start->toDateString(),
                'end_date' => $end->toDateString(),
            ],
            'summary' => [
                'total_income' => $totalIncome,
                'total_expense' => $totalExpense,
                'net_profit' => $netProfit,
                'profit_margin_percent' => $profitMargin,
                'income_count' => $incomeRecords->count(),
                'expense_count' => $expenseRecords->count(),
                'transaction_count' => $records->count(),
            ],
            'income_by_category' => $this->groupByCategory($incomeRecords, $totalIncome),
            'expense_by_category' => $this->groupByCategory($expenseRecords, $totalExpense),
            'timeline' => $this->buildTimeline($records, $useMonthlyTimeline),
            'records' => array_values($records->map(static fn (FinancialRecord $record): array => [
                'id' => $record->id,
                'transaction_date' => $record->transaction_date->toDateString(),
                'type' => $record->type->value,
                'type_label' => $record->type->label(),
                'category' => $record->category->value,
                'category_label' => $record->category->label(),
                'source_label' => $record->is_automatic ? 'Otomatis' : 'Manual',
                'invoice_no' => $record->booking?->invoice_no,
                'equipment_unit_code' => $record->equipmentUnit?->unit_code,
                'description' => $record->description,
                'created_by_name' => $record->createdBy->name,
                'amount' => (float) $record->amount,
            ])->all()),
        ];
    }

    /**
     * Group financial records by category with totals and percentages.
     *
     * @param  Collection<int, FinancialRecord>  $records
     * @return list<array{category: string, label: string, total: float, count: int, percentage: float}>
     */
    private function groupByCategory(Collection $records, float $grandTotal): array
    {
        return array_values($records
            ->groupBy(static fn (FinancialRecord $r): string => $r->category->value)
            ->map(static function (Collection $items, string $categoryValue) use ($grandTotal): array {
                $category = FinancialRecordCategory::from($categoryValue);
                $total = (float) $items->sum(static fn (FinancialRecord $r): float => (float) $r->amount);

                return [
                    'category' => $category->value,
                    'label' => $category->label(),
                    'total' => $total,
                    'count' => $items->count(),
                    'percentage' => $grandTotal > 0 ? round(($total / $grandTotal) * 100, 1) : 0.0,
                ];
            })
            ->sortByDesc('total')
            ->all());
    }

    /**
     * Build a chronological timeline grouped by day or month.
     *
     * @param  Collection<int, FinancialRecord>  $records
     * @return list<array{key: string, label: string, income: float, expense: float, net: float}>
     */
    private function buildTimeline(Collection $records, bool $monthly): array
    {
        return array_values($records
            ->groupBy(static fn (FinancialRecord $r): string => $monthly
                ? $r->transaction_date->format('Y-m')
                : $r->transaction_date->toDateString())
            ->sortKeys()
            ->map(static function (Collection $items, string $bucketKey) use ($monthly): array {
                $income = (float) $items
                    ->filter(static fn (FinancialRecord $r): bool => $r->type === FinancialRecordType::Income)
                    ->sum(static fn (FinancialRecord $r): float => (float) $r->amount);
                $expense = (float) $items
                    ->filter(static fn (FinancialRecord $r): bool => $r->type === FinancialRecordType::Expense)
                    ->sum(static fn (FinancialRecord $r): float => (float) $r->amount);

                $sampleDate = $items->first()?->transaction_date;
                $label = $sampleDate !== null
                    ? ($monthly
                        ? $sampleDate->toImmutable()->settings(['locale' => 'id'])->translatedFormat('F Y')
                        : $sampleDate->toImmutable()->settings(['locale' => 'id'])->translatedFormat('d M Y'))
                    : $bucketKey;

                return [
                    'key' => $bucketKey,
                    'label' => $label,
                    'income' => $income,
                    'expense' => $expense,
                    'net' => $income - $expense,
                ];
            })
            ->all());
    }

    private function parseDate(?string $value): ?CarbonImmutable
    {
        if ($value === null || trim($value) === '') {
            return null;
        }

        try {
            return CarbonImmutable::parse($value)->startOfDay();
        } catch (\Throwable) {
            return null;
        }
    }
}
