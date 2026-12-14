import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    BadgeCheckIcon,
    CalendarIcon,
    CheckCircle2Icon,
    CheckIcon,
    CircleCheckIcon,
    ClockIcon,
    CopyIcon,
    ExternalLinkIcon,
    FileTextIcon,
    IdCardIcon,
    MailIcon,
    PackageIcon,
    PhoneIcon,
    ReceiptTextIcon,
    ScanLineIcon,
    WalletIcon,
    XCircleIcon,
} from 'lucide-react';
import { useState } from 'react';
import {
    BookingStatusBadge,
    CancellationRequestStatusBadge,
    DownPaymentStatusBadge,
    PaymentStatusBadge,
} from '@/components/bookings/booking-status-badge';
import {
    StaffSettlementPanel,
    type StaffBookingChargeItem,
} from '@/components/bookings/staff-settlement-panel';
import type {
    BookingPaymentStatusValue,
    BookingStatusValue,
    CancellationRequestStatusValue,
    DownPaymentStatusValue,
} from '@/components/bookings/types';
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
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Label } from '@/components/ui/label';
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
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import {
    accept as acceptBooking,
    index as staffBookingsIndex,
    reject as rejectBooking,
    show as staffBookingShow,
} from '@/routes/staff/bookings';
import {
    approve as approveCancellation,
    reject as rejectCancellation,
} from '@/routes/staff/bookings/cancellation';
import {
    returnMethod as returnCollateral,
    store as recordCollateral,
} from '@/routes/staff/bookings/collateral';
import { index as staffScannerIndex } from '@/routes/staff/scanner';
import equipmentPlaceholder from '../../../../images/equipment-placeholder.svg';

interface StaffBookingDetail {
    id: number;
    invoice_no: string;
    start_date: string;
    end_date: string;
    duration_days: number;
    total_price: number;
    remaining_balance: number;
    status: BookingStatusValue;
    status_label: string;
    payment_status: BookingPaymentStatusValue;
    payment_status_label: string;
    expires_at: string;
    is_expired: boolean;
    is_overdue: boolean;
    late_days: number;
    charges_total: number;
    unpaid_charges_total: number;
    created_at: string | null;
    decided_at: string | null;
    decided_by_name: string | null;
    rejection_reason: string | null;
    handed_over_at: string | null;
    returned_at: string | null;
    settled_at: string | null;
    settled_by_name: string | null;
    notes: string | null;
    customer: {
        id: number;
        name: string;
        email: string;
        phone_number: string | null;
    };
    items: Array<{
        id: number;
        equipment_id: number;
        name: string;
        category_name: string | null;
        primary_photo_url: string | null;
        quantity: number;
        handed_over_count: number;
        returned_count: number;
        unit_price: number;
        subtotal: number;
    }>;
    collateral: {
        id: number;
        type: string;
        type_label: string;
        status: 'received' | 'returned';
        status_label: string;
        received_at: string;
        received_by_name: string;
        returned_at: string | null;
        returned_by_name: string | null;
    } | null;
    unit_fulfillments: Array<{
        unit_id: number;
        unit_code: string;
        handed_over_at: string;
        handed_over_by_name: string;
        returned_at: string | null;
        returned_by_name: string | null;
        return_condition_label: string | null;
    }>;
    charges: StaffBookingChargeItem[];
    down_payment: {
        id: number;
        amount: number;
        status: DownPaymentStatusValue;
        status_label: string;
        proof_url: string | null;
        is_pdf_proof: boolean;
        proof_uploaded_at: string | null;
        confirmed_at: string | null;
        confirmed_by_name: string | null;
        refunded_at: string | null;
    } | null;
    latest_cancellation_request: {
        id: number;
        reason: string;
        previous_status: BookingStatusValue;
        previous_status_label: string;
        status: CancellationRequestStatusValue;
        status_label: string;
        decision_note: string | null;
        decided_at: string | null;
        decided_by_name: string | null;
        created_at: string | null;
    } | null;
    can_decide: boolean;
    can_decide_cancellation: boolean;
    can_record_collateral_received: boolean;
    can_record_collateral_returned: boolean;
    can_scan_handover: boolean;
    can_scan_return: boolean;
    can_add_charge: boolean;
    can_settle: boolean;
}

interface Props {
    booking: StaffBookingDetail;
    chargeTypeOptions: Array<{ value: string; label: string }>;
}

