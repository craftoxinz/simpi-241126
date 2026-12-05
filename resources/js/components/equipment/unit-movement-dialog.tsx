import { useForm } from '@inertiajs/react';
import type { SubmitEvent } from 'react';
import { useEffect } from 'react';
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
            'Status unit akan kembali menjadi Tersedia dan siap masuk kembali ke rotasi penyewaan.',
        submitLabel: 'Selesai Perawatan',
        notesPlaceholder:
            'Contoh: Resleting sudah diganti dan siap pakai kembali...',
        notesRequired: false,
    },
    deactivated: {
        title: 'Keluarkan Unit dari Rotasi',
        description:
            'Unit akan dinonaktifkan (misal hilang atau rusak total/afkir) dan tidak lagi dihitung sebagai stok tersedia.',
        submitLabel: 'Keluarkan dari Rotasi',
        notesPlaceholder:
            'Tuliskan alasan pengeluaran unit (mis. frame patah total / hilang)...',
        notesRequired: true,
        destructive: true,
    },
    reactivated: {
        title: 'Aktifkan Kembali Unit',
        description:
            'Unit akan kembali aktif dalam rotasi sewa dengan status Tersedia.',
        submitLabel: 'Aktifkan Kembali',
        notesPlaceholder:
            'Contoh: Unit sudah ditemukan / selesai direkondisi...',
        notesRequired: false,
    },
};

export function UnitMovementDialog({
    open,
    onOpenChange,
    equipmentId,
    unit,
    actionType,
    conditionOptions,
}: Props) {
    const config = actionType ? actionConfig[actionType] : null;

    const form = useForm({
        type: (actionType ?? 'maintenance_out') as string,
        unit_condition: (unit?.unit_condition ?? 'good') as string,
        notes: '',
    });

    const { clearErrors, setData } = form;

    useEffect(() => {
        if (!open || !unit || !actionType) {
            return;
        }

        clearErrors();
        setData({
            type: actionType,
            unit_condition:
                actionType === 'maintenance_in' ? 'good' : unit.unit_condition,
            notes: '',
        });
    }, [open, unit, actionType, clearErrors, setData]);

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (!unit || !actionType) {
            return;
        }

        form.submit(
            EquipmentUnitMovementController.store({
                equipment: equipmentId,
                unit: unit.id,
            }),
            {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                },
            },
        );
    };

    return (
        <Dialog
            open={open && unit !== null && config !== null}
            onOpenChange={(nextOpen) => {
                if (!form.processing) {
                    onOpenChange(nextOpen);
                }
            }}
        >
            <DialogContent>
                {config && unit && (
                    <form
                        onSubmit={handleSubmit}
                        className="flex flex-col gap-5"
                    >
                        <DialogHeader>
                            <div className="flex items-center gap-2">
                                <DialogTitle>{config.title}</DialogTitle>
                            </div>
                            <DialogDescription>
                                {config.description}
                            </DialogDescription>
                            <div className="pt-1">
                                <Badge
                                    variant="secondary"
                                    className="font-mono font-medium"
                                >
                                    {unit.unit_code}
                                </Badge>
                            </div>
                        </DialogHeader>

                        <div className="flex flex-col gap-4">
                            <div className="flex flex-col gap-2">
                                <FormLabel
                                    htmlFor="movement-condition"
                                    required
                                >
                                    Kondisi unit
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
                                        id="movement-condition"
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
                                        form.setData(
                                            'notes',
                                            event.target.value,
                                        )
                                    }
                                    placeholder={config.notesPlaceholder}
                                    rows={3}
                                    maxLength={1000}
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
                                variant={
                                    config.destructive
                                        ? 'destructive'
                                        : 'default'
                                }
                                disabled={form.processing}
                            >
                                {form.processing && (
                                    <Spinner data-icon="inline-start" />
                                )}
                                {config.submitLabel}
                            </Button>
                        </DialogFooter>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
