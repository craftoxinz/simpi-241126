<?php

namespace App\Exports;

use Maatwebsite\Excel\Concerns\FromArray;
use Maatwebsite\Excel\Concerns\ShouldAutoSize;
use Maatwebsite\Excel\Concerns\WithHeadings;
use Maatwebsite\Excel\Concerns\WithStyles;
use Maatwebsite\Excel\Concerns\WithTitle;
use PhpOffice\PhpSpreadsheet\Worksheet\Worksheet;

class FinancialReportExport implements FromArray, ShouldAutoSize, WithHeadings, WithStyles, WithTitle
{
    /**
     * @param  array{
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
     * }  $report
     */
    public function __construct(
        private readonly array $report,
    ) {}

    public function title(): string
    {
        return 'Laporan Keuangan';
    }

    /**
     * @return list<string>
     */
    public function headings(): array
    {
        return [
            'Tanggal',
            'Tipe',
            'Kategori',
            'Sumber',
            'No. Invoice',
            'Kode Unit',
            'Keterangan',
            'Dicatat Oleh',
            'Nominal (Rp)',
        ];
    }

    /**
     * @return list<list<int|float|string>>
     */
    public function array(): array
    {
        $rows = [];

        foreach ($this->report['records'] as $record) {
            $signedAmount = $record['type'] === 'expense'
                ? -$record['amount']
                : $record['amount'];

            $rows[] = [
                $record['transaction_date'],
                $record['type_label'],
                $record['category_label'],
                $record['source_label'],
                $record['invoice_no'] ?? '-',
                $record['equipment_unit_code'] ?? '-',
                $record['description'] ?? '-',
                $record['created_by_name'],
                $signedAmount,
            ];
        }

        $rows[] = ['', '', '', '', '', '', '', '', ''];
        $rows[] = ['', '', '', '', '', '', '', 'Total Pemasukan', $this->report['summary']['total_income']];
        $rows[] = ['', '', '', '', '', '', '', 'Total Pengeluaran', -$this->report['summary']['total_expense']];
        $rows[] = ['', '', '', '', '', '', '', 'Laba / Rugi Bersih', $this->report['summary']['net_profit']];

        return $rows;
    }

    /**
     * @return array<int|string, array<string, mixed>>
     */
    public function styles(Worksheet $sheet): array
    {
        $lastRow = count($this->report['records']) + 5;

        return [
            1 => ['font' => ['bold' => true]],
            $lastRow => ['font' => ['bold' => true]],
        ];
    }
}
