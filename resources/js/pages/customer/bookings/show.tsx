import { Head, Link } from '@inertiajs/react';
import {
    AlertCircleIcon,
    CalendarRangeIcon,
    ClockIcon,
    MapPinIcon,
    PhoneIcon,
    PrinterIcon,
    XCircleIcon,
} from 'lucide-react';
import { useState } from 'react';
import { show as catalogShow } from '@/actions/App/Http/Controllers/CatalogController';
import { index as customerBookingsIndex } from '@/actions/App/Http/Controllers/Customer/CustomerBookingController';
import {
    BookingStatusBadge,
    CancellationRequestStatusBadge,
    DownPaymentStatusBadge,
    PaymentStatusBadge,
} from '@/components/bookings/booking-status-badge';
import {
    RequestCancellationDialog,
    SelfCancelDialog,
} from '@/components/bookings/cancellation-dialogs';
import { DownPaymentPanel } from '@/components/bookings/down-payment-panel';
import { CustomerBookingReviewsCard } from '@/components/reviews/customer-booking-reviews-card';
import type {
    BookingCapabilities,
    CustomerBookingDetail,
    RentalConfigProps,
} from '@/components/bookings/types';
import BrandLogo from '@/components/brand-logo';
import { CatalogBreadcrumb } from '@/components/catalog/catalog-breadcrumb';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Separator } from '@/components/ui/separator';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

interface Props {
    booking: CustomerBookingDetail;
    capabilities: BookingCapabilities;
    rental: RentalConfigProps;
}

