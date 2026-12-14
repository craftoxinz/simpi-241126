import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeftIcon,
    ArrowUpRightIcon,
    ExternalLinkIcon,
    PencilIcon,
    PlusIcon,
    RotateCcwIcon,
    SearchIcon,
    Trash2Icon,
    WalletIcon,
    XIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import {
    type EditableFinancialRecord,
    FinancialRecordDialog,
    type SelectOption,
} from '@/components/finances/financial-record-dialog';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { formatDate, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { show as staffBookingShow } from '@/routes/staff/bookings';
import {
    destroy as destroyFinancialRecord,
    index as staffFinancesIndex,
} from '@/routes/staff/finances';

type TypeKey = 'all' | 'income' | 'expense';
type SourceKey = 'all' | 'automatic' | 'manual';
type PeriodKey =
    | 'this_month'
    | 'last_month'
    | 'last_30_days'
    | 'this_year'
    | 'all'
    | 'custom';

interface FinancialRecordRow {
    id: number;
    type: 'income' | 'expense';
    type_label: string;
    category: string;
    category_label: string;
    amount: number;
    transaction_date: string;
    description: string | null;
    is_automatic: boolean;
    invoice_no: string | null;
    equipment_unit_id: number | null;
    equipment_unit_code: string | null;
    equipment_name: string | null;
    created_by_name: string;
}

interface Props {
    records: PaginatedData<FinancialRecordRow>;
    summary: {
        total_income: number;
        total_expense: number;
        net_cashflow: number;
        income_count: number;
        expense_count: number;
    };
    counts: Record<TypeKey, number>;
    filters: {
        type: TypeKey;
        category: string;
        source: SourceKey;
        period: PeriodKey;
        start_date: string;
        end_date: string;
        search: string;
    };
    categoryOptions: {
        all: SelectOption[];
        income: SelectOption[];
        expense: SelectOption[];
    };
    unitOptions: SelectOption[];
}

const TYPE_TABS: ReadonlyArray<{ key: TypeKey; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'income', label: 'Pemasukan' },
    { key: 'expense', label: 'Pengeluaran' },
];

const PERIOD_OPTIONS: SelectOption[] = [
    { value: 'this_month', label: 'Bulan Ini' },
    { value: 'last_month', label: 'Bulan Lalu' },
    { value: 'last_30_days', label: '30 Hari Terakhir' },
    { value: 'this_year', label: 'Tahun Ini' },
    { value: 'all', label: 'Semua Waktu' },
    { value: 'custom', label: 'Rentang Kustom' },
];

const SOURCE_OPTIONS: SelectOption[] = [
    { value: 'all', label: 'Semua Sumber' },
    { value: 'automatic', label: 'Otomatis' },
    { value: 'manual', label: 'Manual' },
];

