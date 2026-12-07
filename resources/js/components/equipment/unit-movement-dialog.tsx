import { useForm } from '@inertiajs/react';
import type { SubmitEvent } from 'react';
import { useState } from 'react';
import EquipmentUnitMovementController from '@/actions/App/Http/Controllers/EquipmentUnitMovementController';
import type {
    EquipmentUnitItem,
    ManualUnitMovementType,
    SelectOption,
} from '@/components/equipment/types';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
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
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipmentId: number;
    unit: EquipmentUnitItem | null;
    actionType: ManualUnitMovementType | null;
    conditionOptions: SelectOption[];
    reloadOnly?: string[];
};

const actionConfig: Record<
    ManualUnitMovementType,
    {
        title: string;
        description: string;
        submitLabel: string;
        notesPlaceholder: string;
        notesRequired: boolean;
        destructive?: boolean;
    }
> = {
    maintenance_out: {
        title: 'Kirim Unit ke Perawatan',
        description:
            'Status unit akan berubah menjadi Dalam Perawatan dan otomatis tidak tersedia untuk disewa sampai perawatan selesai.',
        submitLabel: 'Kirim ke Perawatan',
        notesPlaceholder:
            'Contoh: Ganti resleting pintu depan atau laundry flysheet...',
        notesRequired: false,
    },
    maintenance_in: {
        title: 'Selesaikan Perawatan Unit',
        description:
            'Status unit akan kembali menjadi Tersedia dan siap disewa.',
        submitLabel: 'Selesai Perawatan',
        notesPlaceholder:
            'Contoh: Resleting sudah diganti dan siap pakai kembali...',
        notesRequired: false,
    },
    deactivated: {
        title: 'Nonaktifkan Unit',
        description:
            'Status unit akan berubah menjadi Nonaktif (misal hilang atau rusak berat) dan tidak lagi dihitung sebagai stok tersedia.',
        submitLabel: 'Nonaktifkan',
        notesPlaceholder:
            'Tuliskan alasan penonaktifan unit (mis. frame patah total / hilang)...',
        notesRequired: true,
        destructive: true,
    },
    reactivated: {
        title: 'Aktifkan Kembali Unit',
        description:
            'Status unit akan kembali menjadi Tersedia dan siap disewa.',
        submitLabel: 'Aktifkan Kembali',
        notesPlaceholder:
            'Contoh: Unit sudah ditemukan / selesai direkondisi...',
        notesRequired: false,
    },
};

type FormBodyProps = {
    equipmentId: number;
    unit: EquipmentUnitItem;
    actionType: ManualUnitMovementType;
    conditionOptions: SelectOption[];
    reloadOnly?: string[];
    onClose: () => void;
    onProcessingChange: (processing: boolean) => void;
};

function UnitMovementFormBody({
    equipmentId,
    unit,
    actionType,
    conditionOptions,
    reloadOnly,
    onClose,
    onProcessingChange,
}: FormBodyProps) {
    const [targetUnit] = useState(unit);
    const [targetActionType] = useState(actionType);
    const [targetEquipmentId] = useState(equipmentId);
    const config = actionConfig[targetActionType];

    const form = useForm<{
        type: ManualUnitMovementType;
        unit_condition: string;
        notes: string;
    }>({
        type: targetActionType,
        unit_condition:
            targetActionType === 'maintenance_in'
                ? 'good'
                : targetUnit.unit_condition,
        notes: '',
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        form.submit(
            EquipmentUnitMovementController.store({
                equipment: targetEquipmentId,
                unit: targetUnit.id,
            }),
            {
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
            },
        );
    };

    return (
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            <DialogHeader>
                <DialogTitle>{config.title}</DialogTitle>
                <DialogDescription>{config.description}</DialogDescription>
                <div className="pt-1">
                    <Badge
                        variant="secondary"
                        className="font-mono font-medium"
                    >
                        {targetUnit.unit_code}
                    </Badge>
                </div>
            </DialogHeader>

            <div className="flex flex-col gap-4">
                <div className="flex flex-col gap-2">
                    <FormLabel htmlFor="movement-condition" required>
                        Kondisi unit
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
                            id="movement-condition"
                            className="w-full"
                            aria-invalid={Boolean(form.errors.unit_condition)}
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

                <div className="flex flex-col gap-2">
                    <FormLabel
                        htmlFor="movement-notes"
                        required={config.notesRequired}
                        optional={!config.notesRequired}
                    >
                        Catatan / Alasan
                    </FormLabel>
                    <Textarea
                        id="movement-notes"
                        name="notes"
                        value={form.data.notes}
                        onChange={(event) =>
                            form.setData('notes', event.target.value)
                        }
                        placeholder={config.notesPlaceholder}
                        rows={3}
                        maxLength={1000}
                        disabled={form.processing}
                        required={config.notesRequired}
                        aria-invalid={Boolean(form.errors.notes)}
                    />
                    <InputError message={form.errors.notes} />
                    <InputError message={form.errors.type} />
                </div>
            </div>

            <DialogFooter>
                <DialogClose
                    render={
                        <Button
                            type="button"
                            variant="outline"
                            disabled={form.processing}
                        />
                    }
                >
                    Batal
                </DialogClose>
                <Button
                    type="submit"
                    variant={config.destructive ? 'destructive' : 'default'}
                    disabled={form.processing}
                >
                    {form.processing && <Spinner data-icon="inline-start" />}
                    {config.submitLabel}
                </Button>
            </DialogFooter>
        </form>
    );
}

export function UnitMovementDialog({
    open,
    onOpenChange,
    equipmentId,
    unit,
    actionType,
    conditionOptions,
    reloadOnly,
}: Props) {
    const isOpen = open && unit !== null && actionType !== null;
    const [previousOpen, setPreviousOpen] = useState(isOpen);
    const [sessionKey, setSessionKey] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);
    const [lastTarget, setLastTarget] = useState<{
        equipmentId: number;
        unit: EquipmentUnitItem;
        actionType: ManualUnitMovementType;
    } | null>(
        unit !== null && actionType !== null
            ? { equipmentId, unit, actionType }
            : null,
    );

    if (unit !== null && actionType !== null) {
        if (
            lastTarget === null ||
            lastTarget.unit !== unit ||
            lastTarget.actionType !== actionType ||
            lastTarget.equipmentId !== equipmentId
        ) {
            setLastTarget({ equipmentId, unit, actionType });
        }
    }

    if (isOpen !== previousOpen) {
        setPreviousOpen(isOpen);

        if (isOpen) {
            setSessionKey((previous) => previous + 1);
            setIsProcessing(false);
        }
    }

    const displayTarget =
        unit !== null && actionType !== null
            ? { equipmentId, unit, actionType }
            : lastTarget;

    return (
        <Dialog
            open={isOpen}
            onOpenChange={(nextOpen) => {
                if (!isProcessing) {
                    onOpenChange(nextOpen);
                }
            }}
        >
            <DialogContent>
                {displayTarget && (
                    <UnitMovementFormBody
                        key={sessionKey}
                        equipmentId={displayTarget.equipmentId}
                        unit={displayTarget.unit}
                        actionType={displayTarget.actionType}
                        conditionOptions={conditionOptions}
                        reloadOnly={reloadOnly}
                        onClose={() => onOpenChange(false)}
                        onProcessingChange={setIsProcessing}
                    />
                )}
            </DialogContent>
        </Dialog>
    );
}
