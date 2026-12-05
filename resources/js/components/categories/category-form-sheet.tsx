import { useForm } from '@inertiajs/react';
import { RefreshCw, X } from 'lucide-react';
import type { SubmitEvent } from 'react';
import { useId, useState } from 'react';
import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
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
    equipment_count: number;
    archived_equipment_count: number;
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    category: CategoryItem | null;
};

type FormBodyProps = {
    category: CategoryItem | null;
    onClose: () => void;
    onProcessingChange: (processing: boolean) => void;
};

function CategoryFormBody({
    category,
    onClose,
    onProcessingChange,
}: FormBodyProps) {
    const [targetCategory] = useState(category);
    const isEditing = targetCategory !== null;
    const [isSlugManual, setIsSlugManual] = useState(isEditing);
    const iconLabelId = useId();

    const form = useForm({
        name: targetCategory?.name ?? '',
        slug: targetCategory?.slug ?? '',
        description: targetCategory?.description ?? '',
        icon: targetCategory?.icon ?? '',
    });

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

        const options = {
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
            form.submit(CategoryController.update(targetCategory.id), options);

            return;
        }

        form.submit(CategoryController.store(), options);
    };

    return (
        <>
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
                            disabled={form.processing}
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
                                disabled={
                                    form.processing ||
                                    form.data.name.trim() === ''
                                }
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
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.slug)}
                            required
                        />
                        <p className="text-xs text-muted-foreground">
                            Digunakan untuk URL dan filter kategori pada katalog
                            alat.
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
                                form.setData('description', event.target.value)
                            }
                            placeholder="Deskripsi singkat peralatan dalam kategori ini..."
                            rows={3}
                            maxLength={500}
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.description)}
                        />
                        <InputError message={form.errors.description} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <div className="flex items-center justify-between gap-2">
                            <span
                                id={iconLabelId}
                                className="flex min-h-5 items-center gap-2 text-sm leading-none font-medium select-none"
                            >
                                Ikon
                                <Badge
                                    variant="secondary"
                                    className="font-normal text-muted-foreground"
                                >
                                    Opsional
                                </Badge>
                            </span>
                            {form.data.icon !== '' && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="xs"
                                    onClick={() => form.setData('icon', '')}
                                    disabled={form.processing}
                                    className="text-muted-foreground"
                                >
                                    <X data-icon="inline-start" />
                                    Hapus ikon
                                </Button>
                            )}
                        </div>
                        <RadioGroup
                            value={form.data.icon}
                            onValueChange={(value) =>
                                form.setData('icon', String(value))
                            }
                            disabled={form.processing}
                            aria-labelledby={iconLabelId}
                            aria-invalid={Boolean(form.errors.icon)}
                            className="grid grid-cols-4 gap-2"
                        >
                            {categoryIconOptions.map((option) => {
                                const IconComponent = option.icon;
                                const id = `category-icon-${option.value}`;

                                return (
                                    <FieldLabel
                                        key={option.value}
                                        htmlFor={id}
                                        className="relative min-w-0 cursor-pointer font-normal text-muted-foreground transition-colors has-data-checked:font-medium has-data-checked:text-foreground has-data-disabled:cursor-not-allowed has-data-disabled:opacity-50 *:data-[slot=field]:p-2.5"
                                    >
                                        <RadioGroupItem
                                            value={option.value}
                                            id={id}
                                            aria-invalid={Boolean(
                                                form.errors.icon,
                                            )}
                                            className="sr-only absolute size-px border-0 after:hidden"
                                        />
                                        <Field className="min-w-0 items-center justify-center gap-1.5 text-xs *:w-auto">
                                            <IconComponent className="size-4 shrink-0" />
                                            <span className="max-w-full truncate">
                                                {option.label}
                                            </span>
                                        </Field>
                                    </FieldLabel>
                                );
                            })}
                        </RadioGroup>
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
        </>
    );
}

export function CategoryFormSheet({ open, onOpenChange, category }: Props) {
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
                <CategoryFormBody
                    key={sessionKey}
                    category={category}
                    onClose={() => onOpenChange(false)}
                    onProcessingChange={setIsProcessing}
                />
            </SheetContent>
        </Sheet>
    );
}