export default function StaffFinancesIndex({
    records,
    summary,
    counts,
    filters,
    categoryOptions,
    unitOptions,
}: Props) {
    const [activeType, setActiveType] = useState<TypeKey>(filters.type);
    const [selectedCategory, setSelectedCategory] = useState<string>(
        filters.category,
    );
    const [selectedSource, setSelectedSource] = useState<SourceKey>(
        filters.source,
    );
    const [selectedPeriod, setSelectedPeriod] = useState<PeriodKey>(
        filters.period,
    );
    const [startDate, setStartDate] = useState<string>(filters.start_date);
    const [endDate, setEndDate] = useState<string>(filters.end_date);
    const [searchQuery, setSearchQuery] = useState<string>(filters.search);
    const [isLoading, setIsLoading] = useState(false);

    const [dialogOpen, setDialogOpen] = useState(false);
    const [editingRecord, setEditingRecord] =
        useState<EditableFinancialRecord | null>(null);
    const [deletingRecord, setDeletingRecord] =
        useState<FinancialRecordRow | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    const requestIdRef = useRef(0);

    const activeCategoryFilterItems: SelectOption[] = [
        { value: 'all', label: 'Semua Kategori' },
        ...(activeType === 'income'
            ? categoryOptions.income
            : activeType === 'expense'
              ? categoryOptions.expense
              : categoryOptions.all),
    ];

    function buildQueryParams(next: {
        type: TypeKey;
        category: string;
        source: SourceKey;
        period: PeriodKey;
        startDate: string;
        endDate: string;
        search: string;
    }): Record<string, string> {
        const params: Record<string, string> = {};

        if (next.type !== 'all') {
            params.type = next.type;
        }

        if (next.category !== 'all') {
            params.category = next.category;
        }

        if (next.source !== 'all') {
            params.source = next.source;
        }

        if (next.period !== 'this_month') {
            params.period = next.period;
        }

        if (next.period === 'custom') {
            if (next.startDate) {
                params.start_date = next.startDate;
            }
            if (next.endDate) {
                params.end_date = next.endDate;
            }
        }

        if (next.search.trim() !== '') {
            params.search = next.search.trim();
        }

        return params;
    }

    function navigateWithFilters(next: {
        type: TypeKey;
        category: string;
        source: SourceKey;
        period: PeriodKey;
        startDate: string;
        endDate: string;
        search: string;
    }): void {
        const currentRequestId = ++requestIdRef.current;

        router.get(
            staffFinancesIndex.url({ query: buildQueryParams(next) }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['records', 'summary', 'counts', 'filters'],
                onStart: () => {
                    if (requestIdRef.current === currentRequestId) {
                        setIsLoading(true);
                    }
                },
                onFinish: () => {
                    if (requestIdRef.current === currentRequestId) {
                        setIsLoading(false);
                    }
                },
            },
        );
    }

    const debouncedSearch = useDebouncedCallback((value: string) => {
        navigateWithFilters({
            type: activeType,
            category: selectedCategory,
            source: selectedSource,
            period: selectedPeriod,
            startDate,
            endDate,
            search: value,
        });
    }, 300);

    function handleTypeChange(value: string): void {
        const nextType = value as TypeKey;
        const validCategories =
            nextType === 'income'
                ? categoryOptions.income
                : nextType === 'expense'
                  ? categoryOptions.expense
                  : categoryOptions.all;
        const nextCategory =
            selectedCategory !== 'all' &&
            !validCategories.some((opt) => opt.value === selectedCategory)
                ? 'all'
                : selectedCategory;

        setActiveType(nextType);
        setSelectedCategory(nextCategory);
        navigateWithFilters({
            type: nextType,
            category: nextCategory,
            source: selectedSource,
            period: selectedPeriod,
            startDate,
            endDate,
            search: searchQuery,
        });
    }

    function handleCategoryChange(value: string | null): void {
        const nextCategory = value ?? 'all';
        setSelectedCategory(nextCategory);
        navigateWithFilters({
            type: activeType,
            category: nextCategory,
            source: selectedSource,
            period: selectedPeriod,
            startDate,
            endDate,
            search: searchQuery,
        });
    }

    function handleSourceChange(value: string | null): void {
        const nextSource = (value ?? 'all') as SourceKey;
        setSelectedSource(nextSource);
        navigateWithFilters({
            type: activeType,
            category: selectedCategory,
            source: nextSource,
            period: selectedPeriod,
            startDate,
            endDate,
            search: searchQuery,
        });
    }

    function handlePeriodChange(value: string | null): void {
        const nextPeriod = (value ?? 'this_month') as PeriodKey;
        setSelectedPeriod(nextPeriod);
        navigateWithFilters({
            type: activeType,
            category: selectedCategory,
            source: selectedSource,
            period: nextPeriod,
            startDate,
            endDate,
            search: searchQuery,
        });
    }

    function handleDateRangeChange(nextStart: string, nextEnd: string): void {
        setStartDate(nextStart);
        setEndDate(nextEnd);
        navigateWithFilters({
            type: activeType,
            category: selectedCategory,
            source: selectedSource,
            period: 'custom',
            startDate: nextStart,
            endDate: nextEnd,
            search: searchQuery,
        });
    }

    function handleSearchChange(value: string): void {
        setSearchQuery(value);
        debouncedSearch.call(value);
    }

    function handleResetFilters(): void {
        setActiveType('all');
        setSelectedCategory('all');
        setSelectedSource('all');
        setSelectedPeriod('this_month');
        setStartDate('');
        setEndDate('');
        setSearchQuery('');
        navigateWithFilters({
            type: 'all',
            category: 'all',
            source: 'all',
            period: 'this_month',
            startDate: '',
            endDate: '',
            search: '',
        });
    }

    function openCreateDialog(): void {
        setEditingRecord(null);
        setDialogOpen(true);
    }

    function openEditDialog(row: FinancialRecordRow): void {
        setEditingRecord({
            id: row.id,
            type: row.type,
            category: row.category,
            amount: row.amount,
            transaction_date: row.transaction_date,
            description: row.description,
            equipment_unit_id: row.equipment_unit_id,
        });
        setDialogOpen(true);
    }

    function confirmDelete(): void {
        if (!deletingRecord) {
            return;
        }

        setIsDeleting(true);

        router.delete(destroyFinancialRecord.url(deletingRecord.id), {
            preserveScroll: true,
            onFinish: () => {
                setIsDeleting(false);
                setDeletingRecord(null);
            },
        });
    }

    const hasActiveFilters =
        activeType !== 'all' ||
        selectedCategory !== 'all' ||
        selectedSource !== 'all' ||
        selectedPeriod !== 'this_month' ||
        searchQuery.trim() !== '';

    return (
        <>
            <Head title="Buku Kas" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Buku Kas
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pantau arus kas otomatis dari penyewaan dan catat
                            transaksi manual toko.
                        </p>
                    </div>
                    <Button
                        type="button"
                        onClick={openCreateDialog}
                        className="gap-1.5"
                    >
                        <PlusIcon className="size-4" />
                        Catat Transaksi
                    </Button>
                </div>

                <div className="grid gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs sm:grid-cols-3 dark:*:data-[slot=card]:bg-card">
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Total Pemasukan</span>
                                <ArrowDownLeftIcon className="size-4 text-emerald-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {formatRupiah(summary.total_income)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {summary.income_count} transaksi pemasukan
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
                                {formatRupiah(summary.total_expense)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                {summary.expense_count} transaksi pengeluaran
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Arus Kas Bersih</span>
                                <WalletIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div
                                className={cn(
                                    'mt-2 text-2xl font-semibold tabular-nums',
                                    summary.net_cashflow < 0 && 'text-rose-600',
                                )}
                            >
                                {formatRupiah(summary.net_cashflow)}
                            </div>
                            <div className="mt-1 text-xs text-muted-foreground">
                                Selisih pemasukan &amp; pengeluaran
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-col gap-3">
                    <Tabs value={activeType} onValueChange={handleTypeChange}>
                        <TabsList>
                            {TYPE_TABS.map((tab) => (
                                <TabsTrigger key={tab.key} value={tab.key}>
                                    <span>{tab.label}</span>
                                    <Badge
                                        variant="secondary"
                                        className="ml-1.5 h-5 min-w-5 rounded-full px-1.5 text-[11px] tabular-nums"
                                    >
                                        {counts[tab.key]}
                                    </Badge>
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </Tabs>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-64">
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="text"
                                value={searchQuery}
                                onChange={(e) =>
                                    handleSearchChange(e.target.value)
                                }
                                placeholder="Cari keterangan, invoice, unit..."
                                className="pr-8 pl-8"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => handleSearchChange('')}
                                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                    aria-label="Hapus pencarian"
                                >
                                    <XIcon className="size-3.5" />
                                </button>
                            )}
                        </div>

                        <Select
                            value={selectedPeriod}
                            onValueChange={handlePeriodChange}
                            items={PERIOD_OPTIONS}
                        >
                            <SelectTrigger className="w-40">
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

                        {selectedPeriod === 'custom' && (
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

                        <Select
                            value={selectedCategory}
                            onValueChange={handleCategoryChange}
                            items={activeCategoryFilterItems}
                        >
                            <SelectTrigger className="w-48">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {activeCategoryFilterItems.map((opt) => (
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

                        <Select
                            value={selectedSource}
                            onValueChange={handleSourceChange}
                            items={SOURCE_OPTIONS}
                        >
                            <SelectTrigger className="w-36">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {SOURCE_OPTIONS.map((opt) => (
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

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleResetFilters}
                                className="gap-1.5 text-muted-foreground"
                            >
                                <RotateCcwIcon className="size-3.5" />
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                {records.data.length === 0 ? (
                    <Empty className="border">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <WalletIcon />
                            </EmptyMedia>
                            <EmptyTitle>Belum ada transaksi</EmptyTitle>
                            <EmptyDescription>
                                {hasActiveFilters
                                    ? 'Tidak ada catatan keuangan yang cocok dengan filter saat ini.'
                                    : 'Transaksi otomatis dari pesanan maupun catatan manual akan tampil di sini.'}
                            </EmptyDescription>
                        </EmptyHeader>
                        <EmptyContent>
                            {hasActiveFilters ? (
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleResetFilters}
                                >
                                    Reset Filter
                                </Button>
                            ) : (
                                <Button
                                    type="button"
                                    size="sm"
                                    onClick={openCreateDialog}
                                >
                                    Catat Transaksi
                                </Button>
                            )}
                        </EmptyContent>
                    </Empty>
                ) : (
                    <div
                        className={cn(
                            'flex flex-col gap-4 transition-opacity',
                            isLoading && 'opacity-60',
                        )}
                    >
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
                                        <TableHead className="w-24 px-4 py-3 text-right">
                                            <span className="sr-only">
                                                Aksi
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {records.data.map((row) => (
                                        <TableRow key={row.id}>
                                            <TableCell className="px-4 py-3.5 align-top whitespace-nowrap">
                                                <div className="font-medium">
                                                    {formatDate(
                                                        row.transaction_date,
                                                    )}
                                                </div>
                                                <div className="text-xs text-muted-foreground">
                                                    {row.created_by_name}
                                                </div>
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
                                                            {row.equipment_name
                                                                ? ` · ${row.equipment_name}`
                                                                : ''}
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
                                                    className="gap-1.5 font-normal text-muted-foreground"
                                                >
                                                    {row.type === 'income' ? (
                                                        <ArrowDownLeftIcon className="size-3.5 text-emerald-500" />
                                                    ) : (
                                                        <ArrowUpRightIcon className="size-3.5 text-rose-500" />
                                                    )}
                                                    {row.is_automatic
                                                        ? 'Otomatis'
                                                        : 'Manual'}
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
                                            <TableCell className="px-4 py-3.5 text-right align-top whitespace-nowrap">
                                                {row.is_automatic ? (
                                                    row.invoice_no ? (
                                                        <Button
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            render={
                                                                <Link
                                                                    href={staffBookingShow.url(
                                                                        row.invoice_no,
                                                                    )}
                                                                />
                                                            }
                                                            title="Lihat pesanan"
                                                            aria-label="Lihat pesanan"
                                                        >
                                                            <ExternalLinkIcon className="size-4" />
                                                        </Button>
                                                    ) : null
                                                ) : (
                                                    <div className="inline-flex items-center gap-1">
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            onClick={() =>
                                                                openEditDialog(
                                                                    row,
                                                                )
                                                            }
                                                            title="Ubah transaksi"
                                                            aria-label="Ubah transaksi"
                                                        >
                                                            <PencilIcon className="size-4" />
                                                        </Button>
                                                        <Button
                                                            type="button"
                                                            variant="ghost"
                                                            size="icon-sm"
                                                            onClick={() =>
                                                                setDeletingRecord(
                                                                    row,
                                                                )
                                                            }
                                                            title="Hapus transaksi"
                                                            aria-label="Hapus transaksi"
                                                        >
                                                            <Trash2Icon className="size-4 text-destructive" />
                                                        </Button>
                                                    </div>
                                                )}
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <DataTablePagination
                            pagination={records}
                            onPageChange={(url) => {
                                if (!url) {
                                    return;
                                }

                                router.visit(url, {
                                    preserveState: true,
                                    preserveScroll: true,
                                    only: [
                                        'records',
                                        'summary',
                                        'counts',
                                        'filters',
                                    ],
                                });
                            }}
                        />
                    </div>
                )}
            </div>

            <FinancialRecordDialog
                open={dialogOpen}
                onOpenChange={setDialogOpen}
                record={editingRecord}
                categoryOptions={{
                    income: categoryOptions.income,
                    expense: categoryOptions.expense,
                }}
                unitOptions={unitOptions}
            />

            <AlertDialog
                open={deletingRecord !== null}
                onOpenChange={(open) => {
                    if (!open && !isDeleting) {
                        setDeletingRecord(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Hapus transaksi ini?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Catatan manual{' '}
                            <span className="font-medium text-foreground">
                                {deletingRecord?.category_label}
                            </span>{' '}
                            sebesar{' '}
                            <span className="font-medium text-foreground">
                                {deletingRecord
                                    ? formatRupiah(deletingRecord.amount)
                                    : ''}
                            </span>{' '}
                            akan dihapus dari buku kas dan perhitungan laporan.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={isDeleting}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            onClick={confirmDelete}
                            disabled={isDeleting}
                            className="text-destructive-foreground bg-destructive hover:bg-destructive/90"
                        >
                            {isDeleting ? 'Menghapus...' : 'Hapus'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

StaffFinancesIndex.layout = {
    breadcrumbs: [
        { title: 'Keuangan', href: '#' },
        { title: 'Buku Kas', href: staffFinancesIndex.url() },
    ],
};