export default function StaffBookingShow({
    booking,
    chargeTypeOptions,
}: Props) {
    const [acceptDialogOpen, setAcceptDialogOpen] = useState(false);
    const [accepting, setAccepting] = useState(false);
    const [processingCollateral, setProcessingCollateral] = useState(false);
    const [copiedPhone, setCopiedPhone] = useState(false);

    const [rejectDialogOpen, setRejectDialogOpen] = useState(false);
    const rejectForm = useForm({
        reason: '',
        dp_resolution: 'unpaid',
    });

    const [approveCancelDialogOpen, setApproveCancelDialogOpen] =
        useState(false);
    const approveCancelForm = useForm({
        dp_resolution: 'refunded',
        decision_note: '',
    });

    const [rejectCancelDialogOpen, setRejectCancelDialogOpen] = useState(false);
    const rejectCancelForm = useForm({
        decision_note: '',
    });

    const totalUnits = booking.items.reduce(
        (sum, item) => sum + item.quantity,
        0,
    );
    const dp = booking.down_payment;
    const cancellation = booking.latest_cancellation_request;
    const hasUploadedOrConfirmedDp =
        dp !== null &&
        (dp.status === 'confirmed' || dp.status === 'pending_verification');
    const customerInitial =
        booking.customer.name.trim().charAt(0).toUpperCase() || 'P';

    const handleCopyPhone = async (): Promise<void> => {
        if (!booking.customer.phone_number) {
            return;
        }

        try {
            await navigator.clipboard.writeText(booking.customer.phone_number);
            setCopiedPhone(true);
            window.setTimeout(() => setCopiedPhone(false), 2000);
        } catch {
            // Ignore clipboard errors on insecure contexts
        }
    };

    const handleAccept = (): void => {
        setAccepting(true);
        router.post(
            acceptBooking.url(booking.invoice_no),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setAccepting(false);
                    setAcceptDialogOpen(false);
                },
            },
        );
    };

    const handleRejectSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        rejectForm.post(rejectBooking.url(booking.invoice_no), {
            preserveScroll: true,
            onSuccess: () => {
                setRejectDialogOpen(false);
                rejectForm.reset();
            },
        });
    };

    const handleApproveCancelSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        approveCancelForm.post(approveCancellation.url(booking.invoice_no), {
            preserveScroll: true,
            onSuccess: () => {
                setApproveCancelDialogOpen(false);
                approveCancelForm.reset();
            },
        });
    };

    const handleRejectCancelSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        rejectCancelForm.post(rejectCancellation.url(booking.invoice_no), {
            preserveScroll: true,
            onSuccess: () => {
                setRejectCancelDialogOpen(false);
                rejectCancelForm.reset();
            },
        });
    };

    const handleRecordCollateral = (): void => {
        setProcessingCollateral(true);
        router.post(
            recordCollateral.url(booking.invoice_no),
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessingCollateral(false),
            },
        );
    };

    const handleReturnCollateral = (): void => {
        setProcessingCollateral(true);
        router.post(
            returnCollateral.url(booking.invoice_no),
            {},
            {
                preserveScroll: true,
                onFinish: () => setProcessingCollateral(false),
            },
        );
    };

    return (
        <>
            <Head title={`Pesanan ${booking.invoice_no}`} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
                    {/* Kolom Kiri: Identitas Pesanan, Penyewa, KTP, Pembatalan & Pelunasan */}
                    <div className="flex flex-col gap-4">
                        <Card>
                            <CardContent className="flex flex-col gap-4">
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <BookingStatusBadge
                                        status={booking.status}
                                        label={booking.status_label}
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
                                    {booking.status === 'returned' && (
                                        <PaymentStatusBadge
                                            status={booking.payment_status}
                                            label={booking.payment_status_label}
                                        />
                                    )}
                                </div>

                                <div className="flex flex-col gap-1">
                                    <h1 className="font-mono text-xl font-semibold tracking-tight text-foreground">
                                        {booking.invoice_no}
                                    </h1>
                                    {booking.created_at && (
                                        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                                            <ClockIcon className="size-3.5 shrink-0" />
                                            Dibuat{' '}
                                            {formatDateTime(booking.created_at)}
                                        </p>
                                    )}
                                </div>

                                {booking.can_scan_handover && (
                                    <Button
                                        className="w-full"
                                        nativeButton={false}
                                        render={
                                            <Link
                                                href={staffScannerIndex.url({
                                                    query: {
                                                        mode: 'handover',
                                                        booking:
                                                            booking.invoice_no,
                                                    },
                                                })}
                                            />
                                        }
                                    >
                                        <ScanLineIcon data-icon="inline-start" />
                                        Scan QR Serah Terima
                                    </Button>
                                )}

                                {booking.can_scan_return && (
                                    <Button
                                        className="w-full"
                                        variant="outline"
                                        nativeButton={false}
                                        render={
                                            <Link
                                                href={staffScannerIndex.url({
                                                    query: {
                                                        mode: 'return',
                                                    },
                                                })}
                                            />
                                        }
                                    >
                                        <ScanLineIcon data-icon="inline-start" />
                                        Scan QR Pengembalian
                                    </Button>
                                )}
                            </CardContent>
                        </Card>

                        <Card>
                            <CardContent className="flex flex-col gap-4">
                                <div className="flex items-center gap-3">
                                    <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-muted text-sm font-semibold text-foreground">
                                        {customerInitial}
                                    </div>
                                    <div className="min-w-0 flex-1">
                                        <p className="text-[11px] font-medium tracking-wider text-muted-foreground uppercase">
                                            Data Penyewa
                                        </p>
                                        <p className="truncate text-sm font-semibold text-foreground">
                                            {booking.customer.name}
                                        </p>
                                    </div>
                                </div>

                                <div className="flex flex-col gap-1.5 text-xs text-muted-foreground">
                                    <p className="inline-flex items-center gap-2 truncate">
                                        <MailIcon className="size-3.5 shrink-0" />
                                        <span className="truncate">
                                            {booking.customer.email}
                                        </span>
                                    </p>
                                    {booking.customer.phone_number && (
                                        <p className="inline-flex items-center gap-2 tabular-nums">
                                            <PhoneIcon className="size-3.5 shrink-0" />
                                            <span>
                                                {booking.customer.phone_number}
                                            </span>
                                        </p>
                                    )}
                                </div>

                                {booking.customer.phone_number && (
                                    <Button
                                        type="button"
                                        variant="secondary"
                                        size="sm"
                                        className="w-full"
                                        onClick={() => void handleCopyPhone()}
                                    >
                                        {copiedPhone ? (
                                            <>
                                                <CheckIcon data-icon="inline-start" />
                                                Nomor WA Disalin
                                            </>
                                        ) : (
                                            <>
                                                <CopyIcon data-icon="inline-start" />
                                                Salin WA
                                            </>
                                        )}
                                    </Button>
                                )}
                            </CardContent>
                        </Card>

                        {(booking.status === 'accepted' ||
                            booking.status === 'active' ||
                            booking.status === 'returned' ||
                            booking.collateral !== null) && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center justify-between gap-2">
                                        <CardTitle className="flex items-center gap-2 text-sm font-semibold">
                                            <IdCardIcon className="size-4 text-muted-foreground" />
                                            Jaminan KTP
                                        </CardTitle>
                                        {booking.collateral && (
                                            <Badge
                                                variant="outline"
                                                className="gap-1.5 px-2 py-0.5 text-muted-foreground"
                                            >
                                                <CircleCheckIcon className="size-3.5 text-emerald-500" />
                                                {
                                                    booking.collateral
                                                        .status_label
                                                }
                                            </Badge>
                                        )}
                                    </div>
                                </CardHeader>

                                <CardContent className="flex flex-col gap-3">
                                    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                                        {booking.collateral ? (
                                            <div className="flex flex-col gap-1">
                                                <p>
                                                    Diterima{' '}
                                                    {formatDateTime(
                                                        booking.collateral
                                                            .received_at,
                                                    )}{' '}
                                                    oleh{' '}
                                                    {
                                                        booking.collateral
                                                            .received_by_name
                                                    }
                                                </p>
                                                {booking.collateral
                                                    .returned_at && (
                                                    <p>
                                                        Dikembalikan{' '}
                                                        {formatDateTime(
                                                            booking.collateral
                                                                .returned_at,
                                                        )}
                                                        {booking.collateral
                                                            .returned_by_name
                                                            ? ` oleh ${booking.collateral.returned_by_name}`
                                                            : ''}
                                                    </p>
                                                )}
                                            </div>
                                        ) : (
                                            <p>
                                                Catat penerimaan KTP asli
                                                penyewa sebelum serah terima
                                                alat.
                                            </p>
                                        )}
                                    </div>

                                    {booking.can_record_collateral_received && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            className="w-full"
                                            disabled={processingCollateral}
                                            onClick={handleRecordCollateral}
                                        >
                                            <IdCardIcon data-icon="inline-start" />
                                            {processingCollateral
                                                ? 'Menyimpan...'
                                                : 'Catat KTP Diterima'}
                                        </Button>
                                    )}

                                    {booking.can_record_collateral_returned && (
                                        <Button
                                            type="button"
                                            size="sm"
                                            variant="outline"
                                            className="w-full"
                                            disabled={processingCollateral}
                                            onClick={handleReturnCollateral}
                                        >
                                            <IdCardIcon data-icon="inline-start" />
                                            {processingCollateral
                                                ? 'Menyimpan...'
                                                : 'Catat KTP Dikembalikan'}
                                        </Button>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {cancellation && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center justify-between gap-2">
                                        <CardTitle className="text-sm font-semibold">
                                            Pengajuan Pembatalan
                                        </CardTitle>
                                        <CancellationRequestStatusBadge
                                            status={cancellation.status}
                                            label={cancellation.status_label}
                                        />
                                    </div>
                                    <CardDescription>
                                        Status sebelumnya:{' '}
                                        {cancellation.previous_status_label}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent className="flex flex-col gap-3">
                                    <div className="flex flex-col gap-1">
                                        <span className="text-xs font-medium text-muted-foreground">
                                            Alasan Penyewa
                                        </span>
                                        <p className="text-sm whitespace-pre-line text-foreground">
                                            {cancellation.reason}
                                        </p>
                                    </div>

                                    {cancellation.decision_note && (
                                        <div className="flex flex-col gap-1">
                                            <span className="text-xs font-medium text-muted-foreground">
                                                Catatan Keputusan
                                            </span>
                                            <p className="text-sm whitespace-pre-line text-foreground">
                                                {cancellation.decision_note}
                                            </p>
                                        </div>
                                    )}

                                    {cancellation.decided_at && (
                                        <p className="text-xs text-muted-foreground">
                                            Diputuskan{' '}
                                            {formatDateTime(
                                                cancellation.decided_at,
                                            )}
                                            {cancellation.decided_by_name
                                                ? ` oleh ${cancellation.decided_by_name}`
                                                : ''}
                                        </p>
                                    )}

                                    {booking.can_decide_cancellation && (
                                        <div className="flex flex-col gap-2 pt-1">
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="destructive"
                                                onClick={() =>
                                                    setApproveCancelDialogOpen(
                                                        true,
                                                    )
                                                }
                                            >
                                                Setujui Pembatalan
                                            </Button>
                                            <Button
                                                type="button"
                                                size="sm"
                                                variant="outline"
                                                onClick={() =>
                                                    setRejectCancelDialogOpen(
                                                        true,
                                                    )
                                                }
                                            >
                                                Tolak Pengajuan
                                            </Button>
                                        </div>
                                    )}
                                </CardContent>
                            </Card>
                        )}

                        {(booking.status === 'active' ||
                            booking.status === 'returned' ||
                            booking.charges.length > 0) && (
                            <StaffSettlementPanel
                                invoiceNo={booking.invoice_no}
                                paymentStatus={booking.payment_status}
                                paymentStatusLabel={
                                    booking.payment_status_label
                                }
                                remainingBalance={booking.remaining_balance}
                                lateDays={booking.late_days}
                                settledAt={booking.settled_at}
                                settledByName={booking.settled_by_name}
                                charges={booking.charges}
                                unpaidChargesTotal={
                                    booking.unpaid_charges_total
                                }
                                unitOptions={booking.unit_fulfillments.map(
                                    (f) => ({
                                        unit_id: f.unit_id,
                                        unit_code: f.unit_code,
                                    }),
                                )}
                                chargeTypeOptions={chargeTypeOptions}
                                canAddCharge={booking.can_add_charge}
                                canSettle={booking.can_settle}
                            />
                        )}
                    </div>

                    {/* Kolom Kanan: 3 Kartu Metrik, Rincian Pesanan & Verifikasi DP */}
                    <div className="flex flex-col gap-6">
                        <div className="grid grid-cols-1 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs sm:grid-cols-3 dark:*:data-[slot=card]:bg-card">
                            <Card size="sm">
                                <CardContent className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span className="text-[11px] font-medium tracking-wider uppercase">
                                            Jadwal Sewa
                                        </span>
                                        <CalendarIcon className="size-4 shrink-0" />
                                    </div>
                                    <p className="text-base font-semibold text-foreground">
                                        {formatDate(booking.start_date)} –{' '}
                                        {formatDate(booking.end_date)}
                                    </p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {booking.duration_days} hari ·{' '}
                                        {totalUnits} unit alat
                                    </p>
                                </CardContent>
                            </Card>

                            <Card size="sm">
                                <CardContent className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span className="text-[11px] font-medium tracking-wider uppercase">
                                            Total Biaya Sewa
                                        </span>
                                        <ReceiptTextIcon className="size-4 shrink-0" />
                                    </div>
                                    <p className="text-lg font-semibold text-foreground tabular-nums">
                                        {formatRupiah(booking.total_price)}
                                    </p>
                                    <p className="text-xs text-muted-foreground tabular-nums">
                                        {dp
                                            ? `DP 50% ${dp.status_label.toLowerCase()} (${formatRupiah(dp.amount)})`
                                            : 'Termasuk DP 50%'}
                                    </p>
                                </CardContent>
                            </Card>

                            <Card size="sm">
                                <CardContent className="flex flex-col gap-1.5">
                                    <div className="flex items-center justify-between text-muted-foreground">
                                        <span className="text-[11px] font-medium tracking-wider uppercase">
                                            Sisa Pelunasan
                                        </span>
                                        <WalletIcon className="size-4 shrink-0" />
                                    </div>
                                    <p className="text-lg font-semibold text-foreground tabular-nums">
                                        {booking.payment_status === 'settled'
                                            ? 'Lunas'
                                            : formatRupiah(
                                                  booking.remaining_balance,
                                              )}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {booking.payment_status === 'settled'
                                            ? booking.settled_at
                                                ? `Dilunasi ${formatDateTime(booking.settled_at)}`
                                                : 'Pembayaran selesai'
                                            : 'Dibayar saat pengembalian alat'}
                                    </p>
                                </CardContent>
                            </Card>
                        </div>

                        <Card>
                            <CardHeader className="flex flex-row items-start justify-between gap-4">
                                <div className="flex flex-col gap-1">
                                    <CardTitle className="text-base">
                                        Rincian Pesanan
                                    </CardTitle>
                                    {booking.decided_at && (
                                        <CardDescription>
                                            {booking.status === 'rejected'
                                                ? 'Ditolak'
                                                : 'Diterima'}{' '}
                                            {formatDateTime(booking.decided_at)}
                                            {booking.decided_by_name
                                                ? ` oleh ${booking.decided_by_name}`
                                                : ''}
                                        </CardDescription>
                                    )}
                                </div>
                                <Badge
                                    variant="secondary"
                                    className="gap-1.5 px-2.5 py-1 text-xs tabular-nums"
                                >
                                    <PackageIcon className="size-3.5" />
                                    {totalUnits} Unit Alat
                                </Badge>
                            </CardHeader>

                            <CardContent className="flex flex-col gap-5">
                                <div className="overflow-x-auto border-y border-border">
                                    <Table>
                                        <TableHeader>
                                            <TableRow className="hover:bg-transparent">
                                                <TableHead className="pl-0">
                                                    Alat
                                                </TableHead>
                                                <TableHead className="w-16 text-center">
                                                    Qty
                                                </TableHead>
                                                <TableHead className="w-32 text-right">
                                                    Tarif / Hari
                                                </TableHead>
                                                <TableHead className="w-32 pr-0 text-right">
                                                    Subtotal
                                                </TableHead>
                                            </TableRow>
                                        </TableHeader>
                                        <TableBody>
                                            {booking.items.map((item) => (
                                                <TableRow key={item.id}>
                                                    <TableCell className="py-3.5 pl-0">
                                                        <div className="flex items-center gap-3">
                                                            <div className="size-11 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
                                                                <img
                                                                    src={
                                                                        item.primary_photo_url ??
                                                                        equipmentPlaceholder
                                                                    }
                                                                    alt={
                                                                        item.name
                                                                    }
                                                                    className="size-full object-cover"
                                                                />
                                                            </div>
                                                            <div className="flex flex-col">
                                                                <span className="font-medium text-foreground">
                                                                    {item.name}
                                                                </span>
                                                                <span className="text-xs text-muted-foreground">
                                                                    {item.category_name
                                                                        ? `${item.category_name} · `
                                                                        : ''}
                                                                    {
                                                                        booking.duration_days
                                                                    }{' '}
                                                                    hari
                                                                </span>
                                                            </div>
                                                        </div>
                                                    </TableCell>
                                                    <TableCell className="py-3.5 text-center font-medium tabular-nums">
                                                        {item.quantity}
                                                    </TableCell>
                                                    <TableCell className="py-3.5 text-right text-muted-foreground tabular-nums">
                                                        {formatRupiah(
                                                            item.unit_price,
                                                        )}
                                                    </TableCell>
                                                    <TableCell className="py-3.5 pr-0 text-right font-semibold text-foreground tabular-nums">
                                                        {formatRupiah(
                                                            item.subtotal,
                                                        )}
                                                    </TableCell>
                                                </TableRow>
                                            ))}
                                        </TableBody>
                                    </Table>
                                </div>

                                <div className="ml-auto flex w-full max-w-sm flex-col gap-2 text-sm">
                                    <div className="flex items-center justify-between">
                                        <span className="text-muted-foreground">
                                            Total Biaya Sewa
                                        </span>
                                        <span className="font-medium text-foreground tabular-nums">
                                            {formatRupiah(booking.total_price)}
                                        </span>
                                    </div>
                                    {dp && (
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">
                                                DP 50% ({dp.status_label})
                                            </span>
                                            <span className="text-muted-foreground tabular-nums">
                                                - {formatRupiah(dp.amount)}
                                            </span>
                                        </div>
                                    )}
                                    {booking.charges_total > 0 && (
                                        <div className="flex items-center justify-between">
                                            <span className="text-muted-foreground">
                                                Biaya Tambahan
                                            </span>
                                            <span className="font-medium text-foreground tabular-nums">
                                                {formatRupiah(
                                                    booking.charges_total,
                                                )}
                                            </span>
                                        </div>
                                    )}
                                    <div className="mt-1 flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
                                        <span className="font-medium text-foreground">
                                            Sisa Pelunasan
                                        </span>
                                        <span className="text-base font-semibold text-foreground tabular-nums">
                                            {formatRupiah(
                                                booking.remaining_balance,
                                            )}
                                        </span>
                                    </div>
                                </div>

                                {booking.notes && (
                                    <div className="flex flex-col gap-1 border-t border-border pt-4">
                                        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            Catatan Penyewa
                                        </span>
                                        <p className="text-sm whitespace-pre-line text-foreground">
                                            {booking.notes}
                                        </p>
                                    </div>
                                )}

                                {booking.rejection_reason && (
                                    <div className="flex flex-col gap-1 border-t border-border pt-4">
                                        <span className="text-xs font-medium tracking-wide text-destructive uppercase">
                                            Alasan Penolakan
                                        </span>
                                        <p className="text-sm whitespace-pre-line text-foreground">
                                            {booking.rejection_reason}
                                        </p>
                                    </div>
                                )}

                                {booking.unit_fulfillments.length > 0 && (
                                    <div className="flex flex-col gap-2 border-t border-border pt-4">
                                        <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                            Unit Fisik Diserahkan
                                        </span>
                                        <div className="flex flex-col gap-1.5">
                                            {booking.unit_fulfillments.map(
                                                (fulfillment) => (
                                                    <div
                                                        key={`${fulfillment.unit_id}-${fulfillment.handed_over_at}`}
                                                        className="flex flex-wrap items-center justify-between gap-2 text-sm"
                                                    >
                                                        <span className="font-mono font-medium text-foreground">
                                                            {
                                                                fulfillment.unit_code
                                                            }
                                                        </span>
                                                        {fulfillment.returned_at ? (
                                                            <Badge variant="secondary">
                                                                Kembali ·{' '}
                                                                {fulfillment.return_condition_label ??
                                                                    'Baik'}
                                                            </Badge>
                                                        ) : (
                                                            <Badge variant="outline">
                                                                Sedang Disewa
                                                            </Badge>
                                                        )}
                                                    </div>
                                                ),
                                            )}
                                        </div>
                                    </div>
                                )}
                            </CardContent>
                        </Card>

                        {dp && (
                            <Card>
                                <CardContent className="grid grid-cols-1 gap-5 sm:grid-cols-[minmax(0,1fr)_240px]">
                                    <div className="flex flex-col justify-between gap-4">
                                        <div className="flex flex-col gap-3">
                                            <div className="flex flex-wrap items-center justify-between gap-2">
                                                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                                                    <BadgeCheckIcon className="size-4 text-muted-foreground" />
                                                    <span>
                                                        Verifikasi DP 50%
                                                    </span>
                                                </div>
                                                <DownPaymentStatusBadge
                                                    status={dp.status}
                                                    label={dp.status_label}
                                                />
                                            </div>

                                            <div className="flex items-center justify-between rounded-lg border border-border bg-muted/30 px-4 py-3">
                                                <span className="text-xs text-muted-foreground">
                                                    Nominal
                                                </span>
                                                <span className="text-base font-semibold text-foreground tabular-nums">
                                                    {formatRupiah(dp.amount)}
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-2">
                                            <div className="flex flex-col gap-0.5 text-xs text-muted-foreground">
                                                {booking.status ===
                                                    'pending' && (
                                                    <p>
                                                        Batas konfirmasi{' '}
                                                        {formatDateTime(
                                                            booking.expires_at,
                                                        )}
                                                    </p>
                                                )}
                                                {dp.proof_uploaded_at && (
                                                    <p>
                                                        Diunggah{' '}
                                                        {formatDateTime(
                                                            dp.proof_uploaded_at,
                                                        )}
                                                    </p>
                                                )}
                                                {dp.confirmed_at && (
                                                    <p>
                                                        Dikonfirmasi{' '}
                                                        {formatDateTime(
                                                            dp.confirmed_at,
                                                        )}
                                                        {dp.confirmed_by_name
                                                            ? ` oleh ${dp.confirmed_by_name}`
                                                            : ''}
                                                    </p>
                                                )}
                                            </div>

                                            {booking.can_decide && (
                                                <div className="flex flex-wrap items-center gap-2 pt-1">
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        onClick={() =>
                                                            setAcceptDialogOpen(
                                                                true,
                                                            )
                                                        }
                                                    >
                                                        <CheckCircle2Icon data-icon="inline-start" />
                                                        Terima & Konfirmasi DP
                                                    </Button>
                                                    <Button
                                                        type="button"
                                                        size="sm"
                                                        variant="outline"
                                                        onClick={() =>
                                                            setRejectDialogOpen(
                                                                true,
                                                            )
                                                        }
                                                    >
                                                        <XCircleIcon data-icon="inline-start" />
                                                        Tolak Pesanan
                                                    </Button>
                                                </div>
                                            )}

                                            {booking.is_expired && (
                                                <p className="text-xs text-destructive">
                                                    Batas waktu konfirmasi telah
                                                    lewat. Pesanan tidak dapat
                                                    diterima.
                                                </p>
                                            )}
                                        </div>
                                    </div>

                                    <div className="flex items-stretch">
                                        {dp.proof_url ? (
                                            dp.is_pdf_proof ? (
                                                <div className="flex w-full items-center justify-center rounded-lg border border-border bg-muted/30 p-4">
                                                    <Button
                                                        variant="outline"
                                                        size="sm"
                                                        nativeButton={false}
                                                        render={
                                                            <a
                                                                href={
                                                                    dp.proof_url
                                                                }
                                                                target="_blank"
                                                                rel="noreferrer"
                                                            />
                                                        }
                                                    >
                                                        <FileTextIcon data-icon="inline-start" />
                                                        Buka Bukti (PDF)
                                                        <ExternalLinkIcon data-icon="inline-end" />
                                                    </Button>
                                                </div>
                                            ) : (
                                                <a
                                                    href={dp.proof_url}
                                                    target="_blank"
                                                    rel="noreferrer"
                                                    className="group relative block h-44 w-full overflow-hidden rounded-lg border border-border bg-muted"
                                                >
                                                    <img
                                                        src={dp.proof_url}
                                                        alt={`Bukti DP ${booking.invoice_no}`}
                                                        className="size-full object-cover"
                                                    />
                                                    <span className="absolute right-2 bottom-2 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium text-foreground shadow-sm">
                                                        Buka penuh
                                                        <ExternalLinkIcon className="size-3" />
                                                    </span>
                                                </a>
                                            )
                                        ) : (
                                            <div className="flex h-44 w-full items-center justify-center rounded-lg border border-dashed border-border bg-muted/20 p-4 text-center text-xs text-muted-foreground">
                                                Penyewa belum mengunggah bukti
                                                transfer DP.
                                            </div>
                                        )}
                                    </div>
                                </CardContent>
                            </Card>
                        )}
                    </div>
                </div>
            </div>

            {/* Dialog Konfirmasi Terima Pesanan */}
            <AlertDialog
                open={acceptDialogOpen}
                onOpenChange={setAcceptDialogOpen}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>
                            Terima Pesanan & Konfirmasi DP?
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            Status pesanan {booking.invoice_no} akan berubah
                            menjadi Diterima dan pemasukan DP sebesar{' '}
                            {dp ? formatRupiah(dp.amount) : '-'} akan dicatat
                            otomatis.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={accepting}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            disabled={accepting}
                            onClick={handleAccept}
                        >
                            {accepting ? 'Memproses...' : 'Ya, Terima Pesanan'}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>

            {/* Dialog Tolak Pesanan */}
            <Dialog open={rejectDialogOpen} onOpenChange={setRejectDialogOpen}>
                <DialogContent>
                    <form
                        onSubmit={handleRejectSubmit}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>Tolak Pesanan</DialogTitle>
                            <DialogDescription>
                                Stok alat akan dilepaskan otomatis. Masukkan
                                alasan penolakan untuk penyewa.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="reject-reason">
                                Alasan Penolakan
                            </Label>
                            <Textarea
                                id="reject-reason"
                                rows={3}
                                value={rejectForm.data.reason}
                                onChange={(e) =>
                                    rejectForm.setData('reason', e.target.value)
                                }
                                placeholder="Contoh: Bukti transfer tidak valid atau nominal tidak sesuai."
                            />
                            {rejectForm.errors.reason && (
                                <p className="text-xs text-destructive">
                                    {rejectForm.errors.reason}
                                </p>
                            )}
                        </div>

                        {dp?.status === 'pending_verification' && (
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="reject-dp-resolution">
                                    Status DP
                                </Label>
                                <Select
                                    value={rejectForm.data.dp_resolution}
                                    onValueChange={(value) => {
                                        if (value) {
                                            rejectForm.setData(
                                                'dp_resolution',
                                                value,
                                            );
                                        }
                                    }}
                                >
                                    <SelectTrigger id="reject-dp-resolution">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="unpaid">
                                                Belum Dibayar (bukti tidak
                                                valid)
                                            </SelectItem>
                                            <SelectItem value="refunded">
                                                Dikembalikan ke penyewa
                                            </SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRejectDialogOpen(false)}
                                disabled={rejectForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={rejectForm.processing}
                            >
                                {rejectForm.processing
                                    ? 'Memproses...'
                                    : 'Tolak Pesanan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Setujui Pembatalan */}
            <Dialog
                open={approveCancelDialogOpen}
                onOpenChange={setApproveCancelDialogOpen}
            >
                <DialogContent>
                    <form
                        onSubmit={handleApproveCancelSubmit}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>Setujui Pembatalan?</DialogTitle>
                            <DialogDescription>
                                Pesanan akan dibatalkan dan stok alat dilepaskan
                                kembali.
                            </DialogDescription>
                        </DialogHeader>

                        {hasUploadedOrConfirmedDp && (
                            <div className="flex flex-col gap-2">
                                <Label htmlFor="cancel-dp-resolution">
                                    Keputusan Status DP
                                </Label>
                                <Select
                                    value={approveCancelForm.data.dp_resolution}
                                    onValueChange={(value) => {
                                        if (value) {
                                            approveCancelForm.setData(
                                                'dp_resolution',
                                                value,
                                            );
                                        }
                                    }}
                                >
                                    <SelectTrigger id="cancel-dp-resolution">
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectGroup>
                                            <SelectItem value="refunded">
                                                DP Dikembalikan (refund)
                                            </SelectItem>
                                            <SelectItem value="forfeited">
                                                DP Hangus
                                            </SelectItem>
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                            </div>
                        )}

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="approve-cancel-note">
                                Catatan Keputusan (Opsional)
                            </Label>
                            <Textarea
                                id="approve-cancel-note"
                                rows={3}
                                value={approveCancelForm.data.decision_note}
                                onChange={(e) =>
                                    approveCancelForm.setData(
                                        'decision_note',
                                        e.target.value,
                                    )
                                }
                                placeholder="Catatan singkat untuk penyewa..."
                            />
                            {approveCancelForm.errors.decision_note && (
                                <p className="text-xs text-destructive">
                                    {approveCancelForm.errors.decision_note}
                                </p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() =>
                                    setApproveCancelDialogOpen(false)
                                }
                                disabled={approveCancelForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                variant="destructive"
                                disabled={approveCancelForm.processing}
                            >
                                {approveCancelForm.processing
                                    ? 'Memproses...'
                                    : 'Setujui Pembatalan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>

            {/* Dialog Tolak Pengajuan Pembatalan */}
            <Dialog
                open={rejectCancelDialogOpen}
                onOpenChange={setRejectCancelDialogOpen}
            >
                <DialogContent>
                    <form
                        onSubmit={handleRejectCancelSubmit}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>
                                Tolak Pengajuan Pembatalan?
                            </DialogTitle>
                            <DialogDescription>
                                Status pesanan akan dikembalikan ke{' '}
                                {cancellation?.previous_status_label ??
                                    'status sebelumnya'}
                                .
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="reject-cancel-note">
                                Catatan Keputusan (Opsional)
                            </Label>
                            <Textarea
                                id="reject-cancel-note"
                                rows={3}
                                value={rejectCancelForm.data.decision_note}
                                onChange={(e) =>
                                    rejectCancelForm.setData(
                                        'decision_note',
                                        e.target.value,
                                    )
                                }
                                placeholder="Jelaskan alasan penolakan pengajuan pembatalan..."
                            />
                            {rejectCancelForm.errors.decision_note && (
                                <p className="text-xs text-destructive">
                                    {rejectCancelForm.errors.decision_note}
                                </p>
                            )}
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setRejectCancelDialogOpen(false)}
                                disabled={rejectCancelForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={rejectCancelForm.processing}
                            >
                                {rejectCancelForm.processing
                                    ? 'Memproses...'
                                    : 'Tolak Pengajuan'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}

StaffBookingShow.layout = (props: Props) => ({
    breadcrumbs: [
        {
            title: 'Operasional',
        },
        {
            title: 'Pesanan',
            href: staffBookingsIndex(),
        },
        {
            title: props.booking.invoice_no,
            href: staffBookingShow(props.booking.invoice_no),
        },
    ],
});
