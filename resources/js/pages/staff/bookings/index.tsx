import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    ClipboardListIcon,
    EyeIcon,
    RotateCcwIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
    BookingStatusBadge,
    DownPaymentStatusBadge,
} from '@/components/bookings/booking-status-badge';
import type {
    BookingPaymentStatusValue,
    BookingStatusValue,
    DownPaymentStatusValue,
} from '@/components/bookings/types';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import {
    index as staffBookingsIndex,
    show as staffBookingShow,
} from '@/routes/staff/bookings';

type StatusFilterKey =
    | 'all'
    | 'needs_action'
    | 'ongoing'
    | 'pending'
    | 'cancel_requested'
    | 'accepted'
    | 'active'
    | 'overdue'
    | 'returned'
    | 'closed';

type GroupTabKey = 'all' | 'needs_action' | 'ongoing' | 'returned' | 'closed';

interface StaffBookingRow {
    id: number;
    invoice_no: string;
    customer_name: string;
    customer_phone: string | null;
    start_date: string;
    end_date: string;
    duration_days: number;
    total_price: number;
    status: BookingStatusValue;
    status_label: string;
    payment_status: BookingPaymentStatusValue;
    payment_status_label: string;
    is_overdue: boolean;
    created_at: string | null;
    items_count: number;
    total_units: number;
    down_payment: {
        amount: number;
        status: DownPaymentStatusValue;
        status_label: string;
        has_proof: boolean;
    } | null;
}

interface Props {
    bookings: PaginatedData<StaffBookingRow>;
    filters: {
        status: StatusFilterKey;
        search: string;
    };
    statusCounts: Record<StatusFilterKey, number>;
}

const GROUP_TABS: ReadonlyArray<{ key: GroupTabKey; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'needs_action', label: 'Perlu Aksi' },
    { key: 'ongoing', label: 'Berjalan' },
    { key: 'returned', label: 'Selesai' },
    { key: 'closed', label: 'Ditutup' },
];

const SPECIFIC_STATUS_OPTIONS: ReadonlyArray<{
    value: StatusFilterKey;
    label: string;
}> = [
    { value: 'all', label: 'Semua Status' },
    { value: 'pending', label: 'Menunggu' },
    { value: 'cancel_requested', label: 'Pengajuan Batal' },
    { value: 'accepted', label: 'Diterima' },
    { value: 'active', label: 'Sedang Disewa' },
    { value: 'overdue', label: 'Terlambat' },
    { value: 'returned', label: 'Selesai' },
    { value: 'closed', label: 'Ditutup' },
];

function resolveGroupTab(status: StatusFilterKey): GroupTabKey {
    if (
        status === 'needs_action' ||
        status === 'pending' ||
        status === 'cancel_requested'
    ) {
        return 'needs_action';
    }

    if (
        status === 'ongoing' ||
        status === 'accepted' ||
        status === 'active' ||
        status === 'overdue'
    ) {
        return 'ongoing';
    }

    if (status === 'returned') {
        return 'returned';
    }

    if (status === 'closed') {
        return 'closed';
    }

    return 'all';
}

const PARTIAL_RELOAD_PROPS = ['bookings', 'filters'];

function buildFilterUrl(
    nextStatus: StatusFilterKey,
    nextSearch: string,
): string {
    return staffBookingsIndex.url({
        query: {
            status: nextStatus === 'all' ? undefined : nextStatus,
            search: nextSearch.trim() || undefined,
        },
    });
}

