import { router, useForm } from '@inertiajs/react';
import { cn } from 'cn';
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
import type { ChangeEvent, DragEvent, SubmitEvent } from 'react';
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
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

const photoReloadProps = ['equipment', 'photos'];
const acceptedPhotoMimeTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
]);

type Props = {
    equipmentId: number;
    equipmentName: string;
    photos: EquipmentPhotoItem[];
};

type StagedFile = {
    file: File;
    previewUrl: string;
};

function StagedPhotoTile({
    item,
    disabled,
    onRemove,
}: {
    item: StagedFile;
    disabled: boolean;
    onRemove: () => void;
}) {
    const [loaded, setLoaded] = useState(false);
    const mountedRef = useRef(true);

    useEffect(() => {
        mountedRef.current = true;

        return () => {
            mountedRef.current = false;
        };
    }, []);

    const markLoaded = () => {
        if (mountedRef.current) {
            setLoaded(true);
        }
    };

    return (
        <div className="group relative aspect-4/3 overflow-hidden rounded-md border bg-muted">
            <img
                src={item.previewUrl}
                alt={item.file.name}
                onLoad={(event) => {
                    const image = event.currentTarget;

                    if (typeof image.decode === 'function') {
                        image
                            .decode()
                            .catch(() => {})
                            .finally(markLoaded);

                        return;
                    }

                    markLoaded();
                }}
                onError={markLoaded}
                className={cn(
                    'size-full object-cover transition-all duration-300',
                    !loaded && 'scale-105 blur-sm brightness-75',
                )}
            />

            <div
                aria-hidden={loaded}
                className={cn(
                    'absolute inset-0 flex flex-col items-center justify-center gap-1.5 bg-black/45 text-white backdrop-blur-[2px] transition-opacity duration-300',
                    loaded ? 'pointer-events-none opacity-0' : 'opacity-100',
                )}
            >
                <Spinner className="size-6 text-white" />
                <span className="text-xs font-medium">Memuat...</span>
            </div>

            {loaded && (
                <button
                    type="button"
                    onClick={onRemove}
                    disabled={disabled}
                    className="absolute top-1.5 right-1.5 flex size-6 items-center justify-center rounded-full bg-background/90 text-foreground shadow-xs hover:bg-background disabled:pointer-events-none disabled:opacity-50"
                    aria-label={`Hapus ${item.file.name} dari antrean`}
                >
                    <X className="size-3.5" />
                </button>
            )}
        </div>
    );
}

function GalleryPhotoImage({ src, alt }: { src: string; alt: string }) {
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            <img
                ref={(image) => {
                    if (!loaded && image?.complete && image.naturalWidth > 0) {
                        setLoaded(true);
                    }
                }}
                src={src}
                alt={alt}
                className={cn(
                    'size-full object-cover transition-all duration-300',
                    !loaded && 'scale-105 blur-sm brightness-75',
                )}
                loading="lazy"
                decoding="async"
                onLoad={() => setLoaded(true)}
                onError={(event) => {
                    if (
                        event.currentTarget.getAttribute('src') !==
                        equipmentPlaceholder
                    ) {
                        event.currentTarget.src = equipmentPlaceholder;
                    }

                    setLoaded(true);
                }}
            />
            <div
                aria-hidden={loaded}
                className={cn(
                    'absolute inset-0 flex items-center justify-center bg-black/35 text-white backdrop-blur-[2px] transition-opacity duration-300',
                    loaded ? 'pointer-events-none opacity-0' : 'opacity-100',
                )}
            >
                <Spinner className="size-6 text-white" />
            </div>
        </>
    );
}

