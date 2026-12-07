import { useForm } from '@inertiajs/react';
import type { SubmitEvent } from 'react';
import { useState } from 'react';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import type {
    EquipmentUnitItem,
    EquipmentUnitSelectOption,
    SelectOption,
    UnitCodeSuggestion,
} from '@/components/equipment/types';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
    defaultEquipmentId?: number | null;
    equipmentOptions?: EquipmentUnitSelectOption[];
    unitCodeSuggestion?: UnitCodeSuggestion | null;
    unit: EquipmentUnitItem | null;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
    reloadOnly?: string[];
};

type FormBodyProps = {
    equipmentId: number | null;
    defaultEquipmentId: number | null;
    equipmentOptions: EquipmentUnitSelectOption[];
    unitCodeSuggestion: UnitCodeSuggestion | null;
    unit: EquipmentUnitItem | null;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
    reloadOnly?: string[];
    onClose: () => void;
    onProcessingChange: (processing: boolean) => void;
};

function EquipmentUnitFormBody({
    equipmentId,
    defaultEquipmentId,
    equipmentOptions,
    unitCodeSuggestion,
    unit,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
    reloadOnly,
    onClose,
    onProcessingChange,
}: FormBodyProps) {
    const [targetUnit] = useState(unit);
    const [targetEquipmentIdProp] = useState(equipmentId);
    const isEditing = targetUnit !== null;
    const needsEquipmentSelection =
        !isEditing && targetEquipmentIdProp === null;
    const defaultStatus = statusOptions[0]?.value ?? 'available';
    const defaultCondition = conditionOptions[0]?.value ?? 'good';

    const resolveSuggestion = (
        equipmentValue: string,
    ): UnitCodeSuggestion | null => {
        if (isEditing) {
            return null;
        }

        if (targetEquipmentIdProp !== null) {
            return unitCodeSuggestion;
        }

        if (equipmentValue === '') {
            return null;
        }

        const matched = equipmentOptions.find(
            (option) => option.value === equipmentValue,
        );

        if (!matched) {
            return null;
        }

        return {
            suggested_unit_code: matched.suggested_unit_code,
            latest_unit_code: matched.latest_unit_code,
        };
    };

    const initialEquipmentId = targetEquipmentIdProp ?? defaultEquipmentId;
    const initialSelectedEquipmentId =
        initialEquipmentId !== null ? String(initialEquipmentId) : '';
    const [selectedEquipmentId, setSelectedEquipmentId] = useState<string>(
        initialSelectedEquipmentId,
    );
    const [equipmentError, setEquipmentError] = useState<string | undefined>(
        undefined,
    );
    const [hasCustomUnitCode, setHasCustomUnitCode] = useState(false);

    const initialSuggestion = resolveSuggestion(initialSelectedEquipmentId);

    const form = useForm({
        unit_code:
            targetUnit?.unit_code ??
            initialSuggestion?.suggested_unit_code ??
            '',
        status: (targetUnit?.status ?? defaultStatus) as string,
        unit_condition: (targetUnit?.unit_condition ??
            defaultCondition) as string,
        purchase_price:
            targetUnit?.purchase_price !== null &&
            targetUnit?.purchase_price !== undefined
                ? String(targetUnit.purchase_price)
                : '',
        notes: targetUnit?.notes ?? '',
    });

    const activeSuggestion = resolveSuggestion(selectedEquipmentId);
    const suggestedUnitCode = activeSuggestion?.suggested_unit_code ?? null;
    const latestUnitCode = activeSuggestion?.latest_unit_code ?? null;
    const isUsingSuggestedCode =
        !isEditing &&
        suggestedUnitCode !== null &&
        form.data.unit_code === suggestedUnitCode;
    const canApplySuggestion =
        !isEditing &&
        suggestedUnitCode !== null &&
        form.data.unit_code !== suggestedUnitCode;

    const handleEquipmentChange = (value: string | null) => {
        const nextEquipmentId = value ?? '';
        setSelectedEquipmentId(nextEquipmentId);
        setEquipmentError(undefined);

        if (isEditing) {
            return;
        }

        const nextSuggestion = resolveSuggestion(nextEquipmentId);
        const nextCode = nextSuggestion?.suggested_unit_code ?? '';

        if (!hasCustomUnitCode || form.data.unit_code.trim() === '') {
            form.setData('unit_code', nextCode);
            form.clearErrors('unit_code');
            setHasCustomUnitCode(false);
        }
    };

    const handleApplySuggestion = () => {
        if (!suggestedUnitCode) {
            return;
        }

        form.setData('unit_code', suggestedUnitCode);
        form.clearErrors('unit_code');
        setHasCustomUnitCode(false);
    };

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        const resolvedEquipmentId =
            targetEquipmentIdProp ??
            (selectedEquipmentId !== '' ? Number(selectedEquipmentId) : null);

        if (resolvedEquipmentId === null || Number.isNaN(resolvedEquipmentId)) {
            setEquipmentError('Jenis alat wajib dipilih.');

            return;
        }

        setEquipmentError(undefined);

        const options = {
            ...(reloadOnly ? { only: reloadOnly } : {}),
            preserveScroll: true,
            onStart: () => {
                onProcessingChange(true);
            },
            onSuccess: () => {
                onClose();
            },
            onFinish: () => {
                onProcessingChange(false);
            },
        };

        if (isEditing) {
            form.submit(
                EquipmentUnitController.update({
                    equipment: resolvedEquipmentId,
                    unit: targetUnit.id,
                }),
                options,
            );

            return;
        }

        form.submit(
            EquipmentUnitController.store(resolvedEquipmentId),
            options,
        );
    };

    return (
        <>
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
                                onValueChange={handleEquipmentChange}
                                disabled={
                                    form.processing ||
                                    equipmentOptions.length === 0
                                }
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
                                    Belum ada data alat. Tambahkan jenis alat
                                    terlebih dahulu di menu Daftar Alat.
                                </p>
                            )}
                            <InputError message={equipmentError} />
                        </div>
                    )}

                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <FormLabel htmlFor="unit-code" required>
                                Kode unit
                            </FormLabel>
                            {canApplySuggestion && (
                                <button
                                    type="button"
                                    onClick={handleApplySuggestion}
                                    disabled={form.processing}
                                    className="inline-flex items-center gap-1 rounded-sm text-xs font-medium text-muted-foreground underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:pointer-events-none disabled:opacity-50"
                                >
                                    Gunakan saran:{' '}
                                    <span className="font-mono text-foreground">
                                        {suggestedUnitCode}
                                    </span>
                                </button>
                            )}
                        </div>
                        <Input
                            id="unit-code"
                            name="unit_code"
                            value={form.data.unit_code}
                            onChange={(event) => {
                                const nextValue =
                                    event.target.value.toUpperCase();

                                form.setData('unit_code', nextValue);
                                setHasCustomUnitCode(
                                    nextValue !== '' &&
                                        nextValue !== (suggestedUnitCode ?? ''),
                                );
                            }}
                            placeholder="Contoh: TENT-EGR-001"
                            maxLength={50}
                            className="font-mono text-sm uppercase"
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.unit_code)}
                            required
                            autoFocus={!needsEquipmentSelection}
                        />
                        <p className="text-xs text-muted-foreground">
                            {isUsingSuggestedCode && latestUnitCode ? (
                                <>
                                    Diisi otomatis dari kode terakhir{' '}
                                    <span className="font-mono font-medium text-foreground">
                                        {latestUnitCode}
                                    </span>
                                    . Tetap dapat diubah sesuai kebutuhan.
                                </>
                            ) : (
                                'Kode unik yang stabil untuk pencarian manual dan label QR-Code (huruf kapital, angka, tanda hubung).'
                            )}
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
                                disabled={form.processing}
                            >
                                <SelectTrigger
                                    id="unit-status"
                                    className="w-full"
                                    aria-invalid={Boolean(form.errors.status)}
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
                                        form.setData('unit_condition', value);
                                    }
                                }}
                                disabled={form.processing}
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
                            <InputError message={form.errors.unit_condition} />
                        </div>
                    </div>

                    {canManagePurchasePrice && (
                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="unit-purchase-price" optional>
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
                                step="any"
                                disabled={form.processing}
                                aria-invalid={Boolean(
                                    form.errors.purchase_price,
                                )}
                            />
                            <p className="text-xs text-muted-foreground">
                                Hanya dapat dilihat dan dicatat oleh
                                Pemilik/Manager atau Admin.
                            </p>
                            <InputError message={form.errors.purchase_price} />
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
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.notes)}
                        />
                        <InputError message={form.errors.notes} />
                    </div>
                </div>

                <Separator />

                <SheetFooter>
                    <Button
                        type="submit"
                        disabled={
                            form.processing ||
                            (needsEquipmentSelection &&
                                equipmentOptions.length === 0)
                        }
                    >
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
        </>
    );
}

