import { Head, Link, useForm } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    CameraOffIcon,
    CheckCircle2Icon,
    CircleCheckIcon,
    InfoIcon,
    SearchIcon,
} from 'lucide-react';
import { useCallback, useState } from 'react';
import { QrCameraScanner } from '@/components/scanner/qr-camera-scanner';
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
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { formatDate } from '@/lib/format';
import { cn } from '@/lib/utils';
import { show as staffBookingShow } from '@/routes/staff/bookings';
import {
    handover as scannerHandover,
    index as staffScannerIndex,
    lookup as scannerLookup,
    returnMethod as scannerReturn,
} from '@/routes/staff/scanner';
import equipmentPlaceholder from '../../../../images/equipment-placeholder.svg';

type ScannerMode = 'handover' | 'return';

interface HandoverBookingOption {
    id: number;
    invoice_no: string;
    customer_name: string;
    start_date: string;
    end_date: string;
    status: string;
    status_label: string;
    total_required: number;
    total_handed_over: number;
    items: Array<{
        id: number;
        equipment_id: number;
        name: string;
        category_name: string | null;
        primary_photo_url: string | null;
        quantity: number;
        handed_over_count: number;
        handed_over_unit_codes: string[];
    }>;
}

interface LookupUnit {
    id: number;
    unit_code: string;
    equipment_id: number;
    equipment_name: string;
    category_name: string;
    status: string;
    status_label: string;
    unit_condition: string;
    unit_condition_label: string;
    can_handover: boolean;
    handover_block_reason: string | null;
    can_return: boolean;
    active_booking: {
        id: number;
        invoice_no: string;
        customer_name: string;
        start_date: string;
        end_date: string;
        is_overdue: boolean;
    } | null;
}

interface SelectableUnitOption {
    unit_code: string;
    equipment_id: number;
    equipment_name: string;
    status: string;
}

interface Props {
    initialMode: ScannerMode;
    initialBookingInvoice: string;
    handoverBookings: HandoverBookingOption[];
    selectableUnits: SelectableUnitOption[];
    conditionOptions: Array<{ value: string; label: string }>;
}