export function EquipmentPhotoGallery({
    equipmentId,
    equipmentName,
    photos,
}: Props) {
    const fileInputRef = useRef<HTMLInputElement | null>(null);
    const stagedFilesRef = useRef<StagedFile[]>([]);
    const [stagedFiles, setStagedFiles] = useState<StagedFile[]>([]);
    const [selectionNotice, setSelectionNotice] = useState<string | null>(null);
    const [isDragging, setIsDragging] = useState(false);
    const [busyPhotoId, setBusyPhotoId] = useState<number | null>(null);
    const [reordering, setReordering] = useState(false);
    const [deleteTarget, setDeleteTarget] = useState<EquipmentPhotoItem | null>(
        null,
    );
    const [lastDeleteTarget, setLastDeleteTarget] =
        useState<EquipmentPhotoItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm<{ photos: File[] }>({
        photos: [],
    });

    if (deleteTarget !== null && deleteTarget !== lastDeleteTarget) {
        setLastDeleteTarget(deleteTarget);
    }

    const displayDeleteTarget = deleteTarget ?? lastDeleteTarget;
    const isBusy =
        form.processing || busyPhotoId !== null || reordering || deleting;

    useEffect(() => {
        stagedFilesRef.current = stagedFiles;
    }, [stagedFiles]);

    useEffect(() => {
        return () => {
            stagedFilesRef.current.forEach((item) =>
                URL.revokeObjectURL(item.previewUrl),
            );
        };
    }, []);

    const stageFiles = (files: File[], rejectedTypeCount = 0) => {
        if (form.processing) {
            return;
        }

        const remainingSlots = Math.max(0, 10 - stagedFiles.length);
        const accepted = files.slice(0, remainingSlots);
        const overflowCount = Math.max(0, files.length - accepted.length);

        const notices: string[] = [];

        if (rejectedTypeCount > 0) {
            notices.push(
                `${rejectedTypeCount} berkas dilewati karena bukan format JPG, PNG, atau WebP.`,
            );
        }

        if (overflowCount > 0) {
            notices.push(
                `Maksimal 10 foto per unggahan (${overflowCount} foto tambahan dilewati).`,
            );
        }

        setSelectionNotice(notices.length > 0 ? notices.join(' ') : null);

        if (accepted.length === 0) {
            return;
        }

        const nextStaged = [
            ...stagedFiles,
            ...accepted.map((file) => ({
                file,
                previewUrl: URL.createObjectURL(file),
            })),
        ];

        setStagedFiles(nextStaged);
        form.setData(
            'photos',
            nextStaged.map((item) => item.file),
        );
        form.clearErrors();
    };

    const handleFileSelect = (event: ChangeEvent<HTMLInputElement>) => {
        const selected = Array.from(event.target.files ?? []);

        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }

        if (selected.length === 0) {
            return;
        }

        stageFiles(selected);
    };

    const handleDragEnter = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();

        if (!form.processing && stagedFiles.length < 10) {
            setIsDragging(true);
        }
    };

    const handleDragOver = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();

        if (!form.processing && stagedFiles.length < 10 && !isDragging) {
            setIsDragging(true);
        }
    };

    const handleDragLeave = (event: DragEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) {
            setIsDragging(false);
        }
    };

    const handleDrop = (event: DragEvent<HTMLDivElement>) => {
        event.preventDefault();
        setIsDragging(false);

        if (form.processing) {
            return;
        }

        const allDropped = Array.from(event.dataTransfer.files ?? []);

        if (allDropped.length === 0) {
            return;
        }

        const dropped = allDropped.filter(
            (file) => file.type === '' || acceptedPhotoMimeTypes.has(file.type),
        );
        const rejectedTypeCount = allDropped.length - dropped.length;

        stageFiles(dropped, rejectedTypeCount);
    };

    const handleRemoveStaged = (index: number) => {
        const target = stagedFiles[index];

        if (target) {
            URL.revokeObjectURL(target.previewUrl);
        }

        const nextStaged = stagedFiles.filter((_, idx) => idx !== index);
        setStagedFiles(nextStaged);
        setSelectionNotice(null);
        form.setData(
            'photos',
            nextStaged.map((item) => item.file),
        );
        form.clearErrors();
    };

    const handleClearStaged = () => {
        stagedFiles.forEach((item) => URL.revokeObjectURL(item.previewUrl));
        setStagedFiles([]);
        setSelectionNotice(null);
        form.setData('photos', []);
        form.clearErrors();
    };

    const handleUploadSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (stagedFiles.length === 0 || isBusy) {
            return;
        }

        form.post(EquipmentPhotoController.store.url(equipmentId), {
            forceFormData: true,
            only: photoReloadProps,
            preserveScroll: true,
            onSuccess: () => {
                stagedFilesRef.current.forEach((item) =>
                    URL.revokeObjectURL(item.previewUrl),
                );
                setStagedFiles([]);
                setSelectionNotice(null);
                form.reset();
            },
        });
    };

    const handleSetPrimary = (photo: EquipmentPhotoItem) => {
        if (isBusy) {
            return;
        }

        setBusyPhotoId(photo.id);
        router.patch(
            EquipmentPhotoController.setPrimary.url({
                equipment: equipmentId,
                photo: photo.id,
            }),
            {},
            {
                only: photoReloadProps,
                preserveScroll: true,
                onFinish: () => setBusyPhotoId(null),
            },
        );
    };

    const handleMovePhoto = (index: number, direction: -1 | 1) => {
        if (isBusy) {
            return;
        }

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
                only: photoReloadProps,
                preserveScroll: true,
                onFinish: () => setReordering(false),
            },
        );
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget || isBusy) {
            return;
        }

        setDeleting(true);
        router.delete(
            EquipmentPhotoController.destroy.url({
                equipment: equipmentId,
                photo: deleteTarget.id,
            }),
            {
                only: photoReloadProps,
                preserveScroll: true,
                onSuccess: () => {
                    setDeleteTarget(null);
                },
                onFinish: () => {
                    setDeleting(false);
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
                            disabled={form.processing}
                            onChange={handleFileSelect}
                            className="sr-only"
                            id="equipment-photo-upload"
                        />

                        <Empty
                            onDragEnter={handleDragEnter}
                            onDragOver={handleDragOver}
                            onDragLeave={handleDragLeave}
                            onDrop={handleDrop}
                            className={cn(
                                'border bg-muted/30 px-6 py-8 transition-colors',
                                isDragging && 'border-primary bg-primary/5',
                            )}
                        >
                            <EmptyHeader className="max-w-md">
                                <EmptyMedia variant="icon">
                                    <ImagePlus />
                                </EmptyMedia>
                                <EmptyTitle className="text-base">
                                    {isDragging
                                        ? 'Lepaskan foto di sini'
                                        : `Pilih atau seret foto untuk ${equipmentName}`}
                                </EmptyTitle>
                                <EmptyDescription>
                                    Gunakan foto yang jelas dari beberapa sudut
                                    agar penyewa dapat melihat kondisi alat.
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        fileInputRef.current?.click()
                                    }
                                    disabled={
                                        form.processing ||
                                        stagedFiles.length >= 10
                                    }
                                >
                                    <Upload data-icon="inline-start" />
                                    Pilih Foto
                                </Button>
                            </EmptyContent>
                        </Empty>

                        {firstFileError && (
                            <InputError message={firstFileError} />
                        )}

                        {selectionNotice && (
                            <p
                                role="status"
                                className="text-xs text-muted-foreground"
                            >
                                {selectionNotice}
                            </p>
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
                                        <StagedPhotoTile
                                            key={item.previewUrl}
                                            item={item}
                                            disabled={form.processing}
                                            onRemove={() =>
                                                handleRemoveStaged(index)
                                            }
                                        />
                                    ))}
                                </div>

                                <div className="flex justify-end">
                                    <Button type="submit" disabled={isBusy}>
                                        {form.processing && (
                                            <Spinner data-icon="inline-start" />
                                        )}
                                        Unggah Foto
                                    </Button>
                                </div>
                            </div>
                        )}
                    </form>
                </CardContent>
            </Card>

            {photos.length === 0 ? (
                <Card className="py-0">
                    <Empty className="border-0 px-6 py-12">
                        <EmptyHeader className="max-w-md">
                            <EmptyMedia variant="icon">
                                <Images />
                            </EmptyMedia>
                            <EmptyTitle className="text-base">
                                Belum ada foto alat
                            </EmptyTitle>
                            <EmptyDescription>
                                Unggah foto peralatan agar tampil pada kartu
                                katalog dan galeri detail alat untuk calon
                                penyewa.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                </Card>
            ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 2xl:grid-cols-5">
                    {photos.map((photo, index) => (
                        <Card
                            key={photo.id}
                            className="gap-0 overflow-hidden py-0"
                        >
                            <div className="relative aspect-4/3 w-full overflow-hidden bg-muted">
                                <GalleryPhotoImage
                                    src={photo.url}
                                    alt={`Foto ${index + 1} ${equipmentName}`}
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

                            <CardFooter className="justify-between gap-2 border-t p-2.5 [.border-t]:pt-2.5">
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
                                        onClick={() => setDeleteTarget(photo)}
                                        className="text-destructive hover:bg-destructive/10 hover:text-destructive"
                                        aria-label="Hapus foto"
                                    >
                                        <Trash2 />
                                    </Button>
                                </div>
                            </CardFooter>
                        </Card>
                    ))}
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
                            {displayDeleteTarget?.is_primary &&
                            photos.length > 1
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
