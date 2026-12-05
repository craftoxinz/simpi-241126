import { useForm } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useEffect, useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import type {
    CategoryOption,
    EquipmentBase,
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
import { slugifyCategoryName } from '@/lib/category-icons';

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    equipment: EquipmentBase | null;
    categories: CategoryOption[];
};

export function EquipmentFormSheet({
    open,
    onOpenChange,
    equipment,
    categories,
}: Props) {
    const isEditing = equipment !== null;
    const [isSlugManual, setIsSlugManual] = useState(isEditing);

    const form = useForm({
        category_id: equipment ? String(equipment.category_id) : '',
        name: equipment?.name ?? '',
        slug: equipment?.slug ?? '',
        description: equipment?.description ?? '',
        specifications: equipment?.specifications ?? '',
        capacity: equipment?.capacity ?? '',
        price_per_day:
            equipment !== null ? String(equipment.price_per_day) : '',
        is_active: equipment?.is_active ?? true,
    });

    const { clearErrors, setData } = form;

    useEffect(() => {
        if (!open) {
            return;
        }

        clearErrors();
        setIsSlugManual(equipment !== null);
        setData({
            category_id: equipment ? String(equipment.category_id) : '',
            name: equipment?.name ?? '',
            slug: equipment?.slug ?? '',
            description: equipment?.description ?? '',
            specifications: equipment?.specifications ?? '',
            capacity: equipment?.capacity ?? '',
            price_per_day:
                equipment !== null ? String(equipment.price_per_day) : '',
            is_active: equipment?.is_active ?? true,
        });
    }, [open, equipment, clearErrors, setData]);

    const handleNameChange = (nextName: string) => {
        if (!isSlugManual) {
            form.setData((previous) => ({
                ...previous,
                name: nextName,
                slug: slugifyCategoryName(nextName),
            }));

            return;
        }

        form.setData('name', nextName);
    };

    const handleSlugChange = (nextSlug: string) => {
        setIsSlugManual(true);
        form.setData('slug', nextSlug);
    };

    const handleRegenerateSlug = () => {
        setIsSlugManual(false);
        form.setData('slug', slugifyCategoryName(form.data.name));
    };

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isEditing) {
            form.submit(EquipmentController.update(equipment.id), {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                },
            });

            return;
        }

        form.submit(EquipmentController.store(), {
            preserveScroll: true,
            onSuccess: () => {
                onOpenChange(false);
            },
        });
    };

    const categorySelectItems = categories.map((category) => ({
        label: category.name,
        value: String(category.id),
    }));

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
                className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-lg"
            >
                <SheetHeader className="pr-12">
                    <SheetTitle>
                        {isEditing ? 'Edit Alat' : 'Tambah Alat'}
                    </SheetTitle>
                    <SheetDescription>
                        {isEditing
                            ? 'Perbarui informasi jenis/model alat pada katalog dan inventaris.'
                            : 'Tambahkan jenis atau model peralatan camping baru ke daftar inventaris.'}
                    </SheetDescription>
                </SheetHeader>

                <Separator />

                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="equipment-category" required>
                                Kategori
                            </FormLabel>
                            <Select
                                items={categorySelectItems}
                                value={form.data.category_id || null}
                                onValueChange={(value) => {
                                    form.setData('category_id', value ?? '');
                                }}
                                disabled={categories.length === 0}
                            >
                                <SelectTrigger
                                    id="equipment-category"
                                    className="w-full"
                                    aria-invalid={Boolean(
                                        form.errors.category_id,
                                    )}
                                >
                                    <SelectValue placeholder="Pilih kategori alat" />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        {categorySelectItems.map((item) => (
                                            <SelectItem
                                                key={item.value}
                                                value={item.value}
                                            >
                                                {item.label}
                                            </SelectItem>
                                        ))}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>
                            {categories.length === 0 && (
                                <p className="text-xs text-destructive">
                                    Belum ada kategori alat. Tambahkan kategori
                                    terlebih dahulu.
                                </p>
                            )}
                            <InputError message={form.errors.category_id} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="equipment-name" required>
                                Nama alat
                            </FormLabel>
                            <Input
                                id="equipment-name"
                                name="name"
                                value={form.data.name}
                                onChange={(event) =>
                                    handleNameChange(event.target.value)
                                }
                                placeholder="Contoh: Tenda Dome Eiger 4 Orang"
                                maxLength={150}
                                aria-invalid={Boolean(form.errors.name)}
                                required
                                autoFocus
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <FormLabel htmlFor="equipment-slug" required>
                                    Slug
                                </FormLabel>
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={handleRegenerateSlug}
                                    disabled={form.data.name.trim() === ''}
                                    className="text-muted-foreground"
                                >
                                    <RefreshCw data-icon="inline-start" />
                                    Dari nama
                                </Button>
                            </div>
                            <Input
                                id="equipment-slug"
                                name="slug"
                                value={form.data.slug}
                                onChange={(event) =>
                                    handleSlugChange(event.target.value)
                                }
                                placeholder="contoh: tenda-dome-eiger-4-orang"
                                maxLength={170}
                                className="font-mono text-sm"
                                aria-invalid={Boolean(form.errors.slug)}
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                Digunakan untuk URL detail alat di katalog.
                            </p>
                            <InputError message={form.errors.slug} />
                        </div>

                        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                            <div className="flex flex-col gap-2">
                                <FormLabel htmlFor="equipment-price" required>
                                    Harga sewa / hari (Rp)
                                </FormLabel>
                                <Input
                                    id="equipment-price"
                                    type="number"
                                    name="price_per_day"
                                    value={form.data.price_per_day}
                                    onChange={(event) =>
                                        form.setData(
                                            'price_per_day',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="55000"
                                    min={0}
                                    step="1000"
                                    aria-invalid={Boolean(
                                        form.errors.price_per_day,
                                    )}
                                    required
                                />
                                <InputError
                                    message={form.errors.price_per_day}
                                />
                            </div>

                            <div className="flex flex-col gap-2">
                                <FormLabel
                                    htmlFor="equipment-capacity"
                                    optional
                                >
                                    Kapasitas
                                </FormLabel>
                                <Input
                                    id="equipment-capacity"
                                    name="capacity"
                                    value={form.data.capacity}
                                    onChange={(event) =>
                                        form.setData(
                                            'capacity',
                                            event.target.value,
                                        )
                                    }
                                    placeholder="Contoh: 4 orang / 60L"
                                    maxLength={50}
                                    aria-invalid={Boolean(form.errors.capacity)}
                                />
                                <InputError message={form.errors.capacity} />
                            </div>
                        </div>

                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="equipment-description" optional>
                                Deskripsi
                            </FormLabel>
                            <Textarea
                                id="equipment-description"
                                name="description"
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                                placeholder="Ringkasan kegunaan dan keunggulan alat..."
                                rows={3}
                                maxLength={2000}
                                aria-invalid={Boolean(form.errors.description)}
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <FormLabel
                                htmlFor="equipment-specifications"
                                optional
                            >
                                Spesifikasi teknis
                            </FormLabel>
                            <Textarea
                                id="equipment-specifications"
                                name="specifications"
                                value={form.data.specifications}
                                onChange={(event) =>
                                    form.setData(
                                        'specifications',
                                        event.target.value,
                                    )
                                }
                                placeholder="Dimensi, bahan, berat, kelengkapan paket..."
                                rows={4}
                                maxLength={2000}
                                aria-invalid={Boolean(
                                    form.errors.specifications,
                                )}
                            />
                            <InputError message={form.errors.specifications} />
                        </div>

                        <div className="flex items-start gap-3 rounded-lg border p-3">
                            <Checkbox
                                id="equipment-is-active"
                                checked={form.data.is_active}
                                onCheckedChange={(checked) =>
                                    form.setData('is_active', checked === true)
                                }
                                className="mt-0.5"
                            />
                            <div className="flex flex-col gap-1">
                                <Label
                                    htmlFor="equipment-is-active"
                                    className="cursor-pointer font-medium"
                                >
                                    Tampilkan di katalog publik
                                </Label>
                                <p className="text-xs text-muted-foreground">
                                    Hapus centang jika jenis alat ini sementara
                                    disembunyikan dari katalog.
                                </p>
                            </div>
                        </div>
                    </div>

                    <Separator />

                    <SheetFooter>
                        <Button
                            type="submit"
                            disabled={
                                form.processing || categories.length === 0
                            }
                        >
                            {form.processing && (
                                <Spinner data-icon="inline-start" />
                            )}
                            {isEditing ? 'Simpan Perubahan' : 'Tambah Alat'}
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