export default function StaffQrScannerIndex({
    initialMode,
    initialBookingInvoice,
    handoverBookings,
    selectableUnits,
    conditionOptions,
}: Props) {
    const [mode, setMode] = useState<ScannerMode>(initialMode);
    const [cameraActive, setCameraActive] = useState(false);
    const [selectedInvoice, setSelectedInvoice] = useState(
        initialBookingInvoice,
    );
    const [unitCodeInput, setUnitCodeInput] = useState('');
    const [isLookingUp, setIsLookingUp] = useState(false);
    const [lookupError, setLookupError] = useState<string | null>(null);
    const [scannedUnit, setScannedUnit] = useState<LookupUnit | null>(null);

    const handoverForm = useForm({
        booking_invoice_no: initialBookingInvoice,
        unit_code: '',
        notes: '',
    });

    const returnForm = useForm({
        unit_code: '',
        unit_condition: 'good',
        notes: '',
        send_to_maintenance: false,
    });

    const activeHandoverBooking =
        handoverBookings.find((b) => b.invoice_no === selectedInvoice) ?? null;

    const remainingEquipmentIds = new Set(
        activeHandoverBooking
            ? activeHandoverBooking.items
                  .filter((item) => item.handed_over_count < item.quantity)
                  .map((item) => item.equipment_id)
            : [],
    );

    const manualUnitOptions =
        mode === 'handover'
            ? selectableUnits.filter(
                  (u) =>
                      u.status === 'available' &&
                      remainingEquipmentIds.has(u.equipment_id),
              )
            : selectableUnits.filter((u) => u.status === 'rented');

    const progressPercent = activeHandoverBooking
        ? Math.min(
              100,
              Math.round(
                  (activeHandoverBooking.total_handed_over /
                      Math.max(1, activeHandoverBooking.total_required)) *
                      100,
              ),
          )
        : 0;
    const remainingUnits = activeHandoverBooking
        ? Math.max(
              0,
              activeHandoverBooking.total_required -
                  activeHandoverBooking.total_handed_over,
          )
        : 0;

    const performLookup = useCallback(
        async (code: string, invoiceOverride?: string): Promise<void> => {
            const normalized = code.trim().toUpperCase();

            if (normalized === '') {
                return;
            }

            setUnitCodeInput(normalized);
            setIsLookingUp(true);
            setLookupError(null);

            const invoiceForQuery =
                invoiceOverride !== undefined
                    ? invoiceOverride
                    : selectedInvoice;

            try {
                const url = scannerLookup.url({
                    query: {
                        unit_code: normalized,
                        booking_invoice_no:
                            mode === 'handover' && invoiceForQuery
                                ? invoiceForQuery
                                : undefined,
                    },
                });
                const response = await fetch(url, {
                    headers: { Accept: 'application/json' },
                });

                if (!response.ok) {
                    const data = (await response.json().catch(() => ({}))) as {
                        message?: string;
                    };
                    setScannedUnit(null);
                    setLookupError(data.message ?? 'Unit tidak ditemukan.');

                    return;
                }

                const data = (await response.json()) as { unit: LookupUnit };
                setScannedUnit(data.unit);
                handoverForm.setData({
                    booking_invoice_no: invoiceForQuery,
                    unit_code: data.unit.unit_code,
                    notes: '',
                });
                returnForm.setData({
                    unit_code: data.unit.unit_code,
                    unit_condition: data.unit.unit_condition || 'good',
                    notes: '',
                    send_to_maintenance:
                        data.unit.unit_condition === 'major_damage',
                });
            } catch {
                setScannedUnit(null);
                setLookupError('Gagal memeriksa kode unit. Coba lagi.');
            } finally {
                setIsLookingUp(false);
            }
        },
        [handoverForm, mode, returnForm, selectedInvoice],
    );

    const handleManualLookup = (event: React.FormEvent): void => {
        event.preventDefault();
        void performLookup(unitCodeInput);
    };

    const handleHandoverSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        handoverForm.post(scannerHandover.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setScannedUnit(null);
                setUnitCodeInput('');
                handoverForm.reset('unit_code', 'notes');
            },
        });
    };

    const handleReturnSubmit = (event: React.FormEvent): void => {
        event.preventDefault();
        returnForm.post(scannerReturn.url(), {
            preserveScroll: true,
            onSuccess: () => {
                setScannedUnit(null);
                setUnitCodeInput('');
                returnForm.reset('unit_code', 'notes');
            },
        });
    };

    return (
        <>
            <Head title="Scan QR" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                            Scan QR
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pindai QR unit fisik atau masukkan kode unit secara
                            manual untuk serah terima dan pengembalian sewa.
                        </p>
                    </div>

                    <Tabs
                        value={mode}
                        onValueChange={(value) => {
                            setMode(value as ScannerMode);
                            setScannedUnit(null);
                            setLookupError(null);
                        }}
                    >
                        <TabsList>
                            <TabsTrigger value="handover">
                                Serah Terima
                            </TabsTrigger>
                            <TabsTrigger value="return">
                                Pengembalian
                            </TabsTrigger>
                        </TabsList>
                    </Tabs>
                </div>

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
                    {/* Kolom Kiri (5fr): Transaksi Aktif, Daftar Alat & Konfirmasi */}
                    <div className="flex flex-col gap-4">
                        <Card>
                            <CardContent className="flex flex-col gap-5">
                                {mode === 'handover' && (
                                    <div className="flex flex-col gap-2">
                                        <Label
                                            htmlFor="scanner-booking"
                                            className="text-xs text-muted-foreground"
                                        >
                                            Transaksi Aktif
                                        </Label>
                                        {handoverBookings.length === 0 ? (
                                            <p className="rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
                                                Belum ada pesanan berstatus
                                                Diterima dengan jaminan KTP yang
                                                menunggu serah terima.
                                            </p>
                                        ) : (
                                            <Select
                                                value={selectedInvoice}
                                                onValueChange={(value) => {
                                                    if (!value) {
                                                        return;
                                                    }
                                                    setSelectedInvoice(value);
                                                    handoverForm.setData(
                                                        'booking_invoice_no',
                                                        value,
                                                    );
                                                    if (scannedUnit) {
                                                        void performLookup(
                                                            scannedUnit.unit_code,
                                                            value,
                                                        );
                                                    }
                                                }}
                                            >
                                                <SelectTrigger
                                                    id="scanner-booking"
                                                    className="w-full"
                                                >
                                                    <SelectValue placeholder="Pilih pesanan..." />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    <SelectGroup>
                                                        {handoverBookings.map(
                                                            (b) => (
                                                                <SelectItem
                                                                    key={b.id}
                                                                    value={
                                                                        b.invoice_no
                                                                    }
                                                                >
                                                                    {
                                                                        b.invoice_no
                                                                    }{' '}
                                                                    ·{' '}
                                                                    {
                                                                        b.customer_name
                                                                    }{' '}
                                                                    (
                                                                    {
                                                                        b.total_handed_over
                                                                    }
                                                                    /
                                                                    {
                                                                        b.total_required
                                                                    }
                                                                    )
                                                                </SelectItem>
                                                            ),
                                                        )}
                                                    </SelectGroup>
                                                </SelectContent>
                                            </Select>
                                        )}
                                    </div>
                                )}

                                {mode === 'handover' &&
                                activeHandoverBooking ? (
                                    <>
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-col gap-0.5">
                                                <h2 className="text-sm font-semibold text-foreground">
                                                    Daftar Alat Wajib Pindai
                                                </h2>
                                                <p className="text-xs text-muted-foreground">
                                                    {formatDate(
                                                        activeHandoverBooking.start_date,
                                                    )}{' '}
                                                    –{' '}
                                                    {formatDate(
                                                        activeHandoverBooking.end_date,
                                                    )}
                                                </p>
                                            </div>
                                            <Link
                                                href={staffBookingShow(
                                                    activeHandoverBooking.invoice_no,
                                                )}
                                                prefetch
                                                className="text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
                                            >
                                                Lihat Invoice
                                            </Link>
                                        </div>

                                        <div className="flex flex-col gap-2">
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground">
                                                    Status Kelengkapan
                                                </span>
                                                <span className="font-medium text-foreground tabular-nums">
                                                    {
                                                        activeHandoverBooking.total_handed_over
                                                    }{' '}
                                                    dari{' '}
                                                    {
                                                        activeHandoverBooking.total_required
                                                    }{' '}
                                                    selesai
                                                </span>
                                            </div>
                                            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className="h-full rounded-full bg-foreground transition-all duration-300"
                                                    style={{
                                                        width: `${progressPercent}%`,
                                                    }}
                                                />
                                            </div>
                                        </div>

                                        <div className="flex flex-col gap-2.5">
                                            {activeHandoverBooking.items.map(
                                                (item) => {
                                                    const isDone =
                                                        item.handed_over_count >=
                                                        item.quantity;

                                                    return (
                                                        <div
                                                            key={item.id}
                                                            className={cn(
                                                                'flex items-center justify-between gap-3 rounded-lg border p-3',
                                                                isDone
                                                                    ? 'border-foreground/30 bg-muted/20'
                                                                    : 'border-border',
                                                            )}
                                                        >
                                                            <div className="flex min-w-0 items-center gap-3">
                                                                <div className="size-10 shrink-0 overflow-hidden rounded-lg border border-border bg-muted">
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
                                                                <div className="flex min-w-0 flex-col">
                                                                    <span className="truncate text-sm font-medium text-foreground">
                                                                        {
                                                                            item.name
                                                                        }
                                                                    </span>
                                                                    <span className="truncate text-xs text-muted-foreground">
                                                                        {item
                                                                            .handed_over_unit_codes
                                                                            .length >
                                                                        0
                                                                            ? `${item.handed_over_unit_codes.join(', ')} · Terverifikasi`
                                                                            : 'Belum dipindai'}
                                                                    </span>
                                                                </div>
                                                            </div>

                                                            <Badge
                                                                variant="outline"
                                                                className="shrink-0 gap-1 px-2 py-0.5 text-muted-foreground tabular-nums"
                                                            >
                                                                {isDone && (
                                                                    <CircleCheckIcon className="size-3.5 text-emerald-500" />
                                                                )}
                                                                <span>
                                                                    {
                                                                        item.handed_over_count
                                                                    }
                                                                    /
                                                                    {
                                                                        item.quantity
                                                                    }
                                                                </span>
                                                            </Badge>
                                                        </div>
                                                    );
                                                },
                                            )}
                                        </div>

                                        {remainingUnits > 0 && (
                                            <div className="flex items-center gap-2 rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                                                <InfoIcon className="size-4 shrink-0" />
                                                <span>
                                                    {remainingUnits} unit lagi
                                                    perlu dipindai untuk
                                                    menyelesaikan serah terima.
                                                </span>
                                            </div>
                                        )}
                                    </>
                                ) : (
                                    mode === 'return' && (
                                        <div className="flex flex-col gap-1">
                                            <h2 className="text-sm font-semibold text-foreground">
                                                Mode Pengembalian Alat
                                            </h2>
                                            <p className="text-xs text-muted-foreground">
                                                Pindai QR atau ketik kode unit
                                                yang dikembalikan. Sistem akan
                                                mendeteksi pesanan aktifnya
                                                secara otomatis.
                                            </p>
                                        </div>
                                    )
                                )}
                            </CardContent>
                        </Card>

                        {scannedUnit && (
                            <Card>
                                <CardHeader>
                                    <div className="flex items-center justify-between gap-2">
                                        <CardTitle className="font-mono text-base">
                                            {scannedUnit.unit_code}
                                        </CardTitle>
                                        <Badge variant="outline">
                                            {scannedUnit.status_label}
                                        </Badge>
                                    </div>
                                    <CardDescription>
                                        {scannedUnit.equipment_name} ·{' '}
                                        {scannedUnit.category_name} · Kondisi:{' '}
                                        {scannedUnit.unit_condition_label}
                                    </CardDescription>
                                </CardHeader>

                                <CardContent>
                                    {mode === 'handover' ? (
                                        scannedUnit.can_handover ? (
                                            <form
                                                onSubmit={handleHandoverSubmit}
                                                className="flex flex-col gap-4"
                                            >
                                                <div className="flex flex-col gap-2">
                                                    <Label htmlFor="handover-notes">
                                                        Catatan Serah Terima
                                                        (Opsional)
                                                    </Label>
                                                    <Textarea
                                                        id="handover-notes"
                                                        rows={2}
                                                        value={
                                                            handoverForm.data
                                                                .notes
                                                        }
                                                        onChange={(e) =>
                                                            handoverForm.setData(
                                                                'notes',
                                                                e.target.value,
                                                            )
                                                        }
                                                        placeholder="Contoh: Kelengkapan pasak & frame lengkap."
                                                    />
                                                </div>

                                                {handoverForm.errors
                                                    .unit_code && (
                                                    <p className="text-xs text-destructive">
                                                        {
                                                            handoverForm.errors
                                                                .unit_code
                                                        }
                                                    </p>
                                                )}

                                                <Button
                                                    type="submit"
                                                    disabled={
                                                        handoverForm.processing
                                                    }
                                                >
                                                    <CheckCircle2Icon data-icon="inline-start" />
                                                    {handoverForm.processing
                                                        ? 'Memproses...'
                                                        : 'Konfirmasi Serah Terima'}
                                                </Button>
                                            </form>
                                        ) : (
                                            <p className="text-sm text-destructive">
                                                {scannedUnit.handover_block_reason ??
                                                    'Unit tidak dapat diserahkan untuk pesanan ini.'}
                                            </p>
                                        )
                                    ) : scannedUnit.can_return &&
                                      scannedUnit.active_booking ? (
                                        <form
                                            onSubmit={handleReturnSubmit}
                                            className="flex flex-col gap-4"
                                        >
                                            <div className="flex flex-col gap-1 rounded-lg border border-border bg-muted/30 p-3 text-sm">
                                                <div className="flex items-center justify-between gap-2">
                                                    <span className="font-mono font-medium">
                                                        {
                                                            scannedUnit
                                                                .active_booking
                                                                .invoice_no
                                                        }
                                                    </span>
                                                    {scannedUnit.active_booking
                                                        .is_overdue && (
                                                        <Badge
                                                            variant="destructive"
                                                            className="gap-1"
                                                        >
                                                            <AlertTriangleIcon className="size-3" />
                                                            Terlambat
                                                        </Badge>
                                                    )}
                                                </div>
                                                <span className="text-xs text-muted-foreground">
                                                    Penyewa:{' '}
                                                    {
                                                        scannedUnit
                                                            .active_booking
                                                            .customer_name
                                                    }
                                                </span>
                                            </div>

                                            <div className="flex flex-col gap-2">
                                                <Label htmlFor="return-condition">
                                                    Kondisi Unit Saat Kembali
                                                </Label>
                                                <Select
                                                    value={
                                                        returnForm.data
                                                            .unit_condition
                                                    }
                                                    onValueChange={(value) => {
                                                        if (!value) {
                                                            return;
                                                        }
                                                        returnForm.setData({
                                                            ...returnForm.data,
                                                            unit_condition:
                                                                value,
                                                            send_to_maintenance:
                                                                value ===
                                                                'major_damage',
                                                        });
                                                    }}
                                                >
                                                    <SelectTrigger id="return-condition">
                                                        <SelectValue />
                                                    </SelectTrigger>
                                                    <SelectContent>
                                                        <SelectGroup>
                                                            {conditionOptions.map(
                                                                (opt) => (
                                                                    <SelectItem
                                                                        key={
                                                                            opt.value
                                                                        }
                                                                        value={
                                                                            opt.value
                                                                        }
                                                                    >
                                                                        {
                                                                            opt.label
                                                                        }
                                                                    </SelectItem>
                                                                ),
                                                            )}
                                                        </SelectGroup>
                                                    </SelectContent>
                                                </Select>
                                            </div>

                                            <div className="flex items-center gap-2">
                                                <Checkbox
                                                    id="send-to-maintenance"
                                                    checked={
                                                        returnForm.data
                                                            .send_to_maintenance
                                                    }
                                                    onCheckedChange={(
                                                        checked,
                                                    ) =>
                                                        returnForm.setData(
                                                            'send_to_maintenance',
                                                            checked === true,
                                                        )
                                                    }
                                                />
                                                <Label
                                                    htmlFor="send-to-maintenance"
                                                    className="text-sm font-normal"
                                                >
                                                    Kirim otomatis ke status
                                                    Perawatan (maintenance)
                                                </Label>
                                            </div>

                                            <div className="flex flex-col gap-2">
                                                <Label htmlFor="return-notes">
                                                    Catatan Pengembalian
                                                    (Opsional)
                                                </Label>
                                                <Textarea
                                                    id="return-notes"
                                                    rows={2}
                                                    value={
                                                        returnForm.data.notes
                                                    }
                                                    onChange={(e) =>
                                                        returnForm.setData(
                                                            'notes',
                                                            e.target.value,
                                                        )
                                                    }
                                                    placeholder="Contoh: Resleting macet atau tenda basah."
                                                />
                                            </div>

                                            {returnForm.errors.unit_code && (
                                                <p className="text-xs text-destructive">
                                                    {
                                                        returnForm.errors
                                                            .unit_code
                                                    }
                                                </p>
                                            )}

                                            <Button
                                                type="submit"
                                                disabled={returnForm.processing}
                                            >
                                                <CheckCircle2Icon data-icon="inline-start" />
                                                {returnForm.processing
                                                    ? 'Memproses...'
                                                    : 'Konfirmasi Pengembalian'}
                                            </Button>
                                        </form>
                                    ) : (
                                        <p className="text-sm text-destructive">
                                            Unit ini tidak sedang berstatus
                                            Disewa, sehingga tidak dapat
                                            diproses pengembalian.
                                        </p>
                                    )}
                                </CardContent>
                            </Card>
                        )}
                    </div>

                    {/* Kolom Kanan (7fr): Lensa Pemindai Langsung (4:3) & Input Manual */}
                    <Card>
                        <CardHeader className="flex flex-row items-start justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <CardTitle className="text-base">
                                    Lensa Pemindai Langsung
                                </CardTitle>
                                <CardDescription>
                                    Pastikan stiker QR unit berada tepat di
                                    dalam kotak bidik.
                                </CardDescription>
                            </div>

                            {cameraActive && (
                                <Button
                                    type="button"
                                    variant="secondary"
                                    size="sm"
                                    onClick={() => setCameraActive(false)}
                                >
                                    <CameraOffIcon data-icon="inline-start" />
                                    Hentikan Kamera
                                </Button>
                            )}
                        </CardHeader>

                        <CardContent className="flex flex-col gap-5">
                            <QrCameraScanner
                                active={cameraActive}
                                onActiveChange={setCameraActive}
                                onScan={(code) => void performLookup(code)}
                                detectedLabel={
                                    scannedUnit
                                        ? `${scannedUnit.unit_code} · ${scannedUnit.equipment_name}`
                                        : null
                                }
                            />

                            <form
                                onSubmit={handleManualLookup}
                                className="flex flex-col gap-2 border-t border-border pt-4"
                            >
                                <Label
                                    htmlFor="manual-unit-code"
                                    className="text-xs text-muted-foreground"
                                >
                                    Pilih kode unit jika kamera tidak tersedia
                                </Label>
                                <div className="flex gap-2">
                                    <Select
                                        value={unitCodeInput || undefined}
                                        onValueChange={(value) => {
                                            if (!value) {
                                                return;
                                            }
                                            setUnitCodeInput(value);
                                            void performLookup(value);
                                        }}
                                        disabled={
                                            manualUnitOptions.length === 0
                                        }
                                    >
                                        <SelectTrigger
                                            id="manual-unit-code"
                                            className="w-full font-mono"
                                        >
                                            <SelectValue
                                                placeholder={
                                                    manualUnitOptions.length ===
                                                    0
                                                        ? mode === 'handover'
                                                            ? 'Tidak ada unit tersedia untuk pesanan ini'
                                                            : 'Tidak ada unit yang sedang disewa'
                                                        : 'Pilih unit fisik...'
                                                }
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                {manualUnitOptions.map((u) => (
                                                    <SelectItem
                                                        key={u.unit_code}
                                                        value={u.unit_code}
                                                    >
                                                        {u.unit_code} —{' '}
                                                        {u.equipment_name}
                                                    </SelectItem>
                                                ))}
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>
                                    <Button
                                        type="submit"
                                        disabled={
                                            isLookingUp ||
                                            unitCodeInput.trim() === ''
                                        }
                                    >
                                        <SearchIcon data-icon="inline-start" />
                                        {isLookingUp
                                            ? 'Mencari...'
                                            : 'Verifikasi'}
                                    </Button>
                                </div>
                                {lookupError && (
                                    <p className="text-xs text-destructive">
                                        {lookupError}
                                    </p>
                                )}
                            </form>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

StaffQrScannerIndex.layout = {
    breadcrumbs: [
        {
            title: 'Operasional',
        },
        {
            title: 'Scan QR',
            href: staffScannerIndex(),
        },
    ],
};
