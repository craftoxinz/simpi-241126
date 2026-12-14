<?php

namespace App\Http\Controllers\Staff;

use App\Exports\FinancialReportExport;
use App\Http\Controllers\Controller;
use App\Models\FinancialRecord;
use App\Services\FinancialReportService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Maatwebsite\Excel\Facades\Excel;
use Spatie\LaravelPdf\Facades\Pdf;
use Spatie\LaravelPdf\PdfBuilder;
use Symfony\Component\HttpFoundation\BinaryFileResponse;

class FinancialReportController extends Controller
{
    public function __construct(
        private readonly FinancialReportService $financialReportService,
    ) {}

    /**
     * Display the financial report page for Admin & Owner/Manager.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', FinancialRecord::class);

        $period = $request->string('period', 'this_month')->toString();
        $startDate = $request->string('start_date')->toString() ?: null;
        $endDate = $request->string('end_date')->toString() ?: null;

        $report = $this->financialReportService->build($period, $startDate, $endDate);

        return Inertia::render('staff/finances/report', [
            'report' => $report,
            'filters' => [
                'period' => $report['period']['key'],
                'start_date' => $report['period']['start_date'],
                'end_date' => $report['period']['end_date'],
            ],
        ]);
    }

    /**
     * Export the financial report as PDF via spatie/laravel-pdf (DomPDF driver).
     */
    public function exportPdf(Request $request): PdfBuilder
    {
        Gate::authorize('viewAny', FinancialRecord::class);

        $report = $this->financialReportService->build(
            $request->string('period', 'this_month')->toString(),
            $request->string('start_date')->toString() ?: null,
            $request->string('end_date')->toString() ?: null,
        );

        $filename = sprintf(
            'laporan-keuangan-%s-%s.pdf',
            str_replace('-', '', $report['period']['start_date']),
            str_replace('-', '', $report['period']['end_date']),
        );

        return Pdf::view('pdf.financial-report', ['report' => $report])
            ->driver('dompdf')
            ->format('a4')
            ->download($filename);
    }

    /**
     * Export the financial report as Excel (.xlsx) via maatwebsite/excel.
     */
    public function exportExcel(Request $request): BinaryFileResponse
    {
        Gate::authorize('viewAny', FinancialRecord::class);

        $report = $this->financialReportService->build(
            $request->string('period', 'this_month')->toString(),
            $request->string('start_date')->toString() ?: null,
            $request->string('end_date')->toString() ?: null,
        );

        $filename = sprintf(
            'laporan-keuangan-%s-%s.xlsx',
            str_replace('-', '', $report['period']['start_date']),
            str_replace('-', '', $report['period']['end_date']),
        );

        return Excel::download(new FinancialReportExport($report), $filename);
    }
}
