import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowRightIcon,
    CalendarRangeIcon,
    PackageIcon,
    ReceiptTextIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import {
    index as customerBookingsIndex,
    show as customerBookingShow,
} from '@/actions/App/Http/Controllers/Customer/CustomerBookingController';
import {
    BookingStatusBadge,
    DownPaymentStatusBadge,
} from '@/components/bookings/booking-status-badge';
import type { CustomerBookingSummary } from '@/components/bookings/types';
import { CatalogBreadcrumb } from '@/components/catalog/catalog-breadcrumb';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Input } from '@/components/ui/input';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import equipmentPlaceholder from '../../../../images/equipment-placeholder.svg';

interface PaginatedBookings {
    data: CustomerBookingSummary[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    prev_page_url: string | null;
    next_page_url: string | null;
}

type StatusFilterKey =
    | 'all'
    | 'pending'
    | 'accepted'
    | 'active'
    | 'cancel_requested'
    | 'returned'
    | 'closed';

interface Props {
    bookings: PaginatedBookings;
    filters: {
        status: StatusFilterKey;
        search: string;
    };
    statusCounts: Record<StatusFilterKey, number>;
}

const STATUS_TABS: ReadonlyArray<{ key: StatusFilterKey; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'pending', label: 'Menunggu' },
    { key: 'accepted', label: 'Diterima' },
    { key: 'active', label: 'Sedang Disewa' },
    { key: 'cancel_requested', label: 'Pengajuan Batal' },
    { key: 'returned', label: 'Selesai' },
    { key: 'closed', label: 'Dibatalkan' },
];

const PARTIAL_RELOAD_PROPS = ['bookings', 'filters'];

function buildFilterUrl(
    nextStatus: StatusFilterKey,
    nextSearch: string,
): string {
    return customerBookingsIndex.url({
        query: {
            status: nextStatus === 'all' ? undefined : nextStatus,
            search: nextSearch.trim() || undefined,
        },
    });
}

