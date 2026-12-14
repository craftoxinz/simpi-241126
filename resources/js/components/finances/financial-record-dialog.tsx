import { useForm } from '@inertiajs/react';
import { type FormEvent, useEffect } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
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
import {
    store as storeFinancialRecord,
    update as updateFinancialRecord,
} from '@/routes/staff/finances';

export interface SelectOption {
    value: string;
    label: string;
}

export interface EditableFinancialRecord {
    id: number;
    type: 'income' | 'expense';
    category: string;
    amount: number;
    transaction_date: string;
    description: string | null;
    equipment_unit_id: number | null;
}

interface Props {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    record: EditableFinancialRecord | null;
    categoryOptions: {
        income: SelectOption[];
        expense: SelectOption[];
    };
    unitOptions: SelectOption[];
}

const TYPE_OPTIONS: SelectOption[] = [
    { value: 'expense', label: 'Pengeluaran' },
    { value: 'income', label: 'Pemasukan' },
];

const NO_UNIT_VALUE = 'none';

function getTodayIsoDate(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function FinancialRecordDialog({
    open,
    onOpenChange,
    record,
    categoryOptions,
    unitOptions,
}: Props) {
    const isEditing = record !== null;

    const {
        data,
        setData,
        transform,
        post,
        put,
        processing,
        errors,
        clearErrors,
    } = useForm<{
        type: 'income' | 'expense';
        category: string;
        amount: string;
        transaction_date: string;
        description: string;
        equipment_unit_id: string;
    }>({
        type: 'expense',
        category: 'operational',
        amount: '',
        transaction_date: getTodayIsoDate(),
        description: '',
        equipment_unit_id: NO_UNIT_VALUE,
    });

    useEffect(() => {
        if (!open) {
            return;
        }

        clearErrors();

        if (record) {
            setData({
                type: record.type,
                category: record.category,
                amount: String(Math.round(record.amount)),
                transaction_date: record.transaction_date,
                description: record.description ?? '',
                equipment_unit_id: record.equipment_unit_id
                    ? String(record.equipment_unit_id)
                    : NO_UNIT_VALUE,
            });
        } else {
            setData({
                type: 'expense',
                category: categoryOptions.expense[0]?.value ?? 'operational',
                amount: '',
                transaction_date: getTodayIsoDate(),
                description: '',
                equipment_unit_id: NO_UNIT_VALUE,
            });
        }
    }, [open, record, categoryOptions, clearErrors, setData]);

    const activeCategoryOptions =
        data.type === 'income'
            ? categoryOptions.income
            : categoryOptions.expense;

    const unitSelectItems: SelectOption[] = [
        { value: NO_UNIT_VALUE, label: 'Tidak ditautkan ke unit' },
        ...unitOptions,
    ];

    function handleTypeChange(value: string | null): void {
        const nextType = (value === 'income' ? 'income' : 'expense') as
            | 'income'
            | 'expense';
        const validOptions =
            nextType === 'income'
                ? categoryOptions.income
                : categoryOptions.expense;
        const firstValidCategory = validOptions[0]?.value ?? '';

        setData((prev) => ({
            ...prev,
            type: nextType,
            category: validOptions.some((opt) => opt.value === prev.category)
                ? prev.category
                : firstValidCategory,
            equipment_unit_id:
                nextType === 'income' ? NO_UNIT_VALUE : prev.equipment_unit_id,
        }));
    }

    function handleCategoryChange(value: string | null): void {
        const nextCategory = value ?? '';
        setData((prev) => ({
            ...prev,
            category: nextCategory,
            equipment_unit_id:
                nextCategory === 'maintenance'
                    ? prev.equipment_unit_id
                    : NO_UNIT_VALUE,
        }));
    }

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        transform((current) => ({
            type: current.type,
            category: current.category,
            amount: current.amount,
            transaction_date: current.transaction_date,
            description: current.description,
            equipment_unit_id:
                current.category === 'maintenance' &&
                current.equipment_unit_id !== NO_UNIT_VALUE
                    ? Number(current.equipment_unit_id)
                    : null,
        }));

        if (isEditing && record) {
            put(updateFinancialRecord.url(record.id), {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
            });
        } else {
            post(storeFinancialRecord.url(), {
                preserveScroll: true,
                onSuccess: () => onOpenChange(false),
            });
        }
    }

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle>
                        {isEditing
                            ? 'Ubah Transaksi Keuangan'
                            : 'Catat Transaksi Keuangan'}
                    </DialogTitle>
                    <DialogDescription>
                        {isEditing
                            ? 'Perbarui detail transaksi manual yang telah dicatat.'
                            : 'Catat pemasukan atau pengeluaran manual ke dalam buku kas.'}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={handleSubmit} className="grid gap-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="fin-type">Tipe Transaksi</Label>
                            <Select
                                value={data.type}
                                onValueChange={handleTypeChange}
                                items={TYPE_OPTIONS}
                            >
                                <SelectTrigger id="fin-type" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {TYPE_OPTIONS.map((opt) => (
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
                            <InputError message={errors.type} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="fin-category">Kategori</Label>
                            <Select
                                value={data.category}
                                onValueChange={handleCategoryChange}
                                items={activeCategoryOptions}
                            >
                                <SelectTrigger
                                    id="fin-category"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {activeCategoryOptions.map((opt) => (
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
                            <InputError message={errors.category} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid gap-1.5">
                            <Label htmlFor="fin-amount">Nominal (Rp)</Label>
                            <Input
                                id="fin-amount"
                                type="number"
                                min={1}
                                step={1}
                                value={data.amount}
                                onChange={(e) =>
                                    setData('amount', e.target.value)
                                }
                                placeholder="Contoh: 150000"
                                required
                            />
                            <InputError message={errors.amount} />
                        </div>

                        <div className="grid gap-1.5">
                            <Label htmlFor="fin-date">Tanggal Transaksi</Label>
                            <Input
                                id="fin-date"
                                type="date"
                                value={data.transaction_date}
                                onChange={(e) =>
                                    setData('transaction_date', e.target.value)
                                }
                                required
                            />
                            <InputError message={errors.transaction_date} />
                        </div>
                    </div>

                    {data.category === 'maintenance' && (
                        <div className="grid gap-1.5">
                            <Label htmlFor="fin-unit">
                                Unit Fisik (Opsional)
                            </Label>
                            <Select
                                value={data.equipment_unit_id}
                                onValueChange={(val) =>
                                    setData(
                                        'equipment_unit_id',
                                        val ?? NO_UNIT_VALUE,
                                    )
                                }
                                items={unitSelectItems}
                            >
                                <SelectTrigger id="fin-unit" className="w-full">
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectGroup>
                                        {unitSelectItems.map((opt) => (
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
                            <InputError message={errors.equipment_unit_id} />
                        </div>
                    )}

                    <div className="grid gap-1.5">
                        <Label htmlFor="fin-description">Keterangan</Label>
                        <Textarea
                            id="fin-description"
                            rows={3}
                            value={data.description}
                            onChange={(e) =>
                                setData('description', e.target.value)
                            }
                            placeholder="Contoh: Biaya jahit ulang flysheet tenda atau pembayaran listrik toko"
                            required
                        />
                        <InputError message={errors.description} />
                    </div>

                    <DialogFooter>
                        <Button
                            type="button"
                            variant="outline"
                            onClick={() => onOpenChange(false)}
                            disabled={processing}
                        >
                            Batal
                        </Button>
                        <Button type="submit" disabled={processing}>
                            {processing
                                ? 'Menyimpan...'
                                : isEditing
                                  ? 'Simpan Perubahan'
                                  : 'Simpan Transaksi'}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
