<?php

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Exports\FinancialReportExport;
use App\Models\FinancialRecord;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;
use Maatwebsite\Excel\Facades\Excel;

test('admin and owner manager can view financial report with accurate breakdown', function () {
    $owner = User::factory()->ownerManager()->create();

    FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 400000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);

    FinancialRecord::factory()->expense(FinancialRecordCategory::Maintenance)->create([
        'amount' => 100000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);

    // Soft-deleted record must be excluded
    $deleted = FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 999999,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);
    $deleted->delete();

    $this->actingAs($owner)
        ->get(route('staff.finances.report'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/finances/report')
            ->where('report.summary.total_income', 400000)
            ->where('report.summary.total_expense', 100000)
            ->where('report.summary.net_profit', 300000)
            ->where('report.summary.profit_margin_percent', 75)
            ->has('report.income_by_category', 1)
            ->has('report.expense_by_category', 1)
            ->has('report.records', 2)
        );
});

test('owner manager can export financial report as pdf and excel', function () {
    $owner = User::factory()->ownerManager()->create();

    FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 250000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);

    // PDF export via spatie/laravel-pdf (DomPDF driver)
    $pdfResponse = $this->actingAs($owner)
        ->get(route('staff.finances.report.export-pdf'))
        ->assertOk();

    expect($pdfResponse->headers->get('content-type'))->toContain('application/pdf');

    // Excel export via maatwebsite/excel
    Excel::fake();

    $this->actingAs($owner)
        ->get(route('staff.finances.report.export-excel'))
        ->assertOk();

    Excel::assertDownloaded(
        sprintf(
            'laporan-keuangan-%s-%s.xlsx',
            now()->startOfMonth()->format('Ymd'),
            now()->endOfMonth()->format('Ymd'),
        ),
        static fn (FinancialReportExport $export): bool => count($export->array()) === 5,
    );
});

test('unauthorized roles cannot access financial report or exports', function () {
    $unauthorizedUsers = [
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('staff.finances.report'))
            ->assertForbidden();

        $this->actingAs($user)
            ->get(route('staff.finances.report.export-pdf'))
            ->assertForbidden();

        $this->actingAs($user)
            ->get(route('staff.finances.report.export-excel'))
            ->assertForbidden();
    }
});