export default function CustomerBookingsIndex({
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
    const visibleStatusTabs = STATUS_TABS.filter(
        (tab) =>
            tab.key !== 'cancel_requested' ||
            statusCounts.cancel_requested > 0 ||
            activeStatus === 'cancel_requested',
    );

    return (
        <>
            <Head title="Pesanan Saya" />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-8 sm:py-10 lg:px-10">
                <section className="flex flex-col gap-3">
                    <CatalogBreadcrumb
                        items={[
                            { label: 'Beranda', href: home() },
                            { label: 'Pesanan Saya' },
                        ]}
                    />
                    <div className="flex flex-col gap-2">
                        <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
                            Pesanan Saya
                        </h1>
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Pantau status sewa, pembayaran DP, dan invoice
                            pesanan Anda.
                        </p>
                    </div>
                </section>

                <div className="flex flex-col gap-4">
                    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                        <div className="overflow-x-auto pb-1">
                            <Tabs
                                value={activeStatus}
                                onValueChange={(value) => {
                                    visitWithFilters(
                                        value as StatusFilterKey,
                                        search,
                                    );
                                }}
                            >
                                <TabsList>
                                    {visibleStatusTabs.map((tab) => {
                                        const count = statusCounts[tab.key];

                                        return (
                                            <TabsTrigger
                                                key={tab.key}
                                                value={tab.key}
                                                className="gap-1.5 whitespace-nowrap"
                                                onMouseEnter={() =>
                                                    prefetchTab(tab.key)
                                                }
                                                onFocus={() =>
                                                    prefetchTab(tab.key)
                                                }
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

                        <div className="relative w-full lg:w-72">
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="text"
                                value={search}
                                onChange={(event) =>
                                    handleSearchChange(event.target.value)
                                }
                                placeholder="Cari nomor invoice (INV-...)"
                                aria-label="Cari nomor invoice"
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
                    </div>

                    <div
                        aria-busy={isNavigating}
                        className={cn(
                            'transition-opacity duration-150',
                            isNavigating && 'pointer-events-none opacity-60',
                        )}
                    >
                        {bookings.data.length === 0 ? (
                            <Card className="border-dashed">
                                <CardContent className="py-12">
                                    <Empty>
                                        <EmptyHeader>
                                            <EmptyMedia variant="icon">
                                                <ReceiptTextIcon />
                                            </EmptyMedia>
                                            <EmptyTitle>
                                                {hasActiveFilters
                                                    ? 'Tidak ada pesanan yang cocok'
                                                    : 'Belum ada pesanan'}
                                            </EmptyTitle>
                                            <EmptyDescription>
                                                {hasActiveFilters
                                                    ? 'Coba ubah filter status atau kata kunci nomor invoice yang Anda cari.'
                                                    : 'Anda belum pernah membuat pesanan sewa alat. Jelajahi katalog kami untuk mulai memesan.'}
                                            </EmptyDescription>
                                        </EmptyHeader>
                                        <EmptyContent>
                                            {hasActiveFilters ? (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    onClick={handleResetFilters}
                                                >
                                                    Reset Filter
                                                </Button>
                                            ) : (
                                                <Button
                                                    size="lg"
                                                    nativeButton={false}
                                                    render={
                                                        <Link
                                                            href={catalogIndex()}
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    Jelajahi Katalog
                                                </Button>
                                            )}
                                        </EmptyContent>
                                    </Empty>
                                </CardContent>
                            </Card>
                        ) : (
                            <div className="flex flex-col gap-4">
                                {bookings.data.map((booking) => {
                                    const additionalItemsCount = Math.max(
                                        0,
                                        booking.items_count - 1,
                                    );
                                    const bookingHref = customerBookingShow(
                                        booking.invoice_no,
                                    );
                                    const isClosedWithoutPayment =
                                        (booking.status === 'cancelled' ||
                                            booking.status === 'expired' ||
                                            booking.status === 'rejected') &&
                                        booking.down_payment?.status ===
                                            'unpaid';
                                    const shouldShowDownPayment =
                                        booking.down_payment !== null &&
                                        booking.status !== 'returned' &&
                                        !isClosedWithoutPayment;

                                    return (
                                        <Card
                                            key={booking.id}
                                            size="sm"
                                            className="overflow-hidden"
                                        >
                                            <CardHeader className="border-b">
                                                <div className="flex flex-wrap items-center justify-between gap-2">
                                                    <div className="flex flex-wrap items-center gap-2">
                                                        <span className="font-mono text-sm font-semibold text-foreground">
                                                            {booking.invoice_no}
                                                        </span>
                                                        {booking.created_at && (
                                                            <span className="text-xs text-muted-foreground">
                                                                · Dibuat{' '}
                                                                {formatDateTime(
                                                                    booking.created_at,
                                                                )}
                                                            </span>
                                                        )}
                                                    </div>

                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <BookingStatusBadge
                                                            status={
                                                                booking.status
                                                            }
                                                            label={
                                                                booking.status_label
                                                            }
                                                        />
                                                        {shouldShowDownPayment &&
                                                            booking.down_payment && (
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
                                                </div>
                                            </CardHeader>

                                            <CardContent>
                                                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                                                    <div className="flex items-start gap-4">
                                                        <div className="size-16 shrink-0 overflow-hidden rounded-xl border border-border bg-muted sm:size-20">
                                                            <img
                                                                src={
                                                                    booking.first_item_photo_url ??
                                                                    equipmentPlaceholder
                                                                }
                                                                alt={
                                                                    booking.first_item_name
                                                                }
                                                                className="size-full object-cover"
                                                            />
                                                        </div>

                                                        <div className="flex flex-col gap-1.5">
                                                            <div className="flex flex-wrap items-center gap-2">
                                                                <h2 className="text-sm font-semibold text-foreground sm:text-base">
                                                                    {
                                                                        booking.first_item_name
                                                                    }
                                                                </h2>
                                                                {additionalItemsCount >
                                                                    0 && (
                                                                    <span className="inline-flex items-center rounded-md bg-muted px-1.5 py-0.5 text-xs font-medium text-muted-foreground tabular-nums">
                                                                        +
                                                                        {
                                                                            additionalItemsCount
                                                                        }{' '}
                                                                        lainnya
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                                                <span className="inline-flex items-center gap-1">
                                                                    <CalendarRangeIcon className="size-3.5" />
                                                                    {formatDate(
                                                                        booking.start_date,
                                                                    )}{' '}
                                                                    –{' '}
                                                                    {formatDate(
                                                                        booking.end_date,
                                                                    )}{' '}
                                                                    (
                                                                    {
                                                                        booking.duration_days
                                                                    }{' '}
                                                                    hari)
                                                                </span>
                                                                <span className="inline-flex items-center gap-1 tabular-nums">
                                                                    <PackageIcon className="size-3.5" />
                                                                    {
                                                                        booking.total_units
                                                                    }{' '}
                                                                    unit
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <div className="flex flex-row items-center justify-between gap-4 border-t border-border pt-3 sm:flex-col sm:items-end sm:border-t-0 sm:pt-0">
                                                        <div className="flex flex-col sm:items-end">
                                                            <span className="text-xs text-muted-foreground">
                                                                Total Sewa
                                                            </span>
                                                            <span className="text-base font-bold text-foreground tabular-nums">
                                                                {formatRupiah(
                                                                    booking.total_price,
                                                                )}
                                                            </span>
                                                        </div>

                                                        <Button
                                                            variant="link"
                                                            size="sm"
                                                            nativeButton={false}
                                                            className="h-auto p-0 has-data-[icon=inline-end]:pr-0"
                                                            render={
                                                                <Link
                                                                    href={
                                                                        bookingHref
                                                                    }
                                                                    prefetch
                                                                />
                                                            }
                                                        >
                                                            Lihat Invoice
                                                            <ArrowRightIcon data-icon="inline-end" />
                                                        </Button>
                                                    </div>
                                                </div>
                                            </CardContent>
                                        </Card>
                                    );
                                })}

                                {bookings.last_page > 1 && (
                                    <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                                        <p className="text-xs text-muted-foreground tabular-nums">
                                            Menampilkan {bookings.from ?? 0}–
                                            {bookings.to ?? 0} dari{' '}
                                            {bookings.total} pesanan
                                        </p>

                                        <div className="flex items-center gap-2">
                                            {bookings.prev_page_url ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    nativeButton={false}
                                                    render={
                                                        <Link
                                                            href={
                                                                bookings.prev_page_url
                                                            }
                                                            only={
                                                                PARTIAL_RELOAD_PROPS
                                                            }
                                                            preserveState
                                                            preserveScroll
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    Sebelumnya
                                                </Button>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled
                                                >
                                                    Sebelumnya
                                                </Button>
                                            )}

                                            <span className="px-2 text-xs font-medium text-muted-foreground tabular-nums">
                                                Hal. {bookings.current_page} /{' '}
                                                {bookings.last_page}
                                            </span>

                                            {bookings.next_page_url ? (
                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    nativeButton={false}
                                                    render={
                                                        <Link
                                                            href={
                                                                bookings.next_page_url
                                                            }
                                                            only={
                                                                PARTIAL_RELOAD_PROPS
                                                            }
                                                            preserveState
                                                            preserveScroll
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    Berikutnya
                                                </Button>
                                            ) : (
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    disabled
                                                >
                                                    Berikutnya
                                                </Button>
                                            )}
                                        </div>
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                </div>
            </div>
        </>
    );
}
