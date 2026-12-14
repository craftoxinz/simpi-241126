import { router, useForm } from '@inertiajs/react';
import {
    CheckCircle2Icon,
    PlusIcon,
    ReceiptIcon,
    Trash2Icon,
} from 'lucide-react';
import { useState } from 'react';
import { PaymentStatusBadge } from '@/components/bookings/booking-status-badge';
import type { BookingPaymentStatusValue } from '@/components/bookings/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { formatDateTime, formatRupiah } from '@/lib/format';
import {
    destroy as deleteCharge,
    pay as payCharge,
    store as storeCharge,
} from '@/routes/staff/bookings/charges';
import { store as confirmSettlement } from '@/routes/staff/bookings/settlement';

export interface StaffBookingChargeItem {
    id: number;
    type: string;
    type_label: string;
    amount: number;
    description: string | null;
    unit_code: string | null;
    is_paid: boolean;
    paid_at: string | null;
    created_by_name: string;
}

interface Props {
    invoiceNo: string;
    paymentStatus: BookingPaymentStatusValue;
    paymentStatusLabel: string;
    remainingBalance: number;
    lateDays: number;
    settledAt: string | null;
    settledByName: string | null;
    charges: StaffBookingChargeItem[];
    unpaidChargesTotal: number;
    unitOptions: Array<{ unit_id: number; unit_code: string }>;
    chargeTypeOptions: Array<{ value: string; label: string }>;
    canAddCharge: boolean;
    canSettle: boolean;
}

