import { useForm } from '@inertiajs/react';
import {
    CheckIcon,
    CopyIcon,
    ExternalLinkIcon,
    FileTextIcon,
    LandmarkIcon,
    UploadCloudIcon,
} from 'lucide-react';
import { type FormEvent, useRef, useState } from 'react';
import { store as storeDownPaymentProof } from '@/actions/App/Http/Controllers/Customer/CustomerBookingDownPaymentController';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import { toast } from '@/components/ui/toast';
import { formatDateTime, formatRupiah } from '@/lib/format';
import { DownPaymentStatusBadge } from './booking-status-badge';
import type { CustomerBookingDetail, RentalConfigProps } from './types';

interface DownPaymentPanelProps {
    booking: CustomerBookingDetail;
    canUpload: boolean;
    payment: RentalConfigProps['payment'];
}

export function DownPaymentPanel({
    booking,
    canUpload,
    payment,
}: DownPaymentPanelProps) {
    const downPayment = booking.down_payment;
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [copiedField, setCopiedField] = useState<'account' | 'amount' | null>(
        null,
    );

    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm<{
            proof: File | null;
        }>({
            proof: null,
        });

    if (!downPayment) {
        return null;
    }

    const isClosedBooking =
        booking.status === 'cancelled' ||
        booking.status === 'expired' ||
        booking.status === 'rejected';

    if (isClosedBooking && downPayment.status === 'unpaid') {
        return null;
    }

    const showTransferInstructions =
        !isClosedBooking &&
        (downPayment.status === 'unpaid' ||
            downPayment.status === 'pending_verification');

    const panelDescription = (() => {
        if (booking.status === 'pending') {
            return booking.is_expired
                ? `Melewati batas bayar (${formatDateTime(booking.expires_at)}).`
                : `Bayar sebelum ${formatDateTime(booking.expires_at)}`;
        }

        if (showTransferInstructions) {
            return 'Transfer DP untuk mengonfirmasi pesanan.';
        }

        if (downPayment.status === 'confirmed') {
            return booking.payment_status === 'settled'
                ? 'DP terkonfirmasi dan biaya sewa lunas.'
                : 'DP terkonfirmasi oleh kasir.';
        }

        if (downPayment.status === 'refunded') {
            return 'Dana DP telah dikembalikan.';
        }

        if (downPayment.status === 'forfeited') {
            return 'Dana DP hangus sesuai kebijakan pembatalan.';
        }

        return 'Status pembayaran DP pesanan Anda.';
    })();

    const handleCopy = async (
        value: string,
        field: 'account' | 'amount',
        label: string,
    ): Promise<void> => {
        try {
            await navigator.clipboard.writeText(value);
            setCopiedField(field);
            toast.add({
                type: 'success',
                title: `${label} disalin ke papan klip.`,
            });
            window.setTimeout(() => {
                setCopiedField((current) =>
                    current === field ? null : current,
                );
            }, 2000);
        } catch {
            toast.add({
                type: 'error',
                title: `Gagal menyalin ${label.toLowerCase()}.`,
            });
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        post(storeDownPaymentProof.url(booking.invoice_no), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                reset('proof');
                clearErrors();

                if (fileInputRef.current) {
                    fileInputRef.current.value = '';
                }
            },
        });
    };

    return (
        <Card className="print:hidden">
            <CardHeader>
                <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-col gap-1">
                        <CardTitle className="text-base">
                            Pembayaran DP 50%
                        </CardTitle>
                        <CardDescription>{panelDescription}</CardDescription>
                    </div>
                    <DownPaymentStatusBadge
                        status={downPayment.status}
                        label={downPayment.status_label}
                    />
                </div>
            </CardHeader>

            <CardContent className="flex flex-col gap-5">
                {showTransferInstructions && (
                    <div className="flex flex-col gap-3 rounded-xl border border-border bg-muted/35 p-4">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                                <LandmarkIcon className="size-3.5" />
                                <span>{payment.bank_name}</span>
                            </div>
                            <span className="text-xs text-muted-foreground">
                                a.n. {payment.account_holder}
                            </span>
                        </div>

                        <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-base font-semibold tracking-wide text-foreground tabular-nums">
                                {payment.account_number}
                            </span>
                            <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                    void handleCopy(
                                        payment.account_number,
                                        'account',
                                        'Nomor rekening',
                                    )
                                }
                            >
                                {copiedField === 'account' ? (
                                    <CheckIcon data-icon="inline-start" />
                                ) : (
                                    <CopyIcon data-icon="inline-start" />
                                )}
                                Salin
                            </Button>
                        </div>

                        <Separator />

                        <div className="flex items-center justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                                <span className="text-xs text-muted-foreground">
                                    Nominal DP 50%
                                </span>
                                <span className="text-lg font-bold text-foreground tabular-nums">
                                    {formatRupiah(downPayment.amount)}
                                </span>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="xs"
                                onClick={() =>
                                    void handleCopy(
                                        String(Math.round(downPayment.amount)),
                                        'amount',
                                        'Nominal DP',
                                    )
                                }
                            >
                                {copiedField === 'amount' ? (
                                    <CheckIcon data-icon="inline-start" />
                                ) : (
                                    <CopyIcon data-icon="inline-start" />
                                )}
                                Salin
                            </Button>
                        </div>

                        <p className="text-xs leading-relaxed text-muted-foreground">
                            {payment.instructions}
                        </p>
                    </div>
                )}

                {downPayment.proof_url && (
                    <div className="flex flex-col gap-2.5">
                        <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-foreground">
                                Bukti Transfer Terunggah
                            </span>
                            {downPayment.proof_uploaded_at && (
                                <span className="text-xs text-muted-foreground">
                                    {formatDateTime(
                                        downPayment.proof_uploaded_at,
                                    )}
                                </span>
                            )}
                        </div>

                        {downPayment.is_pdf_proof ? (
                            <a
                                href={downPayment.proof_url}
                                target="_blank"
                                rel="noreferrer"
                                className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card p-3 text-sm font-medium text-foreground transition-colors hover:bg-muted/50"
                            >
                                <span className="flex items-center gap-2.5 truncate">
                                    <FileTextIcon className="size-4 shrink-0 text-muted-foreground" />
                                    <span className="truncate">
                                        Lihat Dokumen Bukti Transfer (PDF)
                                    </span>
                                </span>
                                <ExternalLinkIcon className="size-4 shrink-0 text-muted-foreground" />
                            </a>
                        ) : (
                            <a
                                href={downPayment.proof_url}
                                target="_blank"
                                rel="noreferrer"
                                className="group relative block overflow-hidden rounded-xl border border-border bg-muted/30"
                            >
                                <img
                                    src={downPayment.proof_url}
                                    alt={`Bukti transfer DP ${booking.invoice_no}`}
                                    className="max-h-60 w-full object-contain transition-transform duration-200 group-hover:scale-[1.01]"
                                />
                                <span className="absolute right-2.5 bottom-2.5 inline-flex items-center gap-1 rounded-md bg-background/90 px-2 py-1 text-xs font-medium text-foreground shadow-sm backdrop-blur-xs">
                                    <ExternalLinkIcon className="size-3" />
                                    Buka penuh
                                </span>
                            </a>
                        )}
                    </div>
                )}

                {canUpload && (
                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-4"
                    >
                        <FieldGroup>
                            <Field data-invalid={Boolean(errors.proof)}>
                                <FieldLabel htmlFor="dp-proof-input">
                                    {downPayment.proof_url
                                        ? 'Ganti Bukti Transfer DP'
                                        : 'Unggah Bukti Transfer DP'}
                                </FieldLabel>
                                <Input
                                    ref={fileInputRef}
                                    id="dp-proof-input"
                                    type="file"
                                    accept=".jpg,.jpeg,.png,.webp,.pdf"
                                    aria-invalid={Boolean(errors.proof)}
                                    onChange={(event) => {
                                        const file =
                                            event.target.files?.[0] ?? null;
                                        setData('proof', file);
                                        if (errors.proof) {
                                            clearErrors('proof');
                                        }
                                    }}
                                />
                                <FieldDescription>
                                    Format JPG, PNG, WebP, atau PDF (maks. 5
                                    MB).
                                </FieldDescription>
                                <FieldError>{errors.proof}</FieldError>
                            </Field>
                        </FieldGroup>

                        <Button
                            type="submit"
                            disabled={processing || !data.proof}
                            className="w-full"
                        >
                            {processing ? (
                                <Spinner data-icon="inline-start" />
                            ) : (
                                <UploadCloudIcon data-icon="inline-start" />
                            )}
                            {downPayment.proof_url
                                ? 'Perbarui Bukti Transfer'
                                : 'Unggah Bukti Transfer'}
                        </Button>
                    </form>
                )}

                {downPayment.status === 'confirmed' &&
                    downPayment.confirmed_at && (
                        <p className="text-xs text-muted-foreground">
                            DP terkonfirmasi pada{' '}
                            <span className="font-medium text-foreground">
                                {formatDateTime(downPayment.confirmed_at)}
                            </span>
                            .{' '}
                            {booking.payment_status === 'settled' ? (
                                <>
                                    Seluruh biaya sewa telah dilunasi
                                    {booking.settled_at
                                        ? ` pada ${formatDateTime(booking.settled_at)}`
                                        : ''}
                                    .
                                </>
                            ) : (
                                <>
                                    Sisa pelunasan sebesar{' '}
                                    <span className="font-semibold text-foreground tabular-nums">
                                        {formatRupiah(
                                            booking.remaining_balance,
                                        )}
                                    </span>{' '}
                                    dibayarkan saat pengambilan alat di lokasi.
                                </>
                            )}
                        </p>
                    )}

                {downPayment.status === 'refunded' && (
                    <p className="text-xs text-muted-foreground">
                        Dana DP sebesar{' '}
                        <span className="font-semibold text-foreground tabular-nums">
                            {formatRupiah(downPayment.amount)}
                        </span>{' '}
                        telah dikembalikan
                        {downPayment.refunded_at
                            ? ` pada ${formatDateTime(downPayment.refunded_at)}`
                            : ''}
                        .
                    </p>
                )}

                {downPayment.status === 'forfeited' && (
                    <p className="text-xs text-destructive">
                        Dana DP sebesar{' '}
                        <span className="font-semibold tabular-nums">
                            {formatRupiah(downPayment.amount)}
                        </span>{' '}
                        dinyatakan hangus sesuai kebijakan pembatalan toko.
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