export default function StaffBookingsIndex({
    bookings,
    filters,
    statusCounts,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [previousSearch, setPreviousSearch] = useState(filters.search);
    const [activeStatus, setActiveStatus] = useState<StatusFilterKey>(
        filters.status,
    );
    const [previousStatus, setPreviousStatus] = useState<StatusFilterKey>(
        filters.status,
    );
    const [isNavigating, setIsNavigating] = useState(false);
    const pendingVisitsRef = useRef(0);

    if (previousSearch !== filters.search) {
        setPreviousSearch(filters.search);
        setSearch(filters.search);
    }

    if (previousStatus !== filters.status) {
        setPreviousStatus(filters.status);
        setActiveStatus(filters.status);
    }

    const visitWithFilters = (
        nextStatus: StatusFilterKey,
        nextSearch: string,
    ): void => {
        setActiveStatus(nextStatus);

        router.get(
            buildFilterUrl(nextStatus, nextSearch),
            {},
            {
                only: PARTIAL_RELOAD_PROPS,
                preserveState: true,
                preserveScroll: true,
                replace: true,
                onStart: () => {
                    pendingVisitsRef.current += 1;
                    setIsNavigating(true);
                },
                onError: () => {
                    setActiveStatus(filters.status);
                },
                onFinish: () => {
                    pendingVisitsRef.current = Math.max(
                        0,
                        pendingVisitsRef.current - 1,
                    );
                    if (pendingVisitsRef.current === 0) {
                        setIsNavigating(false);
                    }
                },
            },
        );
    };

    const prefetchTab = (nextStatus: StatusFilterKey): void => {
        if (nextStatus === activeStatus) {
            return;
        }

        router.prefetch(
            buildFilterUrl(nextStatus, search),
            {
                method: 'get',
                only: PARTIAL_RELOAD_PROPS,
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
            { cacheFor: '30s' },
        );
    };

    const debouncedSearch = useDebouncedCallback((value: string) => {
        visitWithFilters(activeStatus, value);
    }, 300);

    const handleSearchChange = (value: string): void => {
        setSearch(value);
        debouncedSearch.call(value);
    };

    const handleClearSearch = (): void => {
        debouncedSearch.cancel();
        setSearch('');
        visitWithFilters(activeStatus, '');
    };

    const handleResetFilters = (): void => {
        debouncedSearch.cancel();
        setSearch('');
        visitWithFilters('all', '');
    };

    const hasActiveFilters = activeStatus !== 'all' || filters.search !== '';
    const activeGroupTab = resolveGroupTab(activeStatus);
    const selectStatusValue: StatusFilterKey =
        activeStatus === 'needs_action' || activeStatus === 'ongoing'
            ? 'all'
            : activeStatus;

    return (
        <>
            <Head title="Pesanan" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                        Pesanan
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Kelola pesanan masuk, verifikasi bukti DP, dan keputusan
                        pembatalan penyewa.
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                    <div className="overflow-x-auto overflow-y-hidden">
                        <Tabs
                            value={activeGroupTab}
                            onValueChange={(value) => {
                                visitWithFilters(
                                    value as StatusFilterKey,
                                    search,
                                );
                            }}
                        >
                            <TabsList>
                                {GROUP_TABS.map((tab) => {
                                    const count = statusCounts[tab.key];

                                    return (
                                        <TabsTrigger
                                            key={tab.key}
                                            value={tab.key}
                                            className="gap-1.5 whitespace-nowrap"
                                            onMouseEnter={() =>
                                                prefetchTab(tab.key)
                                            }
                                            onFocus={() => prefetchTab(tab.key)}
                                        >
                                            <span>{tab.label}</span>
                                            {count > 0 && (
                                                <Badge
                                                    variant="secondary"
                                                    className="px-1.5 py-0 text-[10px] tabular-nums"
                                                >
                                                    {count}
                                                </Badge>
                                            )}
                                        </TabsTrigger>
                                    );
                                })}
                            </TabsList>
                        </Tabs>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-72">
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="text"
                                value={search}
                                onChange={(event) =>
                                    handleSearchChange(event.target.value)
                                }
                                placeholder="Cari invoice, nama, WhatsApp..."
                                aria-label="Cari pesanan"
                                className="pr-8 pl-9"
                            />
                            {search && (
                                <button
                                    type="button"
                                    onClick={handleClearSearch}
                                    aria-label="Hapus pencarian"
                                    className="absolute top-1/2 right-2.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                >
                                    <XIcon className="size-4" />
                                </button>
                            )}
                        </div>

                        <Select
                            items={SPECIFIC_STATUS_OPTIONS}
                            value={selectStatusValue}
                            onValueChange={(value) => {
                                if (!value) {
                                    return;
                                }
                                visitWithFilters(
                                    value as StatusFilterKey,
                                    search,
                                );
                            }}
                        >
                            <SelectTrigger className="w-44">
                                <SelectValue placeholder="Semua Status" />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {SPECIFIC_STATUS_OPTIONS.map((opt) => (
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
                            >
                                <RotateCcwIcon data-icon="inline-start" />
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                <div
                    aria-busy={isNavigating}
                    className={cn(
                        'transition-opacity duration-150',
                        isNavigating && 'pointer-events-none opacity-60',
                    )}
                >
                    <div className="flex flex-col gap-4">
                        <div className="overflow-hidden rounded-lg border">
                            {bookings.data.length === 0 ? (
                                <Empty className="border-0 py-14">
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <ClipboardListIcon />
                                        </EmptyMedia>
                                        <EmptyTitle>
                                            {hasActiveFilters
                                                ? 'Tidak ada pesanan yang cocok'
                                                : 'Belum ada pesanan'}
                                        </EmptyTitle>
                                        <EmptyDescription>
                                            {hasActiveFilters
                                                ? 'Coba ubah tab status atau kata kunci pencarian.'
                                                : 'Pesanan dari penyewa akan muncul di sini.'}
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    {hasActiveFilters && (
                                        <EmptyContent>
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={handleResetFilters}
                                            >
                                                Reset Filter
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            ) : (
                                <Table>
                                    <TableHeader className="bg-muted">
                                        <TableRow className="hover:bg-muted">
                                            <TableHead className="px-4 py-3">
                                                Invoice
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Penyewa
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Jadwal Sewa
                                            </TableHead>
                                            <TableHead className="px-4 py-3 text-right">
                                                Total
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Status
                                            </TableHead>
                                            <TableHead className="w-12 px-4 py-3 text-right">
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {bookings.data.map((booking) => (
                                            <TableRow key={booking.id}>
                                                <TableCell className="px-4 py-3.5">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="font-mono text-sm font-medium text-foreground">
                                                            {booking.invoice_no}
                                                        </span>
                                                        {booking.created_at && (
                                                            <span className="text-xs text-muted-foreground">
                                                                {formatDateTime(
                                                                    booking.created_at,
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-sm font-medium text-foreground">
                                                            {
                                                                booking.customer_name
                                                            }
                                                        </span>
                                                        {booking.customer_phone && (
                                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                                {
                                                                    booking.customer_phone
                                                                }
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <div className="flex flex-col gap-0.5">
                                                        <span className="text-sm text-foreground">
                                                            {formatDate(
                                                                booking.start_date,
                                                            )}{' '}
                                                            –{' '}
                                                            {formatDate(
                                                                booking.end_date,
                                                            )}
                                                        </span>
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            {
                                                                booking.duration_days
                                                            }{' '}
                                                            hari ·{' '}
                                                            {
                                                                booking.total_units
                                                            }{' '}
                                                            unit
                                                        </span>
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5 text-right font-medium tabular-nums">
                                                    {formatRupiah(
                                                        booking.total_price,
                                                    )}
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <BookingStatusBadge
                                                            status={
                                                                booking.status
                                                            }
                                                            label={
                                                                booking.status_label
                                                            }
                                                        />
                                                        {booking.is_overdue && (
                                                            <Badge
                                                                variant="destructive"
                                                                className="gap-1"
                                                            >
                                                                <AlertTriangleIcon className="size-3" />
                                                                Terlambat
                                                            </Badge>
                                                        )}
                                                        {booking.down_payment &&
                                                            booking.status ===
                                                                'pending' && (
                                                                <DownPaymentStatusBadge
                                                                    status={
                                                                        booking
                                                                            .down_payment
                                                                            .status
                                                                    }
                                                                    label={`DP: ${booking.down_payment.status_label}`}
                                                                />
                                                            )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5 text-right">
                                                    <Button
                                                        variant="ghost"
                                                        size="icon-sm"
                                                        nativeButton={false}
                                                        title="Lihat Detail"
                                                        aria-label={`Lihat detail pesanan ${booking.invoice_no}`}
                                                        render={
                                                            <Link
                                                                href={staffBookingShow(
                                                                    booking.invoice_no,
                                                                )}
                                                                prefetch
                                                            />
                                                        }
                                                    >
                                                        <EyeIcon className="size-4" />
                                                    </Button>
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </div>

                        {bookings.data.length > 0 && (
                            <DataTablePagination
                                pagination={bookings}
                                itemLabel="pesanan"
                                onPageChange={(url) => {
                                    if (!url) {
                                        return;
                                    }

                                    router.get(
                                        url,
                                        {},
                                        {
                                            only: PARTIAL_RELOAD_PROPS,
                                            preserveState: true,
                                            preserveScroll: true,
                                        },
                                    );
                                }}
                            />
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}

StaffBookingsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Operasional',
        },
        {
            title: 'Pesanan',
            href: staffBookingsIndex(),
        },
    ],
};
