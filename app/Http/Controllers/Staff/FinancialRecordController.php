<?php

namespace App\Http\Controllers\Staff;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Staff\StoreFinancialRecordRequest;
use App\Http\Requests\Staff\UpdateFinancialRecordRequest;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\User;
use App\Services\FinancialRecordService;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class FinancialRecordController extends Controller
{
    public function __construct(
        private readonly FinancialRecordService $financialRecordService,
    ) {}

    /**
     * Display the financial ledger (Buku Kas) for Admin & Owner/Manager.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', FinancialRecord::class);

        $type = $request->string('type', 'all')->toString();
        if (! in_array($type, FinancialRecordService::TYPES, true)) {
            $type = 'all';
        }

        $category = $request->string('category', 'all')->toString();
        if ($category !== 'all' && FinancialRecordCategory::tryFrom($category) === null) {
            $category = 'all';
        }

        $source = $request->string('source', 'all')->toString();
        if (! in_array($source, FinancialRecordService::SOURCES, true)) {
            $source = 'all';
        }

        $period = $request->string('period', 'this_month')->toString();
        if (! in_array($period, FinancialRecordService::PERIODS, true)) {
            $period = 'this_month';
        }

        $startDate = $request->string('start_date')->toString() ?: null;
        $endDate = $request->string('end_date')->toString() ?: null;
        $unitId = $request->integer('unit') ?: null;
        $search = trim($request->string('search')->toString());

        $filters = [
            'type' => $type,
            'category' => $category,
            'source' => $source,
            'period' => $period,
            'start_date' => $startDate,
            'end_date' => $endDate,
            'unit_id' => $unitId,
            'search' => $search,
        ];

        $aggregated = null;
        $getAggregated = function () use (&$aggregated, $filters): array {
            if ($aggregated === null) {
                $aggregated = $this->financialRecordService->summarize($filters);
            }

            return $aggregated;
        };

        return Inertia::render('staff/finances/index', [
            'records' => function () use ($filters) {
                $query = FinancialRecord::query()
                    ->with([
                        'booking:id,invoice_no',
                        'equipmentUnit' => fn ($q) => $q->withTrashed()->select('id', 'unit_code', 'equipment_id'),
                        'equipmentUnit.equipment' => fn ($q) => $q->withTrashed()->select('id', 'name'),
                        'createdBy:id,name',
                    ]);

                $this->financialRecordService->applyFilters($query, $filters);

                return $query
                    ->orderByDesc('transaction_date')
                    ->orderByDesc('id')
                    ->paginate(15)
                    ->withQueryString()
                    ->through(static fn (FinancialRecord $record): array => [
                        'id' => $record->id,
                        'type' => $record->type->value,
                        'type_label' => $record->type->label(),
                        'category' => $record->category->value,
                        'category_label' => $record->category->label(),
                        'amount' => (float) $record->amount,
                        'transaction_date' => $record->transaction_date->toDateString(),
                        'description' => $record->description,
                        'is_automatic' => $record->is_automatic,
                        'invoice_no' => $record->booking?->invoice_no,
                        'equipment_unit_id' => $record->equipment_unit_id,
                        'equipment_unit_code' => $record->equipmentUnit?->unit_code,
                        'equipment_name' => $record->equipmentUnit?->equipment?->name,
                        'created_by_name' => $record->createdBy?->name ?? 'Sistem',
                    ]);
            },
            'summary' => fn (): array => $getAggregated()['summary'],
            'counts' => fn (): array => $getAggregated()['counts'],
            'filters' => [
                'type' => $type,
                'category' => $category,
                'source' => $source,
                'period' => $period,
                'start_date' => $startDate ?? '',
                'end_date' => $endDate ?? '',
                'search' => $search,
            ],
            'categoryOptions' => [
                'all' => FinancialRecordCategory::options(),
                'income' => FinancialRecordCategory::optionsForType(FinancialRecordType::Income),
                'expense' => FinancialRecordCategory::optionsForType(FinancialRecordType::Expense),
            ],
            'unitOptions' => fn (): array => EquipmentUnit::query()
                ->with(['equipment' => fn ($q) => $q->withTrashed()->select('id', 'name')])
                ->orderBy('unit_code')
                ->get(['id', 'unit_code', 'equipment_id'])
                ->map(static fn (EquipmentUnit $unit): array => [
                    'value' => (string) $unit->id,
                    'label' => sprintf('%s — %s', $unit->unit_code, $unit->equipment?->name ?? 'Alat'),
                ])
                ->values()
                ->all(),
        ]);
    }

    /**
     * Store a new manual financial record.
     */
    public function store(StoreFinancialRecordRequest $request): RedirectResponse
    {
        /** @var User $actor */
        $actor = $request->user();

        $this->financialRecordService->createManual($actor, $request->validated());

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Transaksi keuangan berhasil dicatat.',
        ]);
    }

    /**
     * Update an existing manual financial record.
     */
    public function update(UpdateFinancialRecordRequest $request, FinancialRecord $financialRecord): RedirectResponse
    {
        $this->financialRecordService->updateManual($financialRecord, $request->validated());

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Transaksi keuangan berhasil diperbarui.',
        ]);
    }

    /**
     * Soft-delete an existing manual financial record.
     */
    public function destroy(FinancialRecord $financialRecord): RedirectResponse
    {
        Gate::authorize('delete', $financialRecord);

        $this->financialRecordService->deleteManual($financialRecord);

        return back()->with('toast', [
            'type' => 'success',
            'message' => 'Transaksi keuangan berhasil dihapus.',
        ]);
    }
}
