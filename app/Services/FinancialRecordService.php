<?php

namespace App\Services;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\FinancialRecord;
use App\Models\User;
use Carbon\CarbonImmutable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Support\Facades\Date;

class FinancialRecordService
{
    public const PERIODS = ['this_month', 'last_month', 'last_30_days', 'this_year', 'all', 'custom'];

    public const TYPES = ['all', 'income', 'expense'];

    public const SOURCES = ['all', 'automatic', 'manual'];

    /**
     * Resolve the start and end dates for a given period filter.
     *
     * @return array{start: CarbonImmutable|null, end: CarbonImmutable|null}
     */
    public function resolveDateRange(string $period, ?string $startDate = null, ?string $endDate = null): array
    {
        $today = Date::today()->toImmutable();

        return match ($period) {
            'this_month' => [
                'start' => $today->startOfMonth(),
                'end' => $today->endOfMonth(),
            ],
            'last_month' => [
                'start' => $today->subMonthNoOverflow()->startOfMonth(),
                'end' => $today->subMonthNoOverflow()->endOfMonth(),
            ],
            'last_30_days' => [
                'start' => $today->subDays(29),
                'end' => $today,
            ],
            'this_year' => [
                'start' => $today->startOfYear(),
                'end' => $today->endOfYear(),
            ],
            'custom' => [
                'start' => $this->parseDate($startDate),
                'end' => $this->parseDate($endDate),
            ],
            default => [
                'start' => null,
                'end' => null,
            ],
        };
    }

    /**
     * Apply period, category, source, search, and optional type filters to a query.
     *
     * @param  Builder<FinancialRecord>  $query
     * @param  array{
     *     type?: string,
     *     category?: string,
     *     source?: string,
     *     period?: string,
     *     start_date?: string|null,
     *     end_date?: string|null,
     *     unit_id?: int|null,
     *     search?: string,
     * }  $filters
     * @return Builder<FinancialRecord>
     */
    public function applyFilters(Builder $query, array $filters, bool $includeType = true): Builder
    {
        $period = $filters['period'] ?? 'this_month';
        $range = $this->resolveDateRange(
            $period,
            $filters['start_date'] ?? null,
            $filters['end_date'] ?? null,
        );

        if ($range['start'] !== null) {
            $query->whereDate('transaction_date', '>=', $range['start']->toDateString());
        }

        if ($range['end'] !== null) {
            $query->whereDate('transaction_date', '<=', $range['end']->toDateString());
        }

        if ($includeType) {
            $type = $filters['type'] ?? 'all';

            if ($type === FinancialRecordType::Income->value || $type === FinancialRecordType::Expense->value) {
                $query->where('type', $type);
            }
        }

        $category = $filters['category'] ?? 'all';

        if ($category !== 'all' && FinancialRecordCategory::tryFrom($category) !== null) {
            $query->where('category', $category);
        }

        $source = $filters['source'] ?? 'all';

        if ($source === 'automatic') {
            $query->where('is_automatic', true);
        } elseif ($source === 'manual') {
            $query->where('is_automatic', false);
        }

        $unitId = $filters['unit_id'] ?? null;

        if ($unitId !== null && $unitId > 0) {
            $query->where('equipment_unit_id', $unitId);
        }

        $search = trim($filters['search'] ?? '');

        if ($search !== '') {
            $query->where(function (Builder $q) use ($search): void {
                $q->where('description', 'like', "%{$search}%")
                    ->orWhereHas('booking', fn (Builder $b) => $b->where('invoice_no', 'like', "%{$search}%"))
                    ->orWhereHas('equipmentUnit', fn (Builder $u) => $u->withTrashed()->where('unit_code', 'like', "%{$search}%"))
                    ->orWhereHas('createdBy', fn (Builder $c) => $c->where('name', 'like', "%{$search}%"));
            });
        }

        return $query;
    }