export function EquipmentUnitFormSheet({
    open,
    onOpenChange,
    equipmentId = null,
    defaultEquipmentId = null,
    equipmentOptions = [],
    unitCodeSuggestion = null,
    unit,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
    reloadOnly,
}: Props) {
    const [previousOpen, setPreviousOpen] = useState(open);
    const [sessionKey, setSessionKey] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);

    if (open !== previousOpen) {
        setPreviousOpen(open);

        if (open) {
            setSessionKey((previous) => previous + 1);
            setIsProcessing(false);
        }
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(nextOpen) => {
                if (!isProcessing) {
                    onOpenChange(nextOpen);
                }
            }}
        >
            <SheetContent
                side="right"
                className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
            >
                <EquipmentUnitFormBody
                    key={sessionKey}
                    equipmentId={equipmentId}
                    defaultEquipmentId={defaultEquipmentId}
                    equipmentOptions={equipmentOptions}
                    unitCodeSuggestion={unitCodeSuggestion}
                    unit={unit}
                    statusOptions={statusOptions}
                    conditionOptions={conditionOptions}
                    canManagePurchasePrice={canManagePurchasePrice}
                    reloadOnly={reloadOnly}
                    onClose={() => onOpenChange(false)}
                    onProcessingChange={setIsProcessing}
                />
            </SheetContent>
        </Sheet>
    );
}
