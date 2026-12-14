import { router, useForm } from '@inertiajs/react';
import { type FormEvent, useState } from 'react';
import {
    cancel as cancelBooking,
    request as requestBookingCancellation,
} from '@/actions/App/Http/Controllers/Customer/CustomerBookingCancellationController';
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
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    Field,
    FieldDescription,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime } from '@/lib/format';
import type { CustomerBookingDetail } from './types';

export function SelfCancelDialog({
    booking,
    open,
    onOpenChange,
}: {
    booking: CustomerBookingDetail;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const [submitting, setSubmitting] = useState(false);

    const handleConfirm = (): void => {
        setSubmitting(true);
        router.post(
            cancelBooking.url(booking.invoice_no),
            {},
            {
                preserveScroll: true,
                onFinish: () => {
                    setSubmitting(false);
                    onOpenChange(false);
                },
            },
        );
    };

    const hasPaidDownPayment =
        booking.down_payment?.status === 'confirmed' ||
        booking.down_payment?.status === 'pending_verification';

    return (
        <AlertDialog open={open} onOpenChange={onOpenChange}>
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        Batalkan pesanan {booking.invoice_no}?
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        Pesanan masih berada dalam jendela pembatalan mandiri 6
                        jam
                        {booking.self_cancel_deadline
                            ? ` (hingga ${formatDateTime(booking.self_cancel_deadline)})`
                            : ''}
                        . Stok alat yang dipesan akan langsung dilepaskan dan
                        tindakan ini tidak dapat dibatalkan.
                        {hasPaidDownPayment
                            ? ' Karena Anda sudah mengirimkan DP, pengembalian dana DP akan diproses oleh kasir/pemilik.'
                            : ''}
                    </AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                    <AlertDialogCancel disabled={submitting}>
                        Kembali
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={submitting}
                        onClick={(event) => {
                            event.preventDefault();
                            handleConfirm();
                        }}
                    >
                        {submitting && <Spinner data-icon="inline-start" />}
                        Ya, Batalkan Pesanan
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}

export function RequestCancellationDialog({
    booking,
    open,
    onOpenChange,
}: {
    booking: CustomerBookingDetail;
    open: boolean;
    onOpenChange: (open: boolean) => void;
}) {
    const { data, setData, post, processing, errors, reset, clearErrors } =
        useForm({
            reason: '',
        });

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        post(requestBookingCancellation.url(booking.invoice_no), {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                clearErrors();
                onOpenChange(false);
            },
        });
    };

    const hasPaidDownPayment =
        booking.down_payment?.status === 'confirmed' ||
        booking.down_payment?.status === 'pending_verification';

    return (
        <Dialog
            open={open}
            onOpenChange={(nextOpen) => {
                if (!nextOpen) {
                    clearErrors();
                }

                onOpenChange(nextOpen);
            }}
        >
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle>Ajukan Pembatalan</DialogTitle>
                    <DialogDescription>
                        Pengajuan untuk {booking.invoice_no} akan ditinjau oleh
                        kasir/pemilik.
                        {hasPaidDownPayment
                            ? ' Status DP (dikembalikan atau hangus) mengikuti kebijakan toko.'
                            : ''}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="flex flex-col gap-5">
                    <FieldGroup>
                        <Field data-invalid={Boolean(errors.reason)}>
                            <FieldLabel htmlFor="cancellation-reason">
                                Alasan Pembatalan
                            </FieldLabel>
                            <Textarea
                                id="cancellation-reason"
                                rows={3}
                                value={data.reason}
                                aria-invalid={Boolean(errors.reason)}
                                placeholder="Tuliskan alasan pembatalan..."
                                onChange={(event) => {
                                    setData('reason', event.target.value);
                                    if (errors.reason) {
                                        clearErrors('reason');
                                    }
                                }}
                            />
                            <FieldDescription>
                                Minimal 10 karakter.
                            </FieldDescription>
                            <FieldError>{errors.reason}</FieldError>
                        </Field>
                    </FieldGroup>

                    <DialogFooter>
                        <DialogClose
                            render={
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={processing}
                                />
                            }
                        >
                            Batal
                        </DialogClose>
                        <Button
                            type="submit"
                            variant="destructive"
                            disabled={
                                processing || data.reason.trim().length < 10
                            }
                        >
                            {processing && <Spinner data-icon="inline-start" />}
                            Kirim Pengajuan
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