    /**
     * Compute aggregate cashflow summary and tab counts for the current filter scope.
     *
     * @param  array{
     *     type?: string,
     *     category?: string,
     *     source?: string,
     *     period?: string,
     *     start_date?: string|null,
     *     end_date?: string|null,
     *     unit_id?: int|null,
     *     search?: string,
     * }  $filters
     * @return array{
     *     summary: array{
     *         total_income: float,
     *         total_expense: float,
     *         net_cashflow: float,
     *         income_count: int,
     *         expense_count: int,
     *     },
     *     counts: array{
     *         all: int,
     *         income: int,
     *         expense: int,
     *     },
     * }
     */
    public function summarize(array $filters): array
    {
        $baseQuery = $this->applyFilters(FinancialRecord::query(), $filters, includeType: false);

        $rows = $baseQuery
            ->selectRaw('type, COUNT(*) as record_count, COALESCE(SUM(amount), 0) as total_amount')
            ->groupBy('type')
            ->get()
            ->keyBy(static fn (FinancialRecord $row): string => $row->type->value);

        $incomeRow = $rows->get(FinancialRecordType::Income->value);
        $expenseRow = $rows->get(FinancialRecordType::Expense->value);

        $totalIncome = $incomeRow !== null ? (float) $incomeRow->getAttribute('total_amount') : 0.0;
        $totalExpense = $expenseRow !== null ? (float) $expenseRow->getAttribute('total_amount') : 0.0;
        $incomeCount = $incomeRow !== null ? (int) $incomeRow->getAttribute('record_count') : 0;
        $expenseCount = $expenseRow !== null ? (int) $expenseRow->getAttribute('record_count') : 0;

        return [
            'summary' => [
                'total_income' => $totalIncome,
                'total_expense' => $totalExpense,
                'net_cashflow' => $totalIncome - $totalExpense,
                'income_count' => $incomeCount,
                'expense_count' => $expenseCount,
            ],
            'counts' => [
                'all' => $incomeCount + $expenseCount,
                'income' => $incomeCount,
                'expense' => $expenseCount,
            ],
        ];
    }

    /**
     * Create a manual financial record.
     *
     * @param  array{
     *     type: string,
     *     category: string,
     *     amount: float|int|string,
     *     transaction_date: string,
     *     description: string,
     *     equipment_unit_id?: int|null,
     * }  $data
     */
    public function createManual(User $actor, array $data): FinancialRecord
    {
        $category = FinancialRecordCategory::from($data['category']);

        return FinancialRecord::query()->create([
            'type' => FinancialRecordType::from($data['type']),
            'category' => $category,
            'amount' => $data['amount'],
            'transaction_date' => $data['transaction_date'],
            'description' => trim($data['description']),
            'booking_id' => null,
            'equipment_unit_id' => $category === FinancialRecordCategory::Maintenance
                ? ($data['equipment_unit_id'] ?? null)
                : null,
            'is_automatic' => false,
            'created_by' => $actor->id,
        ]);
    }

    /**
     * Update a manual financial record, blocking automatic booking-linked records.
     *
     * @param  array{
     *     type: string,
     *     category: string,
     *     amount: float|int|string,
     *     transaction_date: string,
     *     description: string,
     *     equipment_unit_id?: int|null,
     * }  $data
     */
    public function updateManual(FinancialRecord $record, array $data): FinancialRecord
    {
        abort_if(
            $record->is_automatic,
            403,
            'Catatan keuangan otomatis dari pesanan tidak dapat diubah.',
        );

        $category = FinancialRecordCategory::from($data['category']);

        $record->update([
            'type' => FinancialRecordType::from($data['type']),
            'category' => $category,
            'amount' => $data['amount'],
            'transaction_date' => $data['transaction_date'],
            'description' => trim($data['description']),
            'equipment_unit_id' => $category === FinancialRecordCategory::Maintenance
                ? ($data['equipment_unit_id'] ?? null)
                : null,
        ]);

        return $record;
    }

    /**
     * Soft-delete a manual financial record, blocking automatic booking-linked records.
     */
    public function deleteManual(FinancialRecord $record): void
    {
        abort_if(
            $record->is_automatic,
            403,
            'Catatan keuangan otomatis dari pesanan tidak dapat dihapus.',
        );

        $record->delete();
    }

    /**
     * Safely parse an ISO date string into a CarbonImmutable instance.
     */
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
