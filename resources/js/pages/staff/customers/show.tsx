import { Head, Link, router } from '@inertiajs/react';
import {
    CheckIcon,
    CircleCheckIcon,
    CopyIcon,
    EyeIcon,
    MailIcon,
    MessageCircleIcon,
    PhoneIcon,
    ReceiptTextIcon,
    TentIcon,
    WalletIcon,
} from 'lucide-react';
import { useState } from 'react';
import {
    BookingStatusBadge,
    PaymentStatusBadge,
} from '@/components/bookings/booking-status-badge';
import type {
    BookingPaymentStatusValue,
    BookingStatusValue,
} from '@/components/bookings/types';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatDate, formatRupiah } from '@/lib/format';
import { show as staffBookingShow } from '@/routes/staff/bookings';
import {
    index as staffCustomersIndex,
    show as staffCustomerShow,
} from '@/routes/staff/customers';

interface CustomerBookingRow {
    id: number;
    invoice_no: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    total_units: number;
    total_price: number;
    status: BookingStatusValue;
    status_label: string;
    payment_status: BookingPaymentStatusValue;
    payment_status_label: string;
    created_at: string | null;
}

interface Props {
    customer: {
        id: number;
        name: string;
        email: string;
        phone_number: string | null;
        created_at: string | null;
    };
    stats: {
        total_bookings: number;
        returned_bookings: number;
        active_bookings: number;
        completed_spend: number;
    };
    bookings: PaginatedData<CustomerBookingRow>;
}

function buildWhatsAppUrl(phoneNumber: string): string {
    const digits = phoneNumber.replace(/\D/g, '');
    const normalized = digits.startsWith('0')
        ? `62${digits.slice(1)}`
        : digits.startsWith('62')
          ? digits
          : `62${digits}`;

    return `https://wa.me/${normalized}`;
}

export default function StaffCustomerShow({
    customer,
    stats,
    bookings,
}: Props) {
    const [copiedPhone, setCopiedPhone] = useState(false);

    const customerInitial = customer.name.trim().charAt(0).toUpperCase() || 'P';
    const customerBadgeLabel =
        stats.returned_bookings >= 2
            ? 'Pelanggan Tetap'
            : stats.total_bookings > 0
              ? 'Pelanggan Aktif'
              : 'Pelanggan Baru';

    const handleCopyPhone = async (): Promise<void> => {
        if (!customer.phone_number) {
            return;
        }

        try {
            await navigator.clipboard.writeText(customer.phone_number);
            setCopiedPhone(true);
            window.setTimeout(() => setCopiedPhone(false), 2000);
        } catch {
            // Ignore clipboard errors on insecure contexts
        }
    };

    return (
        <>
            <Head title={`Pelanggan · ${customer.name}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-center gap-4">
                        <div className="flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-base font-semibold text-foreground">
                            {customerInitial}
                        </div>

                        <div className="flex min-w-0 flex-col gap-1">
                            <div className="flex flex-wrap items-center gap-2">
                                <h1 className="truncate text-xl font-semibold tracking-tight text-foreground">
                                    {customer.name}
                                </h1>
                                <Badge
                                    variant="outline"
                                    className="gap-1.5 rounded-full bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-muted-foreground"
                                >
                                    <span className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
                                    {customerBadgeLabel}
                                </Badge>
                            </div>

                            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1.5">
                                    <MailIcon className="size-3.5 shrink-0" />
                                    {customer.email}
                                </span>
                                {customer.phone_number && (
                                    <span className="inline-flex items-center gap-1.5 tabular-nums">
                                        <PhoneIcon className="size-3.5 shrink-0" />
                                        WA: {customer.phone_number}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>

                    {customer.phone_number && (
                        <div className="flex flex-wrap items-center gap-2">
                            <Button
                                type="button"
                                variant="secondary"
                                size="sm"
                                onClick={() => void handleCopyPhone()}
                            >
                                {copiedPhone ? (
                                    <>
                                        <CheckIcon data-icon="inline-start" />
                                        Disalin
                                    </>
                                ) : (
                                    <>
                                        <CopyIcon data-icon="inline-start" />
                                        Salin WA
                                    </>
                                )}
                            </Button>
                            <Button
                                size="sm"
                                nativeButton={false}
                                render={
                                    <a
                                        href={buildWhatsAppUrl(
                                            customer.phone_number,
                                        )}
                                        target="_blank"
                                        rel="noreferrer"
                                    />
                                }
                            >
                                <MessageCircleIcon data-icon="inline-start" />
                                Hubungi WA
                            </Button>
                        </div>
                    )}
                </div>

                <div className="grid grid-cols-2 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:grid-cols-4 dark:*:data-[slot=card]:bg-card">
                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Total Pesanan
                                </span>
                                <ReceiptTextIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {stats.total_bookings}
                            </span>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Sewa Selesai
                                </span>
                                <CircleCheckIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {stats.returned_bookings}
                            </span>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Sedang Disewa
                                </span>
                                <TentIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {stats.active_bookings}
                            </span>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Total Transaksi Selesai
                                </span>
                                <WalletIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {formatRupiah(stats.completed_spend)}
                            </span>
                        </CardContent>
                    </Card>
                </div>

                <div className="flex flex-col gap-4">
                    <h2 className="text-base font-semibold text-foreground">
                        Riwayat Pesanan
                    </h2>

                    {bookings.data.length === 0 ? (
                        <p className="rounded-lg border border-dashed border-border p-8 text-center text-sm text-muted-foreground">
                            Pelanggan ini belum pernah membuat pesanan.
                        </p>
                    ) : (
                        <>
                            <div className="overflow-hidden rounded-lg border">
                                <Table>
                                    <TableHeader className="bg-muted">
                                        <TableRow className="hover:bg-muted">
                                            <TableHead className="px-4 py-3">
                                                Invoice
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
                                                <TableCell className="px-4 py-3.5 font-mono text-sm font-medium">
                                                    {booking.invoice_no}
                                                </TableCell>
                                                <TableCell className="px-4 py-3.5">
                                                    <div className="flex flex-col">
                                                        <span className="text-sm">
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
                                                        {booking.status ===
                                                            'returned' && (
                                                            <PaymentStatusBadge
                                                                status={
                                                                    booking.payment_status
                                                                }
                                                                label={
                                                                    booking.payment_status_label
                                                                }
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
                            </div>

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
                                            preserveState: true,
                                            preserveScroll: true,
                                        },
                                    );
                                }}
                            />
                        </>
                    )}
                </div>
            </div>
        </>
    );
}

StaffCustomerShow.layout = (props: Props) => ({
    breadcrumbs: [
        {
            title: 'Operasional',
        },
        {
            title: 'Pelanggan',
            href: staffCustomersIndex(),
        },
        {
            title: props.customer.name,
            href: staffCustomerShow(props.customer.id),
        },
    ],
});
