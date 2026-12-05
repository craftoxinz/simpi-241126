import { useForm } from '@inertiajs/react';
import type { SubmitEvent } from 'react';
import { useEffect, useState } from 'react';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import type {
    EquipmentUnitItem,
    SelectOption,
} from '@/components/equipment/types';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { Separator } from '@/components/ui/separator';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipmentId?: number | null;
    equipmentOptions?: SelectOption[];
    unit: EquipmentUnitItem | null;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
};

export function EquipmentUnitFormSheet({
    open,
    onOpenChange,
    equipmentId = null,
    equipmentOptions = [],
    unit,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
}: Props) {
    const isEditing = unit !== null;
    const needsEquipmentSelection = !isEditing && equipmentId === null;
    const defaultStatus = statusOptions[0]?.value ?? 'available';
    const defaultCondition = conditionOptions[0]?.value ?? 'good';

    const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>('');
    const [equipmentError, setEquipmentError] = useState<string | undefined>(
        undefined,
    );

    const form = useForm({
        unit_code: unit?.unit_code ?? '',
        status: (unit?.status ?? defaultStatus) as string,
        unit_condition: (unit?.unit_condition ?? defaultCondition) as string,
        purchase_price:
            unit?.purchase_price !== null && unit?.purchase_price !== undefined
                ? String(unit.purchase_price)
                : '',
        is_active: unit?.is_active ?? true,
        notes: unit?.notes ?? '',
    });

    const { clearErrors, setData } = form;

    useEffect(() => {
        if (!open) {
            return;
        }

        clearErrors();
        setSelectedEquipmentId(equipmentId !== null ? String(equipmentId) : '');
        setEquipmentError(undefined);
        setData({
            unit_code: unit?.unit_code ?? '',
            status: unit?.status ?? defaultStatus,
            unit_condition: unit?.unit_condition ?? defaultCondition,
            purchase_price:
                unit?.purchase_price !== null &&
                unit?.purchase_price !== undefined
                    ? String(unit.purchase_price)
                    : '',
            is_active: unit?.is_active ?? true,
            notes: unit?.notes ?? '',
        });
    }, [
        open,
        unit,
        equipmentId,
        defaultStatus,
        defaultCondition,
        clearErrors,
        setData,
    ]);

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        const targetEquipmentId =
            equipmentId ??
            (selectedEquipmentId !== '' ? Number(selectedEquipmentId) : null);

        if (targetEquipmentId === null || Number.isNaN(targetEquipmentId)) {
            setEquipmentError('Jenis alat wajib dipilih.');

            return;
        }

        setEquipmentError(undefined);

        if (isEditing) {
            form.submit(
                EquipmentUnitController.update({
                    equipment: targetEquipmentId,
                    unit: unit.id,
                }),
                {
                    preserveScroll: true,
                    onSuccess: () => {
                        onOpenChange(false);
                    },
                },
            );

            return;
        }

        form.submit(EquipmentUnitController.store(targetEquipmentId), {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
            },
        });
    };

    return (
        <Sheet
            open={open}
            onOpenChange={(nextOpen) => {
                if (!form.processing) {
                    onOpenChange(nextOpen);
                }
            }}
        >
            <SheetContent
                side="right"
                className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
            >
                <SheetHeader className="pr-12">
                    <SheetTitle>
                        {isEditing ? 'Edit Unit Fisik' : 'Tambah Unit Fisik'}
                    </SheetTitle>
                    <SheetDescription>
                        {isEditing
                            ? 'Perbarui kode, status, kondisi, atau catatan unit fisik.'
                            : 'Daftarkan unit fisik baru beserta kode unik untuk pelacakan stok dan QR-Code.'}
                    </SheetDescription>
                </SheetHeader>

                <Separator />

                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                        {needsEquipmentSelection && (
                            <div className="flex flex-col gap-2">
                                <FormLabel htmlFor="unit-equipment" required>
                                    Jenis alat
                                </FormLabel>
                                <Select
                                    items={equipmentOptions}
                                    value={selectedEquipmentId || null}
                                    onValueChange={(value) => {
                                        setSelectedEquipmentId(value ?? '');
                                        setEquipmentError(undefined);
                                    }}
                                    disabled={equipmentOptions.length === 0}
                                >
                                    <SelectTrigger
                                        id="unit-equipment"
                                        className="w-full"
                                        aria-invalid={Boolean(equipmentError)}
                                    >
                                        <SelectValue placeholder="Pilih jenis alat" />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            {equipmentOptions.map((option) => (
                                                <SelectItem
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                                {equipmentOptions.length === 0 && (
                                    <p className="text-xs text-destructive">
                                        Belum ada data alat. Tambahkan jenis
                                        alat terlebih dahulu di menu Daftar
                                        Alat.
                                    </p>
                                )}
                                <InputError message={equipmentError} />
                            </div>
                        )}

                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="unit-code" required>
                                Kode unit
                            </FormLabel>
                            <Input
                                id="unit-code"
                                name="unit_code"
                                value={form.data.unit_code}
                                onChange={(event) =>
                                    form.setData(
                                        'unit_code',
                                        event.target.value.toUpperCase(),
                                    )
                                }
                                placeholder="Contoh: TENT-EGR-001"
                                maxLength={50}
                                className="font-mono text-sm uppercase"
                                aria-invalid={Boolean(form.errors.unit_code)}
                                required
                                autoFocus
                            />
                            <p className="text-xs text-muted-foreground">
                                Kode unik yang stabil untuk pencarian manual dan
                                label QR-Code (huruf kapital, angka, tanda
                                hubung).
                            </p>
                            <InputError message={form.errors.unit_code} />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <FormLabel htmlFor="unit-status" required>
                                    Status
                                </FormLabel>
                                <Select
                                    items={statusOptions}
                                    value={form.data.status}
                                    onValueChange={(value) => {
                                        if (value) {
                                            form.setData('status', value);
                                        }
                                    }}
                                >
                                    <SelectTrigger
                                        id="unit-status"
                                        className="w-full"
                                        aria-invalid={Boolean(
                                            form.errors.status,
                                        )}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            {statusOptions.map((option) => (
                                                <SelectItem
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                                <InputError message={form.errors.status} />
                            </div>

                            <div className="flex flex-col gap-2">
                                <FormLabel htmlFor="unit-condition" required>
                                    Kondisi terakhir
                                </FormLabel>
                                <Select
                                    items={conditionOptions}
                                    value={form.data.unit_condition}
                                    onValueChange={(value) => {
                                        if (value) {
                                            form.setData(
                                                'unit_condition',
                                                value,
                                            );
                                        }
                                    }}
                                >
                                    <SelectTrigger
                                        id="unit-condition"
                                        className="w-full"
                                        aria-invalid={Boolean(
                                            form.errors.unit_condition,
                                        )}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            {conditionOptions.map((option) => (
                                                <SelectItem
                                                    key={option.value}
                                                    value={option.value}
                                                >
                                                    {option.label}
                                                </SelectItem>
                                            ))}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>
                                <InputError
                                    message={form.errors.unit_condition}
                                />
                            </div>
                        </div>

                        {canManagePurchasePrice && (
                            <div className="flex flex-col gap-2">
                                <FormLabel
                                    htmlFor="unit-purchase-price"
                                    optional
                                >
                                    Harga beli (Rp)
                                </FormLabel>
                                <Input
                                    id="unit-purchase-price"
                                    type="number"
                                    name="purchase_price"
                                    value={form.data.purchase_price}
                                    onChange={(event) =>
                                        form.setData(
                                            'purchase_price',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="1450000"
                                    min={0}
                                    step="1000"
                                    aria-invalid={Boolean(
                                        form.errors.purchase_price,
                                    )}
                                />
                                <p className="text-xs text-muted-foreground">
                                    Hanya dapat dilihat dan dicatat oleh
                                    Pemilik/Manager atau Admin.
                                </p>
                                <InputError
                                    message={form.errors.purchase_price}
                                />
                            </div>
                        )}

                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="unit-notes" optional>
                                Catatan unit
                            </FormLabel>
                            <Textarea
                                id="unit-notes"
                                name="notes"
                                value={form.data.notes}
                                onChange={(event) =>
                                    form.setData('notes', event.target.value)
                                }
                                placeholder="Catatan kondisi fisik, riwayat perbaikan, atau kelengkapan..."
                                rows={3}
                                maxLength={1000}
                                aria-invalid={Boolean(form.errors.notes)}
                            />
                            <InputError message={form.errors.notes} />
                        </div>

                        <div className="flex items-start gap-3 rounded-lg border p-3">
                            <Checkbox
                                id="unit-is-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                                className="mt-0.5"
                            />
                            <div className="flex flex-col gap-1">
                                <Label
                                    htmlFor="unit-is-active"
                                    className="cursor-pointer font-medium"
                                >
                                    Aktif dalam rotasi sewa
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Nonaktifkan untuk mengeluarkan unit dari
                                    perhitungan stok (misal hilang atau rusak
                                    berat).
                                </p>
                            </div>
                        </div>
                    </div>

                    <Separator />

                    <SheetFooter>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing && (
                                <Spinner data-icon="inline-start" />
                            )}
                            {isEditing ? 'Simpan Perubahan' : 'Tambah Unit'}
                        </Button>
                        <SheetClose
                            render={
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={form.processing}
                                />
                            }
                        >
                            Batal
                        </SheetClose>
                    </SheetFooter>
                </form>
            </SheetContent>
        </Sheet>
    );
}
