<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="UTF-8">
    <title>Laporan Keuangan — {{ $report['period']['label'] }}</title>
    <style>
        body {
            font-family: DejaVu Sans, sans-serif;
            font-size: 11px;
            color: #18181b;
            margin: 0;
            padding: 20px;
        }
        .header {
            border-bottom: 1px solid #d4d4d8;
            padding-bottom: 12px;
            margin-bottom: 16px;
        }
        .header h1 {
            font-size: 18px;
            margin: 0 0 4px 0;
        }
        .header p {
            margin: 0;
            color: #52525b;
            font-size: 11px;
        }
        .summary-grid {
            width: 100%;
            border-collapse: separate;
            border-spacing: 8px 0;
            margin: 0 -8px 18px -8px;
        }
        .summary-card {
            border: 1px solid #e4e4e7;
            border-radius: 6px;
            padding: 10px 12px;
            background: #fafafa;
            width: 25%;
            vertical-align: top;
        }
        .summary-label {
            font-size: 10px;
            color: #71717a;
            margin-bottom: 4px;
        }
        .summary-value {
            font-size: 14px;
            font-weight: bold;
        }
        .section-title {
            font-size: 12px;
            font-weight: bold;
            margin: 16px 0 8px 0;
        }
        table.data {
            width: 100%;
            border-collapse: collapse;
            margin-bottom: 14px;
        }
        table.data th,
        table.data td {
            border: 1px solid #e4e4e7;
            padding: 6px 8px;
            text-align: left;
            vertical-align: top;
        }
        table.data th {
            background: #f4f4f5;
            font-weight: bold;
            font-size: 10px;
        }
        .text-right {
            text-align: right;
        }
        .text-income {
            color: #059669;
        }
        .text-expense {
            color: #e11d48;
        }
        .muted {
            color: #71717a;
            font-size: 10px;
        }
    </style>
</head>
<body>
    <div class="header">
        <h1>Laporan Keuangan — Buver Adventure</h1>
        <p>Periode: {{ $report['period']['label'] }} ({{ $report['period']['start_date'] }} s/d {{ $report['period']['end_date'] }}) · Dicetak: {{ now()->format('d/m/Y H:i') }}</p>
    </div>

    <table class="summary-grid">
        <tr>
            <td class="summary-card">
                <div class="summary-label">Total Pemasukan</div>
                <div class="summary-value text-income">Rp {{ number_format($report['summary']['total_income'], 0, ',', '.') }}</div>
                <div class="muted">{{ $report['summary']['income_count'] }} transaksi</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Total Pengeluaran</div>
                <div class="summary-value text-expense">Rp {{ number_format($report['summary']['total_expense'], 0, ',', '.') }}</div>
                <div class="muted">{{ $report['summary']['expense_count'] }} transaksi</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Laba / Rugi Bersih</div>
                <div class="summary-value {{ $report['summary']['net_profit'] < 0 ? 'text-expense' : '' }}">Rp {{ number_format($report['summary']['net_profit'], 0, ',', '.') }}</div>
                <div class="muted">{{ $report['summary']['transaction_count'] }} total transaksi</div>
            </td>
            <td class="summary-card">
                <div class="summary-label">Margin Bersih</div>
                <div class="summary-value">
                    {{ $report['summary']['profit_margin_percent'] !== null ? number_format($report['summary']['profit_margin_percent'], 1, ',', '.') . '%' : '—' }}
                </div>
                <div class="muted">Terhadap pemasukan</div>
            </td>
        </tr>
    </table>

    <div class="section-title">Rincian Transaksi ({{ count($report['records']) }})</div>
    <table class="data">
        <thead>
            <tr>
                <th style="width: 12%;">Tanggal</th>
                <th style="width: 18%;">Kategori</th>
                <th style="width: 12%;">Sumber</th>
                <th style="width: 38%;">Keterangan</th>
                <th class="text-right" style="width: 20%;">Nominal</th>
            </tr>
        </thead>
        <tbody>
            @forelse ($report['records'] as $record)
                <tr>
                    <td>{{ $record['transaction_date'] }}</td>
                    <td>{{ $record['category_label'] }}</td>
                    <td>{{ $record['source_label'] }}</td>
                    <td>
                        {{ $record['description'] ?? '-' }}
                        @if ($record['invoice_no'])
                            <div class="muted">Invoice: {{ $record['invoice_no'] }}</div>
                        @endif
                        @if ($record['equipment_unit_code'])
                            <div class="muted">Unit: {{ $record['equipment_unit_code'] }}</div>
                        @endif
                    </td>
                    <td class="text-right {{ $record['type'] === 'income' ? 'text-income' : 'text-expense' }}">
                        {{ $record['type'] === 'income' ? '+' : '-' }}Rp {{ number_format($record['amount'], 0, ',', '.') }}
                    </td>
                </tr>
            @empty
                <tr>
                    <td colspan="5" style="text-align: center; color: #71717a;">Tidak ada transaksi pada periode ini.</td>
                </tr>
            @endforelse
        </tbody>
    </table>
</body>
</html>