export default function CustomerBookingShow({
    booking,
    capabilities,
    rental,
}: Props) {
    const [selfCancelOpen, setSelfCancelOpen] = useState(false);
    const [requestCancelOpen, setRequestCancelOpen] = useState(false);

    const handlePrint = (): void => {
        window.print();
    };

    const totalUnits = booking.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
    );

    const isClosedBooking =
        booking.status === 'cancelled' ||
        booking.status === 'expired' ||
        booking.status === 'rejected';
    const isClosedWithoutDp =
        isClosedBooking && booking.down_payment?.status === 'unpaid';
    const isPrePickup =
        booking.status === 'pending' ||
        booking.status === 'accepted' ||
        booking.status === 'cancel_requested';

    const showPaymentBadge =
        !isClosedBooking &&
        (booking.payment_status === 'settled' ||
            booking.status === 'accepted' ||
            booking.status === 'active' ||
            booking.status === 'returned');
    const showDownPaymentBadge =
        booking.down_payment !== null &&
        !isClosedWithoutDp &&
        booking.status !== 'returned' &&
        booking.payment_status !== 'settled';
    const showDownPaymentPanel =
        booking.down_payment !== null && !isClosedWithoutDp;
    const canCancel =
        capabilities.can_self_cancel || capabilities.can_request_cancellation;
    const hasSidebar = showDownPaymentPanel;

    const lifecycleTimestamp = ((): { label: string; value: string } | null => {
        if (booking.returned_at) {
            return {
                label: 'Dikembalikan',
                value: formatDateTime(booking.returned_at),
            };
        }

        if (booking.handed_over_at) {
            return {
                label: 'Diambil',
                value: formatDateTime(booking.handed_over_at),
            };
        }

        if (booking.status === 'cancelled' && booking.decided_at) {
            return {
                label: 'Dibatalkan',
                value: formatDateTime(booking.decided_at),
            };
        }

        if (booking.status === 'rejected' && booking.decided_at) {
            return {
                label: 'Ditolak',
                value: formatDateTime(booking.decided_at),
            };
        }

        if (booking.status === 'expired') {
            return {
                label: 'Kedaluwarsa',
                value: formatDateTime(booking.expires_at),
            };
        }

        if (booking.status === 'accepted' && booking.decided_at) {
            return {
                label: 'Diterima',
                value: formatDateTime(booking.decided_at),
            };
        }

        return null;
    })();

    return (
        <>
            <Head title={`Invoice ${booking.invoice_no}`} />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 px-6 py-8 sm:py-10 lg:px-10 print:max-w-none print:px-0 print:py-0">
                <div className="flex flex-wrap items-center justify-between gap-3 print:hidden">
                    <CatalogBreadcrumb
                        items={[
                            { label: 'Beranda', href: home() },
                            {
                                label: 'Pesanan Saya',
                                href: customerBookingsIndex(),
                            },
                            { label: booking.invoice_no },
                        ]}
                    />

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={handlePrint}
                        >
                            <PrinterIcon data-icon="inline-start" />
                            Cetak PDF
                        </Button>

                        {capabilities.can_self_cancel && (
                            <Button
                                type="button"
                                variant="destructive"
                                size="sm"
                                onClick={() => setSelfCancelOpen(true)}
                            >
                                <XCircleIcon data-icon="inline-start" />
                                Batalkan Pesanan
                            </Button>
                        )}

                        {capabilities.can_request_cancellation && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => setRequestCancelOpen(true)}
                                className="border-destructive/40 text-destructive hover:bg-destructive/10 hover:text-destructive"
                            >
                                <XCircleIcon data-icon="inline-start" />
                                Ajukan Pembatalan
                            </Button>
                        )}
                    </div>
                </div>

                <div
                    className={cn(
                        'grid items-start gap-6 print:block',
                        hasSidebar &&
                            'lg:grid-cols-[minmax(0,1fr)_380px] lg:gap-8',
                    )}
                >
                    <Card className="print:border-none print:shadow-none">
                        <CardContent className="flex flex-col gap-6 p-6 sm:p-8 print:p-0">
                            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
                                <div className="flex flex-col gap-2">
                                    <BrandLogo />
                                    <div className="flex flex-col gap-1 text-xs text-muted-foreground">
                                        <span className="inline-flex items-center gap-1.5">
                                            <MapPinIcon className="size-3.5 shrink-0" />
                                            {rental.store.address}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <ClockIcon className="size-3.5 shrink-0" />
                                            {rental.store.operating_hours}
                                        </span>
                                        <span className="inline-flex items-center gap-1.5">
                                            <PhoneIcon className="size-3.5 shrink-0" />
                                            WhatsApp: {rental.store.whatsapp}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5 sm:items-end">
                                    <span className="text-xs font-medium tracking-wider text-muted-foreground uppercase">
                                        Invoice Konfirmasi Sewa
                                    </span>
                                    <h1 className="font-mono text-xl font-bold tracking-tight text-foreground sm:text-2xl">
                                        {booking.invoice_no}
                                    </h1>
                                    {booking.created_at && (
                                        <span className="text-xs text-muted-foreground">
                                            Dibuat{' '}
                                            {formatDateTime(booking.created_at)}
                                        </span>
                                    )}
                                    <div className="mt-1 flex flex-wrap items-center gap-1.5 sm:justify-end">
                                        <BookingStatusBadge
                                            status={booking.status}
                                            label={booking.status_label}
                                        />
                                        {showPaymentBadge && (
                                            <PaymentStatusBadge
                                                status={booking.payment_status}
                                                label={
                                                    booking.payment_status_label
                                                }
                                            />
                                        )}
                                        {showDownPaymentBadge &&
                                            booking.down_payment && (
                                                <DownPaymentStatusBadge
                                                    status={
                                                        booking.down_payment
                                                            .status
                                                    }
                                                    label={`DP: ${booking.down_payment.status_label}`}
                                                />
                                            )}
                                    </div>
                                </div>
                            </div>

                            <Separator />

                            {booking.status === 'rejected' &&
                                booking.rejection_reason && (
                                    <Alert variant="destructive">
                                        <AlertCircleIcon />
                                        <AlertTitle>Pesanan Ditolak</AlertTitle>
                                        <AlertDescription>
                                            {booking.rejection_reason}
                                        </AlertDescription>
                                    </Alert>
                                )}

                            {booking.latest_cancellation_request && (
                                <Alert>
                                    <AlertCircleIcon />
                                    <AlertTitle className="flex flex-wrap items-center gap-2">
                                        <span>Pengajuan Pembatalan</span>
                                        <CancellationRequestStatusBadge
                                            status={
                                                booking
                                                    .latest_cancellation_request
                                                    .status
                                            }
                                            label={
                                                booking
                                                    .latest_cancellation_request
                                                    .status_label
                                            }
                                        />
                                    </AlertTitle>
                                    <AlertDescription className="flex flex-col gap-1">
                                        <span>
                                            <strong>Alasan:</strong>{' '}
                                            {
                                                booking
                                                    .latest_cancellation_request
                                                    .reason
                                            }
                                        </span>
                                        {booking.latest_cancellation_request
                                            .decision_note && (
                                            <span>
                                                <strong>Catatan Staf:</strong>{' '}
                                                {
                                                    booking
                                                        .latest_cancellation_request
                                                        .decision_note
                                                }
                                            </span>
                                        )}
                                    </AlertDescription>
                                </Alert>
                            )}

                            <div className="grid gap-6 text-sm sm:grid-cols-2">
                                <div className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-muted-foreground uppercase">
                                        Data Penyewa
                                    </span>
                                    <span className="font-semibold text-foreground">
                                        {booking.customer.name}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {booking.customer.email}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        WA:{' '}
                                        {booking.customer.phone_number ?? '—'}
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <span className="text-xs font-medium text-muted-foreground uppercase">
                                        Jadwal Sewa
                                    </span>
                                    <span className="inline-flex items-center gap-1.5 font-semibold text-foreground">
                                        <CalendarRangeIcon className="size-4 text-muted-foreground" />
                                        {formatDate(booking.start_date)} –{' '}
                                        {formatDate(booking.end_date)}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        Durasi: {booking.duration_days} hari •{' '}
                                        {totalUnits} unit alat
                                    </span>
                                    {lifecycleTimestamp && (
                                        <span className="text-xs text-muted-foreground">
                                            {lifecycleTimestamp.label}:{' '}
                                            {lifecycleTimestamp.value}
                                        </span>
                                    )}
                                    {booking.settled_at && (
                                        <span className="text-xs text-muted-foreground">
                                            Pelunasan:{' '}
                                            {formatDateTime(booking.settled_at)}
                                        </span>
                                    )}
                                </div>
                            </div>

                            <div className="border-y border-border">
                                <Table>
                                    <TableHeader>
                                        <TableRow className="hover:bg-transparent">
                                            <TableHead className="pl-0">
                                                Alat
                                            </TableHead>
                                            <TableHead className="text-center">
                                                Qty
                                            </TableHead>
                                            <TableHead className="text-right">
                                                Tarif / Hari
                                            </TableHead>
                                            <TableHead className="text-center">
                                                Durasi
                                            </TableHead>
                                            <TableHead className="pr-0 text-right">
                                                Subtotal
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {booking.items.map((item) => (
                                            <TableRow key={item.id}>
                                                <TableCell className="py-3 pl-0">
                                                    <div className="flex flex-col">
                                                        <Link
                                                            href={catalogShow(
                                                                item.slug,
                                                            )}
                                                            className="font-medium text-foreground hover:underline print:no-underline"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                        {item.category_name && (
                                                            <span className="text-xs text-muted-foreground">
                                                                {
                                                                    item.category_name
                                                                }
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>
                                                <TableCell className="py-3 text-center tabular-nums">
                                                    {item.quantity}
                                                </TableCell>
                                                <TableCell className="py-3 text-right tabular-nums">
                                                    {formatRupiah(
                                                        item.unit_price,
                                                    )}
                                                </TableCell>
                                                <TableCell className="py-3 text-center tabular-nums">
                                                    {booking.duration_days} hari
                                                </TableCell>
                                                <TableCell className="py-3 pr-0 text-right font-semibold tabular-nums">
                                                    {formatRupiah(
                                                        item.subtotal,
                                                    )}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            </div>

                            <div className="flex flex-col gap-2 text-sm sm:ml-auto sm:w-72">
                                <div className="flex items-center justify-between">
                                    <span className="font-semibold text-foreground">
                                        Total Biaya Sewa
                                    </span>
                                    <span className="text-base font-bold text-foreground tabular-nums">
                                        {formatRupiah(booking.total_price)}
                                    </span>
                                </div>
                                {booking.down_payment && !isClosedWithoutDp && (
                                    <>
                                        <Separator />
                                        <div className="flex items-center justify-between text-muted-foreground">
                                            <span>DP 50%</span>
                                            <span className="font-semibold text-foreground tabular-nums">
                                                {formatRupiah(
                                                    booking.down_payment.amount,
                                                )}
                                            </span>
                                        </div>
                                        {booking.payment_status ===
                                        'settled' ? (
                                            <div className="flex items-center justify-between text-muted-foreground">
                                                <span>Pelunasan</span>
                                                <span className="font-semibold text-foreground">
                                                    {
                                                        booking.payment_status_label
                                                    }
                                                </span>
                                            </div>
                                        ) : isClosedBooking ? (
                                            <div className="flex items-center justify-between text-muted-foreground">
                                                <span>Status DP</span>
                                                <span className="font-semibold text-foreground">
                                                    {
                                                        booking.down_payment
                                                            .status_label
                                                    }
                                                </span>
                                            </div>
                                        ) : (
                                            <div className="flex items-center justify-between text-muted-foreground">
                                                <span>
                                                    Sisa Pelunasan di Lokasi
                                                </span>
                                                <span className="font-semibold text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        booking.remaining_balance,
                                                    )}
                                                </span>
                                            </div>
                                        )}
                                    </>
                                )}

                                {booking.charges.length > 0 && (
                                    <div className="mt-1 flex flex-col gap-1 border-t border-border pt-2">
                                        {booking.charges.map((charge) => (
                                            <div
                                                key={charge.id}
                                                className="flex items-center justify-between gap-4 text-muted-foreground"
                                            >
                                                <span>
                                                    {charge.type_label}
                                                    {charge.unit_code
                                                        ? ` (${charge.unit_code})`
                                                        : ''}
                                                    {charge.is_paid
                                                        ? ' · Lunas'
                                                        : ' · Belum Dibayar'}
                                                </span>
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        charge.amount,
                                                    )}
                                                </span>
                                            </div>
                                        ))}
                                        <div className="flex items-center justify-between border-t border-border pt-1.5 font-semibold text-foreground">
                                            <span>Total Akhir</span>
                                            <span className="tabular-nums">
                                                {formatRupiah(
                                                    booking.total_price +
                                                        booking.charges_total,
                                                )}
                                            </span>
                                        </div>
                                    </div>
                                )}
                            </div>

                            {booking.notes && (
                                <>
                                    <Separator />
                                    <div className="flex flex-col gap-1 text-sm">
                                        <span className="text-xs font-medium text-muted-foreground uppercase">
                                            Catatan Penyewa
                                        </span>
                                        <p className="whitespace-pre-line text-foreground">
                                            {booking.notes}
                                        </p>
                                    </div>
                                </>
                            )}

                            {(isPrePickup || canCancel) && (
                                <>
                                    <Separator />
                                    <div className="flex flex-col gap-1.5 text-xs leading-relaxed text-muted-foreground">
                                        {isPrePickup && (
                                            <p>
                                                * Wajib membawa{' '}
                                                <span className="font-medium text-foreground">
                                                    KTP asli
                                                </span>{' '}
                                                yang berlaku dan menunjukkan
                                                nomor invoice{' '}
                                                <span className="font-mono font-medium text-foreground">
                                                    {booking.invoice_no}
                                                </span>{' '}
                                                saat pengambilan alat di toko.
                                            </p>
                                        )}
                                        {canCancel && (
                                            <p>
                                                {capabilities.can_self_cancel ? (
                                                    <>
                                                        * Pembatalan mandiri
                                                        tersedia hingga{' '}
                                                        {booking.self_cancel_deadline ? (
                                                            <>
                                                                <span className="font-medium text-foreground">
                                                                    {formatDateTime(
                                                                        booking.self_cancel_deadline,
                                                                    )}
                                                                </span>{' '}
                                                                (6 jam)
                                                            </>
                                                        ) : (
                                                            '6 jam sejak pemesanan'
                                                        )}
                                                        ; setelahnya melalui
                                                        pengajuan ke
                                                        kasir/pemilik.
                                                    </>
                                                ) : (
                                                    <>
                                                        * Batas pembatalan
                                                        mandiri 6 jam telah
                                                        lewat; pembatalan
                                                        dilakukan melalui
                                                        pengajuan ke
                                                        kasir/pemilik.
                                                    </>
                                                )}
                                            </p>
                                        )}
                                    </div>
                                </>
                            )}
                        </CardContent>
                    </Card>

                    {hasSidebar && (
                        <div className="flex flex-col gap-5 print:hidden">
                            <DownPaymentPanel
                                booking={booking}
                                canUpload={
                                    capabilities.can_upload_down_payment_proof
                                }
                                payment={rental.payment}
                            />
                        </div>
                    )}
                </div>

                {booking.status === 'returned' && (
                    <CustomerBookingReviewsCard
                        invoiceNo={booking.invoice_no}
                        items={booking.items}
                    />
                )}
            </div>

            <SelfCancelDialog
                booking={booking}
                open={selfCancelOpen}
                onOpenChange={setSelfCancelOpen}
            />

            <RequestCancellationDialog
                booking={booking}
                open={requestCancelOpen}
                onOpenChange={setRequestCancelOpen}
            />
        </>
    );
}