export function StaffSettlementPanel({
    invoiceNo,
    paymentStatus,
    paymentStatusLabel,
    remainingBalance,
    lateDays,
    settledAt,
    settledByName,
    charges,
    unpaidChargesTotal,
    unitOptions,
    chargeTypeOptions,
    canAddCharge,
    canSettle,
}: Props) {
    const [chargeDialogOpen, setChargeDialogOpen] = useState(false);
    const [settling, setSettling] = useState(false);
    const [payUnpaidWithSettlement, setPayUnpaidWithSettlement] =
        useState(true);
    const [busyChargeId, setBusyChargeId] = useState<number | null>(null);

    const chargeForm = useForm({
        type: chargeTypeOptions[0]?.value ?? 'late_fee',
        amount: '',
        description: '',
        equipment_unit_id: '',
        mark_as_paid_now: false,
    });

    const handleAddCharge = (event: React.FormEvent): void => {
        event.preventDefault();
        chargeForm.post(storeCharge.url(invoiceNo), {
            preserveScroll: true,
            onSuccess: () => {
                setChargeDialogOpen(false);
                chargeForm.reset('amount', 'description', 'equipment_unit_id');
            },
        });
    };

    const handlePayCharge = (chargeId: number): void => {
        setBusyChargeId(chargeId);
        router.post(
            payCharge.url({ booking: invoiceNo, charge: chargeId }),
            {},
            {
                preserveScroll: true,
                onFinish: () => setBusyChargeId(null),
            },
        );
    };

    const handleDeleteCharge = (chargeId: number): void => {
        setBusyChargeId(chargeId);
        router.delete(
            deleteCharge.url({ booking: invoiceNo, charge: chargeId }),
            {
                preserveScroll: true,
                onFinish: () => setBusyChargeId(null),
            },
        );
    };

    const handleSettle = (): void => {
        setSettling(true);
        router.post(
            confirmSettlement.url(invoiceNo),
            {
                pay_unpaid_charges:
                    unpaidChargesTotal > 0 && payUnpaidWithSettlement,
            },
            {
                preserveScroll: true,
                onFinish: () => setSettling(false),
            },
        );
    };

    return (
        <>
            <Card>
                <CardHeader>
                    <div className="flex items-center justify-between gap-2">
                        <CardTitle className="flex items-center gap-1.5 text-base">
                            <ReceiptIcon className="size-4 text-muted-foreground" />
                            Pelunasan & Biaya Tambahan
                        </CardTitle>
                        <PaymentStatusBadge
                            status={paymentStatus}
                            label={paymentStatusLabel}
                        />
                    </div>
                    <CardDescription className="tabular-nums">
                        Sisa pelunasan: {formatRupiah(remainingBalance)}
                        {lateDays > 0 && ` · Terlambat ${lateDays} hari`}
                    </CardDescription>
                </CardHeader>

                <CardContent className="flex flex-col gap-4">
                    {settledAt && (
                        <p className="text-xs text-muted-foreground">
                            Dilunasi {formatDateTime(settledAt)}
                            {settledByName ? ` oleh ${settledByName}` : ''}
                        </p>
                    )}

                    {charges.length > 0 && (
                        <div className="flex flex-col gap-2 border-t border-border pt-3">
                            <span className="text-xs font-medium text-muted-foreground">
                                Denda & Ganti Rugi
                            </span>
                            {charges.map((charge) => (
                                <div
                                    key={charge.id}
                                    className="flex flex-col gap-1.5 rounded-lg border border-border p-2.5 text-xs"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex flex-col">
                                            <span className="font-medium text-foreground">
                                                {charge.type_label}
                                                {charge.unit_code
                                                    ? ` (${charge.unit_code})`
                                                    : ''}
                                            </span>
                                            {charge.description && (
                                                <span className="text-muted-foreground">
                                                    {charge.description}
                                                </span>
                                            )}
                                        </div>
                                        <span className="shrink-0 font-semibold text-foreground tabular-nums">
                                            {formatRupiah(charge.amount)}
                                        </span>
                                    </div>
                                    <div className="flex items-center justify-between gap-2">
                                        <Badge
                                            variant={
                                                charge.is_paid
                                                    ? 'secondary'
                                                    : 'outline'
                                            }
                                            className="text-[10px]"
                                        >
                                            {charge.is_paid
                                                ? 'Lunas'
                                                : 'Belum Dibayar'}
                                        </Badge>
                                        {!charge.is_paid && (
                                            <div className="flex items-center gap-1">
                                                <Button
                                                    type="button"
                                                    variant="outline"
                                                    size="sm"
                                                    className="h-6 px-2 text-xs"
                                                    disabled={
                                                        busyChargeId ===
                                                        charge.id
                                                    }
                                                    onClick={() =>
                                                        handlePayCharge(
                                                            charge.id,
                                                        )
                                                    }
                                                >
                                                    Konfirmasi Bayar
                                                </Button>
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="sm"
                                                    className="h-6 px-1.5 text-muted-foreground hover:text-destructive"
                                                    disabled={
                                                        busyChargeId ===
                                                        charge.id
                                                    }
                                                    onClick={() =>
                                                        handleDeleteCharge(
                                                            charge.id,
                                                        )
                                                    }
                                                    aria-label="Hapus biaya tambahan"
                                                >
                                                    <Trash2Icon className="size-3.5" />
                                                </Button>
                                            </div>
                                        )}
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}

                    {canAddCharge && (
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setChargeDialogOpen(true)}
                        >
                            <PlusIcon data-icon="inline-start" />
                            Catat Denda / Ganti Rugi
                        </Button>
                    )}

                    {canSettle && (
                        <div className="flex flex-col gap-3 border-t border-border pt-3">
                            {unpaidChargesTotal > 0 && (
                                <div className="flex items-center gap-2">
                                    <Checkbox
                                        id="pay-unpaid-charges"
                                        checked={payUnpaidWithSettlement}
                                        onCheckedChange={(checked) =>
                                            setPayUnpaidWithSettlement(
                                                checked === true,
                                            )
                                        }
                                    />
                                    <Label
                                        htmlFor="pay-unpaid-charges"
                                        className="text-xs font-normal"
                                    >
                                        Sekaligus lunasi biaya tambahan (
                                        {formatRupiah(unpaidChargesTotal)})
                                    </Label>
                                </div>
                            )}

                            <Button
                                type="button"
                                disabled={settling}
                                onClick={handleSettle}
                            >
                                <CheckCircle2Icon data-icon="inline-start" />
                                {settling
                                    ? 'Memproses...'
                                    : `Konfirmasi Pelunasan (${formatRupiah(
                                          remainingBalance +
                                              (payUnpaidWithSettlement
                                                  ? unpaidChargesTotal
                                                  : 0),
                                      )})`}
                            </Button>
                        </div>
                    )}
                </CardContent>
            </Card>

            <Dialog open={chargeDialogOpen} onOpenChange={setChargeDialogOpen}>
                <DialogContent>
                    <form
                        onSubmit={handleAddCharge}
                        className="flex flex-col gap-4"
                    >
                        <DialogHeader>
                            <DialogTitle>Catat Denda / Ganti Rugi</DialogTitle>
                            <DialogDescription>
                                Tambahkan biaya keterlambatan atau ganti rugi
                                kerusakan pada pesanan {invoiceNo}.
                            </DialogDescription>
                        </DialogHeader>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="charge-type">Jenis Biaya</Label>
                            <Select
                                value={chargeForm.data.type}
                                onValueChange={(value) => {
                                    if (value) {
                                        chargeForm.setData('type', value);
                                    }
                                }}
                            >
                                <SelectTrigger id="charge-type">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {chargeTypeOptions.map((opt) => (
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
                        </div>

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="charge-amount">Nominal (Rp)</Label>
                            <Input
                                id="charge-amount"
                                type="number"
                                min={1000}
                                step={1000}
                                value={chargeForm.data.amount}
                                onChange={(e) =>
                                    chargeForm.setData('amount', e.target.value)
                                }
                                placeholder="50000"
                            />
                            {chargeForm.errors.amount && (
                                <p className="text-xs text-destructive">
                                    {chargeForm.errors.amount}
                                </p>
                            )}
                        </div>

                        {chargeForm.data.type === 'damage_compensation' &&
                            unitOptions.length > 0 && (
                                <div className="flex flex-col gap-2">
                                    <Label htmlFor="charge-unit">
                                        Unit Terkait (Opsional)
                                    </Label>
                                    <Select
                                        value={
                                            chargeForm.data.equipment_unit_id ||
                                            'none'
                                        }
                                        onValueChange={(value) => {
                                            chargeForm.setData(
                                                'equipment_unit_id',
                                                !value || value === 'none'
                                                    ? ''
                                                    : value,
                                            );
                                        }}
                                    >
                                        <SelectTrigger id="charge-unit">
                                            <SelectValue placeholder="Pilih unit..." />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectItem value="none">
                                                    Tidak spesifik unit
                                                </SelectItem>
                                                {unitOptions.map((u) => (
                                                    <SelectItem
                                                        key={u.unit_id}
                                                        value={String(
                                                            u.unit_id,
                                                        )}
                                                    >
                                                        {u.unit_code}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                </div>
                            )}

                        <div className="flex flex-col gap-2">
                            <Label htmlFor="charge-description">
                                Keterangan (Opsional)
                            </Label>
                            <Textarea
                                id="charge-description"
                                rows={2}
                                value={chargeForm.data.description}
                                onChange={(e) =>
                                    chargeForm.setData(
                                        'description',
                                        e.target.value,
                                    )
                                }
                                placeholder="Contoh: Terlambat 1 hari / frame patah"
                            />
                        </div>

                        <div className="flex items-center gap-2">
                            <Checkbox
                                id="charge-paid-now"
                                checked={chargeForm.data.mark_as_paid_now}
                                onCheckedChange={(checked) =>
                                    chargeForm.setData(
                                        'mark_as_paid_now',
                                        checked === true,
                                    )
                                }
                            />
                            <Label
                                htmlFor="charge-paid-now"
                                className="text-sm font-normal"
                            >
                                Tandai sudah dibayar sekarang
                            </Label>
                        </div>

                        <DialogFooter>
                            <Button
                                type="button"
                                variant="outline"
                                onClick={() => setChargeDialogOpen(false)}
                                disabled={chargeForm.processing}
                            >
                                Batal
                            </Button>
                            <Button
                                type="submit"
                                disabled={chargeForm.processing}
                            >
                                {chargeForm.processing
                                    ? 'Menyimpan...'
                                    : 'Simpan Biaya'}
                            </Button>
                        </DialogFooter>
                    </form>
                </DialogContent>
            </Dialog>
        </>
    );
}
