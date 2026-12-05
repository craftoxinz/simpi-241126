import { router } from '@inertiajs/react';
import { RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
import type { CategoryItem } from '@/components/categories/category-form-sheet';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';

export type CategoryOption = {
    id: number;
    name: string;
};

type Props = {
    category: CategoryItem | null;
    categoryOptions?: CategoryOption[];
    onClose: () => void;
};

function formatReferencedEquipmentSummary(category: CategoryItem): string {
    const active = category.equipment_count;
    const archived = category.archived_equipment_count;

    if (active > 0 && archived > 0) {
        return `${active.toLocaleString('id-ID')} alat aktif dan ${archived.toLocaleString('id-ID')} alat terarsip`;
    }

    if (archived > 0) {
        return `${archived.toLocaleString('id-ID')} alat terarsip`;
    }

    return `${active.toLocaleString('id-ID')} alat`;
}

export function CategoryDeleteDialog({
    category,
    categoryOptions,
    onClose,
}: Props) {
    const isOpen = category !== null;
    const currentCategoryId = category?.id ?? null;

    const [lastCategory, setLastCategory] = useState<CategoryItem | null>(
        category,
    );
    const [previousOpen, setPreviousOpen] = useState(isOpen);
    const [previousCategoryId, setPreviousCategoryId] = useState<number | null>(
        currentCategoryId,
    );
    const [replacementCategoryId, setReplacementCategoryId] = useState('');
    const [deleteError, setDeleteError] = useState<string | null>(null);
    const [optionsError, setOptionsError] = useState<string | null>(null);
    const [deleting, setDeleting] = useState(false);

    if (category !== null && category !== lastCategory) {
        setLastCategory(category);
    }

    if (
        (isOpen && !previousOpen) ||
        (isOpen && category.id !== previousCategoryId)
    ) {
        setPreviousCategoryId(category.id);
        setReplacementCategoryId('');
        setDeleteError(null);
        setOptionsError(null);
    }

    if (isOpen !== previousOpen) {
        setPreviousOpen(isOpen);
    }

    const displayCategory = category ?? lastCategory;
    const totalReferencedEquipment =
        (displayCategory?.equipment_count ?? 0) +
        (displayCategory?.archived_equipment_count ?? 0);
    const needsReplacement = totalReferencedEquipment > 0;
    const isLoadingOptions =
        displayCategory !== null &&
        needsReplacement &&
        categoryOptions === undefined &&
        optionsError === null;

    useEffect(() => {
        if (
            currentCategoryId === null ||
            !needsReplacement ||
            categoryOptions !== undefined ||
            optionsError !== null
        ) {
            return;
        }

        let cancelled = false;
        let cancelReload: (() => void) | null = null;

        router.reload({
            only: ['categoryOptions'],
            onCancelToken: (token) => {
                cancelReload = () => token.cancel();
            },
            onError: () => {
                if (!cancelled) {
                    setOptionsError('Gagal memuat daftar kategori pengganti.');
                }
            },
            onHttpException: () => {
                if (!cancelled) {
                    setOptionsError('Gagal memuat daftar kategori pengganti.');
                }

                return false;
            },
            onNetworkError: () => {
                if (!cancelled) {
                    setOptionsError(
                        'Koneksi terputus saat memuat daftar kategori pengganti.',
                    );
                }

                return false;
            },
        });

        return () => {
            cancelled = true;
            cancelReload?.();
        };
    }, [currentCategoryId, needsReplacement, categoryOptions, optionsError]);

    const replacementSelectItems =
        displayCategory && needsReplacement && categoryOptions
            ? categoryOptions
                  .filter((option) => option.id !== displayCategory.id)
                  .map((option) => ({
                      label: option.name,
                      value: String(option.id),
                  }))
            : [];
    const hasReplacementOptions = replacementSelectItems.length > 0;
    const showReplacementSelect =
        needsReplacement &&
        !isLoadingOptions &&
        optionsError === null &&
        hasReplacementOptions;
    const referencedSummary = displayCategory
        ? formatReferencedEquipmentSummary(displayCategory)
        : '';
    const canSubmitDelete =
        !deleting &&
        (!needsReplacement ||
            (showReplacementSelect && replacementCategoryId !== ''));

    const handleClose = () => {
        if (deleting) {
            return;
        }

        onClose();
    };

    const handleConfirmDelete = () => {
        if (!category || !canSubmitDelete) {
            return;
        }

        setDeleting(true);
        setDeleteError(null);

        router.delete(CategoryController.destroy.url(category.id), {
            data: needsReplacement
                ? { replacement_category_id: Number(replacementCategoryId) }
                : {},
            preserveScroll: true,
            onError: (errors) => {
                const firstError =
                    errors.replacement_category_id ?? Object.values(errors)[0];

                setDeleteError(firstError ?? 'Gagal menghapus kategori.');
            },
            onSuccess: () => {
                onClose();
            },
            onFinish: () => {
                setDeleting(false);
            },
        });
    };

    return (
        <AlertDialog
            open={isOpen}
            onOpenChange={(open) => {
                if (!open) {
                    handleClose();
                }
            }}
        >
            <AlertDialogContent>
                <AlertDialogHeader>
                    <AlertDialogTitle>
                        {needsReplacement &&
                        (isLoadingOptions || hasReplacementOptions)
                            ? 'Pindahkan alat dan hapus kategori?'
                            : 'Hapus kategori?'}
                    </AlertDialogTitle>
                    <AlertDialogDescription>
                        {displayCategory && needsReplacement ? (
                            isLoadingOptions ? (
                                <>
                                    Kategori{' '}
                                    <span className="font-medium text-foreground">
                                        {displayCategory.name}
                                    </span>{' '}
                                    masih digunakan oleh{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {referencedSummary}
                                    </span>
                                    . Memuat daftar kategori pengganti...
                                </>
                            ) : optionsError !== null ? (
                                <>
                                    Kategori{' '}
                                    <span className="font-medium text-foreground">
                                        {displayCategory.name}
                                    </span>{' '}
                                    masih digunakan oleh{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {referencedSummary}
                                    </span>
                                    . Muat ulang daftar kategori pengganti untuk
                                    melanjutkan penghapusan.
                                </>
                            ) : hasReplacementOptions ? (
                                <>
                                    Kategori{' '}
                                    <span className="font-medium text-foreground">
                                        {displayCategory.name}
                                    </span>{' '}
                                    masih digunakan oleh{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {referencedSummary}
                                    </span>
                                    . Pilih kategori pengganti untuk memindahkan
                                    seluruh alat tersebut sebelum kategori ini
                                    dihapus permanen.
                                </>
                            ) : (
                                <>
                                    Kategori{' '}
                                    <span className="font-medium text-foreground">
                                        {displayCategory.name}
                                    </span>{' '}
                                    tidak dapat dihapus karena masih digunakan
                                    oleh{' '}
                                    <span className="font-medium text-foreground tabular-nums">
                                        {referencedSummary}
                                    </span>{' '}
                                    dan belum ada kategori lain sebagai tujuan
                                    pemindahan. Tambahkan kategori baru terlebih
                                    dahulu.
                                </>
                            )
                        ) : (
                            <>
                                Kategori{' '}
                                <span className="font-medium text-foreground">
                                    {displayCategory?.name}
                                </span>{' '}
                                akan dihapus permanen dari daftar kategori.
                                Tindakan ini tidak dapat dibatalkan.
                            </>
                        )}
                    </AlertDialogDescription>
                </AlertDialogHeader>

                {needsReplacement && isLoadingOptions && (
                    <div className="flex flex-col gap-2">
                        <Skeleton className="h-5 w-36" />
                        <Skeleton className="h-9 w-full" />
                    </div>
                )}

                {needsReplacement && optionsError !== null && (
                    <div className="flex flex-col items-start gap-2">
                        <InputError message={optionsError} />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => setOptionsError(null)}
                        >
                            <RefreshCw data-icon="inline-start" />
                            Coba lagi
                        </Button>
                    </div>
                )}

                {showReplacementSelect && (
                    <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="replacement-category" required>
                            Kategori pengganti
                        </FormLabel>
                        <Select
                            items={replacementSelectItems}
                            value={replacementCategoryId || null}
                            onValueChange={(value) => {
                                setReplacementCategoryId(value ?? '');
                                setDeleteError(null);
                            }}
                            disabled={deleting}
                        >
                            <SelectTrigger
                                id="replacement-category"
                                className="w-full"
                                aria-invalid={Boolean(deleteError)}
                            >
                                <SelectValue placeholder="Pilih kategori pengganti" />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {replacementSelectItems.map((item) => (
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
                        <InputError message={deleteError ?? undefined} />
                    </div>
                )}

                {!showReplacementSelect && deleteError !== null && (
                    <InputError message={deleteError} />
                )}

                <AlertDialogFooter>
                    <AlertDialogCancel disabled={deleting}>
                        Batal
                    </AlertDialogCancel>
                    <AlertDialogAction
                        variant="destructive"
                        disabled={!canSubmitDelete}
                        onClick={handleConfirmDelete}
                    >
                        {deleting && <Spinner data-icon="inline-start" />}
                        {needsReplacement &&
                        (isLoadingOptions || hasReplacementOptions)
                            ? 'Pindahkan & Hapus'
                            : 'Ya, Hapus'}
                    </AlertDialogAction>
                </AlertDialogFooter>
            </AlertDialogContent>
        </AlertDialog>
    );
}
