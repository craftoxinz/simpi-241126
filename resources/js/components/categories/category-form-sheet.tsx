import { useForm } from '@inertiajs/react';
import { cn } from 'cn';
import { RefreshCw, X } from 'lucide-react';
import type { FormEvent } from 'react';
import { useEffect, useState } from 'react';
import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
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
import { categoryIconOptions, slugifyCategoryName } from '@/lib/category-icons';

export type CategoryItem = {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    icon: string | null;
    created_at: string | null;
    updated_at: string | null;
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    category: CategoryItem | null;
};

export function CategoryFormSheet({ open, onOpenChange, category }: Props) {
    const isEditing = category !== null;
    const [isSlugManual, setIsSlugManual] = useState(isEditing);

    const form = useForm({
        name: category?.name ?? '',
        slug: category?.slug ?? '',
        description: category?.description ?? '',
        icon: category?.icon ?? '',
    });

    const { clearErrors, setData } = form;

    useEffect(() => {
        if (!open) {
            return;
        }

        clearErrors();
        setIsSlugManual(category !== null);
        setData({
            name: category?.name ?? '',
            slug: category?.slug ?? '',
            description: category?.description ?? '',
            icon: category?.icon ?? '',
        });
    }, [open, category, clearErrors, setData]);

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

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (isEditing) {
            form.submit(CategoryController.update(category.id), {
                preserveScroll: true,
                onSuccess: () => {
                    onOpenChange(false);
                },
            });

            return;
        }

        form.submit(CategoryController.store(), {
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
                        {isEditing ? 'Edit Kategori' : 'Tambah Kategori'}
                    </SheetTitle>
                    <SheetDescription>
                        {isEditing
                            ? 'Perbarui nama, slug, deskripsi, atau ikon kategori peralatan.'
                            : 'Tambahkan kategori baru untuk mengelompokkan peralatan camping di katalog.'}
                    </SheetDescription>
                </SheetHeader>

                <Separator />

                <form
                    onSubmit={handleSubmit}
                    className="flex min-h-0 flex-1 flex-col"
                >
                    <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="category-name" required>
                                Nama kategori
                            </FormLabel>
                            <Input
                                id="category-name"
                                name="name"
                                value={form.data.name}
                                onChange={(event) =>
                                    handleNameChange(event.target.value)
                                }
                                placeholder="Contoh: Tenda"
                                maxLength={100}
                                aria-invalid={Boolean(form.errors.name)}
                                required
                                autoFocus
                            />
                            <InputError message={form.errors.name} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <FormLabel htmlFor="category-slug" required>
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
                                id="category-slug"
                                name="slug"
                                value={form.data.slug}
                                onChange={(event) =>
                                    handleSlugChange(event.target.value)
                                }
                                placeholder="contoh: tenda"
                                maxLength={120}
                                className="font-mono text-sm"
                                aria-invalid={Boolean(form.errors.slug)}
                                required
                            />
                            <p className="text-xs text-muted-foreground">
                                Digunakan untuk URL dan filter kategori pada
                                katalog alat.
                            </p>
                            <InputError message={form.errors.slug} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <FormLabel htmlFor="category-description" optional>
                                Deskripsi
                            </FormLabel>
                            <Textarea
                                id="category-description"
                                name="description"
                                value={form.data.description}
                                onChange={(event) =>
                                    form.setData(
                                        'description',
                                        event.target.value,
                                    )
                                }
                                placeholder="Deskripsi singkat peralatan dalam kategori ini..."
                                rows={3}
                                maxLength={500}
                                aria-invalid={Boolean(form.errors.description)}
                            />
                            <InputError message={form.errors.description} />
                        </div>

                        <div className="flex flex-col gap-2">
                            <div className="flex items-center justify-between gap-2">
                                <FormLabel optional>Ikon</FormLabel>
                                {form.data.icon !== '' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        onClick={() => form.setData('icon', '')}
                                        className="text-muted-foreground"
                                    >
                                        <X data-icon="inline-start" />
                                        Hapus ikon
                                    </Button>
                                )}
                            </div>
                            <div
                                role="radiogroup"
                                aria-label="Pilih ikon kategori"
                                className="grid grid-cols-4 gap-2"
                            >
                                {categoryIconOptions.map((option) => {
                                    const IconComponent = option.icon;
                                    const isSelected =
                                        form.data.icon === option.value;

                                    return (
                                        <button
                                            key={option.value}
                                            type="button"
                                            role="radio"
                                            aria-checked={isSelected}
                                            onClick={() =>
                                                form.setData(
                                                    'icon',
                                                    isSelected
                                                        ? ''
                                                        : option.value,
                                                )
                                            }
                                            className={cn(
                                                'flex flex-col items-center justify-center gap-1.5 rounded-lg border px-2 py-2.5 text-xs transition-colors outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50',
                                                isSelected
                                                    ? 'border-primary bg-accent font-medium text-accent-foreground'
                                                    : 'border-border bg-background text-muted-foreground hover:bg-muted hover:text-foreground',
                                            )}
                                        >
                                            <IconComponent className="size-4" />
                                            <span className="truncate">
                                                {option.label}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>
                            <InputError message={form.errors.icon} />
                        </div>
                    </div>

                    <Separator />

                    <SheetFooter>
                        <Button type="submit" disabled={form.processing}>
                            {form.processing && (
                                <Spinner data-icon="inline-start" />
                            )}
                            {isEditing ? 'Simpan Perubahan' : 'Tambah Kategori'}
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
