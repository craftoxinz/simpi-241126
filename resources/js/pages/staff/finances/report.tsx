import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeftIcon,
    ArrowUpRightIcon,
    FileDownIcon,
    FileSpreadsheetIcon,
    PercentIcon,
    WalletIcon,
} from 'lucide-react';
import { useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatDate, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { show as staffBookingShow } from '@/routes/staff/bookings';
import { report as staffFinancesReport } from '@/routes/staff/finances';
import {
    exportExcel as exportFinancialReportExcel,
    exportPdf as exportFinancialReportPdf,
} from '@/routes/staff/finances/report';

type PeriodKey =
    | 'this_month'
    | 'last_month'
    | 'this_quarter'
    | 'this_year'
    | 'custom';

interface CategoryBreakdownRow {
    category: string;
    label: string;
    total: number;
    count: number;
    percentage: number;
}

interface TimelineRow {
    key: string;
    label: string;
    income: number;
    expense: number;
    net: number;
}

interface ReportRecordRow {
    id: number;
    transaction_date: string;
    type: 'income' | 'expense';
    type_label: string;
    category: string;
    category_label: string;
    source_label: string;
    invoice_no: string | null;
    equipment_unit_code: string | null;
    description: string | null;
    created_by_name: string;
    amount: number;
}

interface Props {
    report: {
        period: {
            key: PeriodKey;
            label: string;
            start_date: string;
            end_date: string;
        };
        summary: {
            total_income: number;
            total_expense: number;
            net_profit: number;
            profit_margin_percent: number | null;
            income_count: number;
            expense_count: number;
            transaction_count: number;
        };
        income_by_category: CategoryBreakdownRow[];
        expense_by_category: CategoryBreakdownRow[];
        timeline: TimelineRow[];
        records: ReportRecordRow[];
    };
    filters: {
        period: PeriodKey;
        start_date: string;
        end_date: string;
    };
}

const PERIOD_OPTIONS: Array<{ value: PeriodKey; label: string }> = [
    { value: 'this_month', label: 'Bulan Ini' },
    { value: 'last_month', label: 'Bulan Lalu' },
    { value: 'this_quarter', label: 'Kuartal Ini' },
    { value: 'this_year', label: 'Tahun Ini' },
    { value: 'custom', label: 'Rentang Kustom' },
];

export default function StaffFinancialReport({ report, filters }: Props) {
    const [period, setPeriod] = useState<PeriodKey>(filters.period);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);

    function buildQuery(
        nextPeriod: PeriodKey,
        nextStart: string,
        nextEnd: string,
    ): Record<string, string> {
        const query: Record<string, string> = {};

        if (nextPeriod !== 'this_month') {
            query.period = nextPeriod;
        }

        if (nextPeriod === 'custom') {
            if (nextStart) {
                query.start_date = nextStart;
            }
            if (nextEnd) {
                query.end_date = nextEnd;
            }
        }

        return query;
    }

    function navigatePeriod(
        nextPeriod: PeriodKey,
        nextStart: string,
        nextEnd: string,
    ): void {
        router.get(
            staffFinancesReport.url({
                query: buildQuery(nextPeriod, nextStart, nextEnd),
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    function handlePeriodChange(value: string | null): void {
        const nextPeriod = (value ?? 'this_month') as PeriodKey;
        setPeriod(nextPeriod);
        navigatePeriod(nextPeriod, startDate, endDate);
    }

    function handleDateRangeChange(nextStart: string, nextEnd: string): void {
        setStartDate(nextStart);
        setEndDate(nextEnd);
        navigatePeriod('custom', nextStart, nextEnd);
    }

    const exportQuery = buildQuery(period, startDate, endDate);
    const pdfHref = exportFinancialReportPdf.url({ query: exportQuery });
    const excelHref = exportFinancialReportExcel.url({ query: exportQuery });

    return (
        <>
            <Head title="Laporan Keuangan" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Laporan Keuangan
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Periode {report.period.label} (
                            {formatDate(report.period.start_date)} –{' '}
                            {formatDate(report.period.end_date)})
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            render={<a href={excelHref} />}
                            className="gap-1.5"
                        >
                            <FileSpreadsheetIcon className="size-4" />
                            Unduh Excel
                        </Button>
                        <Button
                            render={<a href={pdfHref} />}
                            className="gap-1.5"
                        >
                            <FileDownIcon className="size-4" />
                            Unduh PDF
                        </Button>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <Select
                        value={period}
                        onValueChange={handlePeriodChange}
                        items={PERIOD_OPTIONS}
                    >
                        <SelectTrigger className="w-44">
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                            <SelectGroup>
                                {PERIOD_OPTIONS.map((opt) => (
                                    <SelectItem
                                        key={opt.value}
                                        value={opt.value}
                                    >
                                        {opt.label}
                                    </SelectItem>
                                ))}
                            </SelectGroup>
                        </SelectContent>
                    </Select>

                    {period === 'custom' && (
                        <div className="flex items-center gap-1.5">
                            <Input
                                type="date"
                                value={startDate}
                                onChange={(e) =>
                                    handleDateRangeChange(
                                        e.target.value,
                                        endDate,
                                    )
                                }
                                className="w-36"
                                aria-label="Tanggal mulai"
                            />
                            <span className="text-xs text-muted-foreground">
                                –
                            </span>
                            <Input
                                type="date"
                                value={endDate}
                                onChange={(e) =>
                                    handleDateRangeChange(
                                        startDate,
                                        e.target.value,
                                    )
                                }
                                className="w-36"
                                aria-label="Tanggal selesai"
                            />
                        </div>
                    )}
                </div>

                <div className="grid gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs sm:grid-cols-2 lg:grid-cols-4 dark:*:data-[slot=card]:bg-card">
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Total Pemasukan</span>
                                <ArrowDownLeftIcon className="size-4 text-emerald-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {formatRupiah(report.summary.total_income)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {report.summary.income_count} transaksi
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Total Pengeluaran</span>
                                <ArrowUpRightIcon className="size-4 text-rose-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {formatRupiah(report.summary.total_expense)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {report.summary.expense_count} transaksi
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Laba / Rugi Bersih</span>
                                <WalletIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div
                                className={cn(
                                    'mt-2 text-2xl font-semibold tabular-nums',
                                    report.summary.net_profit < 0 &&
                                        'text-rose-600',
                                )}
                            >
                                {formatRupiah(report.summary.net_profit)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {report.summary.transaction_count} total
                                transaksi
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Margin Bersih</span>
                                <PercentIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {report.summary.profit_margin_percent !== null
                                    ? `${report.summary.profit_margin_percent.toFixed(1)}%`
                                    : '—'}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                Rasio laba terhadap pemasukan
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Pemasukan per Kategori
                            </CardTitle>
                            <CardDescription>
                                Proporsi sumber pemasukan pada periode terpilih.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {report.income_by_category.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada pemasukan pada periode ini.
                                </p>
                            ) : (
                                report.income_by_category.map((item) => (
                                    <div
                                        key={item.category}
                                        className="flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="font-medium">
                                                {item.label}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    ({item.count})
                                                </span>
                                            </span>
                                            <span className="font-medium tabular-nums">
                                                {formatRupiah(item.total)}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    ({item.percentage}%)
                                                </span>
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-emerald-500"
                                                style={{
                                                    width: `${Math.min(100, item.percentage)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Pengeluaran per Kategori
                            </CardTitle>
                            <CardDescription>
                                Distribusi biaya operasional dan perawatan alat.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-3">
                            {report.expense_by_category.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada pengeluaran pada periode ini.
                                </p>
                            ) : (
                                report.expense_by_category.map((item) => (
                                    <div
                                        key={item.category}
                                        className="flex flex-col gap-1.5"
                                    >
                                        <div className="flex items-center justify-between text-sm">
                                            <span className="font-medium">
                                                {item.label}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    ({item.count})
                                                </span>
                                            </span>
                                            <span className="font-medium tabular-nums">
                                                {formatRupiah(item.total)}{' '}
                                                <span className="font-normal text-muted-foreground">
                                                    ({item.percentage}%)
                                                </span>
                                            </span>
                                        </div>
                                        <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                            <div
                                                className="h-full rounded-full bg-rose-500"
                                                style={{
                                                    width: `${Math.min(100, item.percentage)}%`,
                                                }}
                                            />
                                        </div>
                                    </div>
                                ))
                            )}
                        </CardContent>
                    </Card>
                </div>

                {report.timeline.length > 0 && (
                    <div className="flex flex-col gap-3">
                        <h2 className="text-base font-semibold">
                            Ringkasan Arus Kas Berkala
                        </h2>
                        <div className="overflow-hidden rounded-lg border">
                            <Table>
                                <TableHeader className="bg-muted">
                                    <TableRow className="hover:bg-muted">
                                        <TableHead className="px-4 py-3">
                                            Periode
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-right">
                                            Pemasukan
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-right">
                                            Pengeluaran
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-right">
                                            Bersih
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {report.timeline.map((bucket) => (
                                        <TableRow key={bucket.key}>
                                            <TableCell className="px-4 py-3 font-medium">
                                                {bucket.label}
                                            </TableCell>
                                            <TableCell className="px-4 py-3 text-right text-emerald-600 tabular-nums dark:text-emerald-400">
                                                {formatRupiah(bucket.income)}
                                            </TableCell>
                                            <TableCell className="px-4 py-3 text-right text-rose-600 tabular-nums dark:text-rose-400">
                                                {formatRupiah(bucket.expense)}
                                            </TableCell>
                                            <TableCell
                                                className={cn(
                                                    'px-4 py-3 text-right font-medium tabular-nums',
                                                    bucket.net < 0 &&
                                                        'text-rose-600 dark:text-rose-400',
                                                )}
                                            >
                                                {formatRupiah(bucket.net)}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>
                    </div>
                )}

                <div className="flex flex-col gap-3">
                    <h2 className="text-base font-semibold">
                        Rincian Transaksi ({report.records.length})
                    </h2>
                    <div className="overflow-hidden rounded-lg border">
                        <Table>
                            <TableHeader className="bg-muted">
                                <TableRow className="hover:bg-muted">
                                    <TableHead className="px-4 py-3">
                                        Tanggal
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Kategori &amp; Keterangan
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Sumber
                                    </TableHead>
                                    <TableHead className="px-4 py-3 text-right">
                                        Nominal
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {report.records.length === 0 ? (
                                    <TableRow>
                                        <TableCell
                                            colSpan={4}
                                            className="px-4 py-8 text-center text-sm text-muted-foreground"
                                        >
                                            Tidak ada transaksi pada periode
                                            ini.
                                        </TableCell>
                                    </TableRow>
                                ) : (
                                    report.records.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="px-4 py-3.5 align-top whitespace-nowrap">
                                                {formatDate(
                                                    row.transaction_date,
                                                )}
                                            </TableCell>
                                            <TableCell className="max-w-md px-4 py-3.5 align-top whitespace-normal">
                                                <div className="flex flex-wrap items-center gap-2">
                                                    <span className="font-medium">
                                                        {row.category_label}
                                                    </span>
                                                    {row.invoice_no && (
                                                        <Link
                                                            href={staffBookingShow.url(
                                                                row.invoice_no,
                                                            )}
                                                            className="font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                                                        >
                                                            {row.invoice_no}
                                                        </Link>
                                                    )}
                                                    {row.equipment_unit_code && (
                                                        <span className="font-mono text-xs text-muted-foreground">
                                                            {
                                                                row.equipment_unit_code
                                                            }
                                                        </span>
                                                    )}
                                                </div>
                                                {row.description && (
                                                    <p className="mt-1 text-sm text-muted-foreground">
                                                        {row.description}
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 align-top whitespace-nowrap">
                                                <Badge
                                                    variant="outline"
                                                    className="font-normal text-muted-foreground"
                                                >
                                                    {row.source_label}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-right align-top font-medium whitespace-nowrap tabular-nums">
                                                <span
                                                    className={
                                                        row.type === 'income'
                                                            ? 'text-emerald-600 dark:text-emerald-400'
                                                            : 'text-rose-600 dark:text-rose-400'
                                                    }
                                                >
                                                    {row.type === 'income'
                                                        ? '+'
                                                        : '-'}
                                                    {formatRupiah(row.amount)}
                                                </span>
                                            </TableCell>
                                        </TableRow>
                                    ))
                                )}
                            </TableBody>
                        </Table>
                    </div>
                </div>
            </div>
        </>
    );
}

StaffFinancialReport.layout = {
    breadcrumbs: [
        { title: 'Keuangan', href: '#' },
        { title: 'Laporan Keuangan', href: staffFinancesReport.url() },
    ],
};
