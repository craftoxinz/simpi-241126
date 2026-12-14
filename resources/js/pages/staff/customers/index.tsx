import { Head, Link, router } from '@inertiajs/react';
import { EyeIcon, SearchIcon, UsersIcon, XIcon } from 'lucide-react';
import { useState } from 'react';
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
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { formatDate, formatRupiah } from '@/lib/format';
import {
    index as staffCustomersIndex,
    show as staffCustomerShow,
} from '@/routes/staff/customers';

interface StaffCustomerRow {
    id: number;
    name: string;
    email: string;
    phone_number: string | null;
    created_at: string | null;
    bookings_count: number;
    returned_bookings_count: number;
    active_bookings_count: number;
    completed_spend: number;
    last_booking_at: string | null;
}

interface Props {
    customers: PaginatedData<StaffCustomerRow>;
    filters: {
        search: string;
    };
}

export default function StaffCustomersIndex({ customers, filters }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [previousSearch, setPreviousSearch] = useState(filters.search);

    if (previousSearch !== filters.search) {
        setPreviousSearch(filters.search);
        setSearch(filters.search);
    }

    const visitSearch = (value: string): void => {
        router.get(
            staffCustomersIndex.url({
                query: {
                    search: value.trim() || undefined,
                },
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const debouncedSearch = useDebouncedCallback((value: string) => {
        visitSearch(value);
    }, 300);

    const handleSearchChange = (value: string): void => {
        setSearch(value);
        debouncedSearch.call(value);
    };

    const handleClearSearch = (): void => {
        debouncedSearch.cancel();
        setSearch('');
        visitSearch('');
    };

    return (
        <>
            <Head title="Pelanggan" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                            Pelanggan
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Daftar penyewa terdaftar beserta ringkasan riwayat
                            penyewaan.
                        </p>
                    </div>

                    <div className="relative w-full sm:w-72">
                        <SearchIcon className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            type="text"
                            value={search}
                            onChange={(e) => handleSearchChange(e.target.value)}
                            placeholder="Cari nama, email, WhatsApp..."
                            aria-label="Cari pelanggan"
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

                {customers.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-border py-12">
                        <Empty>
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <UsersIcon />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {filters.search
                                        ? 'Pelanggan tidak ditemukan'
                                        : 'Belum ada pelanggan'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {filters.search
                                        ? 'Coba kata kunci nama, email, atau nomor WhatsApp lain.'
                                        : 'Pelanggan yang mendaftar akan muncul di sini.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {filters.search && (
                                <EmptyContent>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={handleClearSearch}
                                    >
                                        Reset Pencarian
                                    </Button>
                                </EmptyContent>
                            )}
                        </Empty>
                    </div>
                ) : (
                    <div className="flex flex-col gap-4">
                        <div className="overflow-hidden rounded-lg border">
                            <Table>
                                <TableHeader className="bg-muted">
                                    <TableRow className="hover:bg-muted">
                                        <TableHead className="px-4 py-3">
                                            Pelanggan
                                        </TableHead>
                                        <TableHead className="px-4 py-3">
                                            WhatsApp
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-center">
                                            Total Pesanan
                                        </TableHead>
                                        <TableHead className="px-4 py-3 text-right">
                                            Total Sewa Selesai
                                        </TableHead>
                                        <TableHead className="px-4 py-3">
                                            Pesanan Terakhir
                                        </TableHead>
                                        <TableHead className="w-12 px-4 py-3 text-right">
                                            <span className="sr-only">
                                                Aksi
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {customers.data.map((customer) => (
                                        <TableRow key={customer.id}>
                                            <TableCell className="px-4 py-3.5">
                                                <div className="flex flex-col gap-0.5">
                                                    <div className="flex items-center gap-2">
                                                        <span className="font-medium text-foreground">
                                                            {customer.name}
                                                        </span>
                                                        {customer.returned_bookings_count >=
                                                            2 && (
                                                            <Badge
                                                                variant="secondary"
                                                                className="text-[10px]"
                                                            >
                                                                Pelanggan Tetap
                                                            </Badge>
                                                        )}
                                                    </div>
                                                    <span className="text-xs text-muted-foreground">
                                                        {customer.email}
                                                    </span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-sm tabular-nums">
                                                {customer.phone_number ?? '–'}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-center text-sm tabular-nums">
                                                {customer.bookings_count}
                                                {customer.active_bookings_count >
                                                    0 && (
                                                    <span className="ml-1.5 text-xs text-muted-foreground">
                                                        (
                                                        {
                                                            customer.active_bookings_count
                                                        }{' '}
                                                        aktif)
                                                    </span>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-right font-medium tabular-nums">
                                                {formatRupiah(
                                                    customer.completed_spend,
                                                )}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-sm text-muted-foreground">
                                                {customer.last_booking_at
                                                    ? formatDate(
                                                          customer.last_booking_at,
                                                      )
                                                    : '–'}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-right">
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    nativeButton={false}
                                                    title="Lihat Riwayat"
                                                    aria-label={`Lihat riwayat pelanggan ${customer.name}`}
                                                    render={
                                                        <Link
                                                            href={staffCustomerShow(
                                                                customer.id,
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
                        </div>

                        <DataTablePagination
                            pagination={customers}
                            itemLabel="pelanggan"
                            onPageChange={(url) => {
                                if (!url) {
                                    return;
                                }

                                router.get(
                                    url,
                                    {},
                                    {
                                        preserveState: true,
                                        preserveScroll: true,
                                    },
                                );
                            }}
                        />
                    </div>
                )}
            </div>
        </>
    );
}

StaffCustomersIndex.layout = {
    breadcrumbs: [
        {
            title: 'Operasional',
        },
        {
            title: 'Pelanggan',
            href: staffCustomersIndex(),
        },
    ],
};
