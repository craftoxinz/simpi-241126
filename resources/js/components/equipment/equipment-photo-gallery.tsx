import { router, useForm } from '@inertiajs/react';
import {
    ArrowLeft,
    ArrowRight,
    ImagePlus,
    Images,
    Star,
    Trash2,
    Upload,
    X,
} from 'lucide-react';
import type { ChangeEvent, SubmitEvent } from 'react';
import { useEffect, useRef, useState } from 'react';
import EquipmentPhotoController from '@/actions/App/Http/Controllers/EquipmentPhotoController';
import type { EquipmentPhotoItem } from '@/components/equipment/types';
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
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';

type Props = {
    equipmentId: number;
    equipmentName: string;
    photos: EquipmentPhotoItem[];
};

type StagedFile = {
    file: File;
    previewUrl: string;
};

export function EquipmentPhotoGallery({
    equipmentId,
    equipmentName,
    photos,
}: Props) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
    const [busyPhotoId, setBusyPhotoId] = useState<number | null>(null);
    const [reordering, setReordering] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<EquipmentPhotoItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const form = useForm<{ photos: File[] }>({
        photos: [],
    });

    useEffect(() => {
        return () => {
            stagedFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        };
    }, [stagedFiles]);

    const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
        const selected = Array.from(event.target.files ?? []);

        if (selected.length === 0) {
            return;
        }

        const nextStaged = [
            ...stagedFiles,
            ...selected.map((file) => ({
                file,
                previewUrl: URL.createObjectURL(file),
            })),
        ].slice(0, 10);

        setStagedFiles(nextStaged);
        form.setData(
            'photos',
            nextStaged.map((item) => item.file),
        );
        form.clearErrors();

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleRemoveStaged = (index: number) => {
        const target = stagedFiles[index];

        if (target) {
            URL.revokeObjectURL(target.previewUrl);
        }

        const nextStaged = stagedFiles.filter((_, idx) => idx !== index);
        setStagedFiles(nextStaged);
        form.setData(
            'photos',
            nextStaged.map((item) => item.file),
        );
    };

    const handleClearStaged = () => {
        stagedFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        setStagedFiles([]);
        form.setData('photos', []);
        form.clearErrors();
    };

    const handleUploadSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (stagedFiles.length === 0) {
            return;
        }

        form.post(EquipmentPhotoController.store.url(equipmentId), {
            forceFormData: true,
            preserveScroll: true,
            onSuccess: () => {
                stagedFiles.forEach((item) =>
                    URL.revokeObjectURL(item.previewUrl),
                );
                setStagedFiles([]);
                form.reset();
            },
        });
    };

    const handleSetPrimary = (photo: EquipmentPhotoItem) => {
        setBusyPhotoId(photo.id);
        router.patch(
            EquipmentPhotoController.setPrimary.url({
                equipment: equipmentId,
                photo: photo.id,
            }),
            {},
            {
                preserveScroll: true,
                onFinish: () => setBusyPhotoId(null),
            },
        );
    };

    const handleMovePhoto = (index: number, direction: -1 | 1) => {
        const targetIndex = index + direction;

        if (targetIndex < 0 || targetIndex >= photos.length) {
            return;
        }

        const nextOrder = [...photos];
        const [moved] = nextOrder.splice(index, 1);
        nextOrder.splice(targetIndex, 0, moved);

        setReordering(true);
        router.patch(
            EquipmentPhotoController.reorder.url(equipmentId),
            {
                photo_ids: nextOrder.map((photo) => photo.id),
            },
            {
                preserveScroll: true,
                onFinish: () => setReordering(false),
            },
        );
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(
            EquipmentPhotoController.destroy.url({
                equipment: equipmentId,
                photo: deleteTarget.id,
            }),
            {
                preserveScroll: true,
                onFinish: () => {
                    setDeleting(false);
                    setDeleteTarget(null);
                },
            },
        );
    };

    const firstFileError = Object.entries(form.errors).find(([key]) =>
        key.startsWith('photos'),
    )?.[1];

    return (
        <div className="flex flex-col gap-6">
            <Card>
                <CardHeader>
                    <CardTitle>Unggah Foto Alat</CardTitle>
                    <CardDescription>
                        Format JPG, PNG, atau WebP maksimal 4 MB per foto
                        (hingga 10 foto sekaligus). Foto pertama otomatis
                        menjadi foto utama katalog.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form
                        onSubmit={handleUploadSubmit}
                        className="flex flex-col gap-4"
                    >
                        <input
                            ref={fileInputRef}
                            type="file"
                            accept="image/jpeg,image/png,image/webp"
                            multiple
                            onChange={handleFileSelect}
                            className="sr-only"
                            id="equipment-photo-upload"
                        />

                        <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed bg-muted/30 p-6 text-center">
                            <div className="flex size-10 items-center justify-center rounded-full border bg-background text-muted-foreground">
                                <ImagePlus className="size-5" />
                            </div>
                            <div className="flex flex-col gap-1">
                                <p className="text-sm font-medium">
                                    Pilih satu atau beberapa foto untuk{' '}
                                    {equipmentName}
                                </p>
                                <p className="text-xs text-muted-foreground">
                                    Gunakan foto yang jelas dari beberapa sudut
                                    agar penyewa dapat melihat kondisi alat.
                                </p>
                            </div>
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => fileInputRef.current?.click()}
                                disabled={form.processing}
                            >
                                <Upload data-icon="inline-start" />
                                Pilih Foto
                            </Button>
                        </div>

                        {firstFileError && (
                            <InputError message={firstFileError} />
                        )}

                        {stagedFiles.length > 0 && (
                            <div className="flex flex-col gap-3 rounded-lg border p-4">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-medium">
                                        {stagedFiles.length} foto siap diunggah
                                    </p>
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="xs"
                                        onClick={handleClearStaged}
                                        disabled={form.processing}
                                    >
                                        Bersihkan
                                    </Button>
                                </div>

                                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 md:grid-cols-5">
                                    {stagedFiles.map((item, index) => (
                                        <div
                                            key={`${item.file.name}-${index}`}
                                            className="group relative overflow-hidden rounded-md border bg-muted"
                                        >
                                            <img
                                                src={item.previewUrl}
                                                alt={item.file.name}
                                                className="aspect-4/3 w-full object-cover"
                                            />
                                            <button
                                                type="button"
                                                onClick={() =>
                                                    handleRemoveStaged(index)
                                                }
                                                disabled={form.processing}
                                                className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-xs hover:bg-background"
                                                aria-label={`Hapus ${item.file.name} dari antrean`}
                                            >
                                                <X className="size-3.5" />
                                            </button>
                                        </div>
                                    ))}
                                </div>

                                <div className="flex justify-end">
                                    <Button
                                        type="submit"
                                        disabled={form.processing}
                                    >
                                        {form.processing && (
                                            <Spinner data-icon="inline-start" />
                                        )}
                                        Unggah {stagedFiles.length} Foto
                                    </Button>
                                </div>
                            </div>
                        )}
                    </form>
                </CardContent>
            </Card>

            {photos.length === 0 ? (
                <div className="overflow-hidden rounded-lg border">
                    <Empty className="border-0 py-14">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <Images />
                            </EmptyMedia>
                            <EmptyTitle>Belum ada foto alat</EmptyTitle>
                            <EmptyDescription>
                                Unggah foto peralatan agar tampil pada kartu
                                katalog dan galeri detail alat untuk calon
                                penyewa.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </div>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {photos.map((photo, index) => {
                        const isBusy = busyPhotoId === photo.id || reordering;

                        return (
                            <Card
                                key={photo.id}
                                className="overflow-hidden py-0"
                            >
                                <div className="relative aspect-4/3 w-full overflow-hidden bg-muted">
                                    <img
                                        src={photo.url}
                                        alt={`Foto ${index + 1} ${equipmentName}`}
                                        className="size-full object-cover"
                                        loading="lazy"
                                    />
                                    <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                                        {photo.is_primary && (
                                            <Badge variant="default">
                                                <Star data-icon="inline-start" />
                                                Foto Utama
                                            </Badge>
                                        )}
                                        <Badge
                                            variant="secondary"
                                            className="tabular-nums"
                                        >
                                            #{index + 1}
                                        </Badge>
                                    </div>
                                </div>

                                <CardFooter className="flex items-center justify-between gap-2 border-t p-3">
                                    <div className="flex items-center gap-1">
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon-sm"
                                            disabled={index === 0 || isBusy}
                                            onClick={() =>
                                                handleMovePhoto(index, -1)
                                            }
                                            aria-label="Geser foto ke kiri"
                                        >
                                            <ArrowLeft />
                                        </Button>
                                        <Button
                                            type="button"
                                            variant="outline"
                                            size="icon-sm"
                                            disabled={
                                                index === photos.length - 1 ||
                                                isBusy
                                            }
                                            onClick={() =>
                                                handleMovePhoto(index, 1)
                                            }
                                            aria-label="Geser foto ke kanan"
                                        >
                                            <ArrowRight />
                                        </Button>
                                    </div>

                                    <div className="flex items-center gap-1.5">
                                        {!photo.is_primary && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                disabled={isBusy}
                                                onClick={() =>
                                                    handleSetPrimary(photo)
                                                }
                                            >
                                                {busyPhotoId === photo.id ? (
                                                    <Spinner data-icon="inline-start" />
                                                ) : (
                                                    <Star data-icon="inline-start" />
                                                )}
                                                Utama
                                            </Button>
                                        )}
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="icon-sm"
                                            disabled={isBusy}
                                            onClick={() =>
                                                setDeleteTarget(photo)
                                            }
                                            className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                            aria-label="Hapus foto"
                                        >
                                            <Trash2 />
                                        </Button>
                                    </div>
                                </CardFooter>
                            </Card>
                        );
                    })}
                </div>
            )}

            <AlertDialog
                open={deleteTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !deleting) {
                        setDeleteTarget(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus foto alat?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Foto ini akan dihapus permanen dari penyimpanan.
                            {deleteTarget?.is_primary && photos.length > 1
                                ? ' Foto berikutnya akan otomatis dijadikan foto utama.'
                                : ''}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deleting}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={deleting}
                            onClick={handleConfirmDelete}
                        >
                            {deleting && <Spinner data-icon="inline-start" />}
                            Ya, Hapus
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </div>
    );
}
