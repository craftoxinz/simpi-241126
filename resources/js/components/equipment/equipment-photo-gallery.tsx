import { router, useForm } from '@inertiajs/react';
import { cn } from 'cn';
import {
    AlertCircle,
    ArrowLeft,
    ArrowRight,
    Eye,
    ImagePlus,
    Images,
    MoreHorizontal,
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
import {
    Attachment,
    AttachmentAction,
    AttachmentActions,
    AttachmentContent,
    AttachmentDescription,
    AttachmentMedia,
    AttachmentTitle,
    AttachmentTrigger,
} from '@/components/ui/attachment';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
const maxPhotoSizeBytes = 4 * 1024 * 1024;
const acceptedPhotoMimeTypes = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
]);
const acceptedPhotoExtensions = new Set(['jpg', 'jpeg', 'png', 'webp']);

function isAcceptedPhotoFile(file: File): boolean {
    if (file.type !== '') {
        return acceptedPhotoMimeTypes.has(file.type);
    }

    const extension = file.name.split('.').pop()?.toLowerCase();

    return extension !== undefined && acceptedPhotoExtensions.has(extension);
}

type Props = {
    equipmentId: number;
    equipmentName: string;
    photos: EquipmentPhotoItem[];
};

type StagedFile = {
    file: File;
    previewUrl: string;
};

function formatFileSize(bytes: number): string {
    if (bytes < 1024) {
        return `${bytes} B`;
    }

    if (bytes < 1024 * 1024) {
        return `${Math.round(bytes / 1024)} KB`;
    }

    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function getFileExtension(file: File): string {
    const ext = file.name.split('.').pop()?.toLowerCase();

    if (ext === 'jpeg' || ext === 'jpg' || file.type === 'image/jpeg') {
        return 'JPG';
    }

    if (ext === 'png' || file.type === 'image/png') {
        return 'PNG';
    }

    if (ext === 'webp' || file.type === 'image/webp') {
        return 'WEBP';
    }

    return ext ? ext.toUpperCase() : 'IMG';
}

function formatPhotoMeta(photo: EquipmentPhotoItem, index: number): string {
    const parts = [`#${index + 1}`, photo.file_extension];

    if (photo.file_size !== null && photo.file_size > 0) {
        parts.push(formatFileSize(photo.file_size));
    }

    return parts.join(' · ');
}

function StagedThumbnail({ src, alt }: { src: string; alt: string }) {
    const [loaded, setLoaded] = useState(false);

    return (
        <>
            <img
                src={src}
                alt={alt}
                onLoad={() => setLoaded(true)}
                onError={() => setLoaded(true)}
                className={cn(
                    'size-full object-cover transition-opacity duration-200',
                    !loaded && 'opacity-0',
                )}
            />
            {!loaded && (
                <div
                    aria-hidden
                    className="absolute inset-0 flex items-center justify-center bg-muted"
                >
                    <Spinner />
                </div>
            )}
        </>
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
                <Spinner className="text-white" />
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
    const [previewPhoto, setPreviewPhoto] = useState<EquipmentPhotoItem | null>(
        null,
    );
    const [lastPreviewPhoto, setLastPreviewPhoto] =
        useState<EquipmentPhotoItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<EquipmentPhotoItem | null>(
        null,
    );
    const [lastDeleteTarget, setLastDeleteTarget] =
        useState<EquipmentPhotoItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const form = useForm<{ photos: File[] }>({
        photos: [],
    });

    if (previewPhoto !== null && previewPhoto !== lastPreviewPhoto) {
        setLastPreviewPhoto(previewPhoto);
    }

    if (deleteTarget !== null && deleteTarget !== lastDeleteTarget) {
        setLastDeleteTarget(deleteTarget);
    }

    const displayPreviewPhoto = previewPhoto ?? lastPreviewPhoto;
    const displayDeleteTarget = deleteTarget ?? lastDeleteTarget;
    const isBusy =
        form.processing || busyPhotoId !== null || reordering || deleting;
    const uploadPercentage =
        form.progress?.percentage !== undefined
            ? Math.round(form.progress.percentage)
            : null;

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

    const stageFiles = (files: File[]) => {
        if (form.processing) {
            return;
        }

        const validFiles: File[] = [];
        let rejectedTypeCount = 0;
        let rejectedSizeCount = 0;

        for (const file of files) {
            if (!isAcceptedPhotoFile(file)) {
                rejectedTypeCount += 1;
                continue;
            }

            if (file.size > maxPhotoSizeBytes) {
                rejectedSizeCount += 1;
                continue;
            }

            validFiles.push(file);
        }

        const remainingSlots = Math.max(0, 10 - stagedFiles.length);
        const accepted = validFiles.slice(0, remainingSlots);
        const overflowCount = Math.max(0, validFiles.length - accepted.length);

        const notices: string[] = [];

        if (rejectedTypeCount > 0) {
            notices.push(
                `${rejectedTypeCount} berkas dilewati karena bukan format JPG, PNG, atau WebP.`,
            );
        }

        if (rejectedSizeCount > 0) {
            notices.push(
                `${rejectedSizeCount} berkas dilewati karena ukurannya melebihi 4 MB.`,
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

        stageFiles(allDropped);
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
                onSuccess: () => {
                    if (previewPhoto?.id === photo.id) {
                        setPreviewPhoto({ ...photo, is_primary: true });
                    }
                },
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

        const deletedId = deleteTarget.id;

        setDeleting(true);
        router.delete(
            EquipmentPhotoController.destroy.url({
                equipment: equipmentId,
                photo: deletedId,
            }),
            {
                only: photoReloadProps,
                preserveScroll: true,
                onSuccess: () => {
                    setDeleteTarget(null);

                    if (previewPhoto?.id === deletedId) {
                        setPreviewPhoto(null);
                    }
                },
                onFinish: () => {
                    setDeleting(false);
                },
            },
        );
    };

    const formErrors = form.errors as Record<string, string | undefined>;
    const generalPhotoError = formErrors.photos;
    const previewIndex = displayPreviewPhoto
        ? photos.findIndex((photo) => photo.id === displayPreviewPhoto.id)
        : -1;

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

                        {generalPhotoError && (
                            <InputError message={generalPhotoError} />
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
                            <div className="flex flex-col gap-3">
                                <div className="flex items-center justify-between gap-2">
                                    <p className="text-sm font-medium">
                                        {form.processing
                                            ? `Mengunggah ${stagedFiles.length} foto...`
                                            : `${stagedFiles.length} foto siap diunggah`}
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

                                <div className="flex flex-wrap gap-3">
                                    {stagedFiles.map((item, index) => {
                                        const itemError =
                                            formErrors[`photos.${index}`];
                                        const attachmentState = form.processing
                                            ? 'uploading'
                                            : itemError
                                              ? 'error'
                                              : 'done';

                                        return (
                                            <Attachment
                                                key={item.previewUrl}
                                                orientation="vertical"
                                                state={attachmentState}
                                                className="w-36 has-data-[slot=attachment-content]:w-36"
                                            >
                                                {attachmentState === 'error' ? (
                                                    <AttachmentMedia variant="icon">
                                                        <AlertCircle />
                                                    </AttachmentMedia>
                                                ) : (
                                                    <AttachmentMedia variant="image">
                                                        <StagedThumbnail
                                                            src={
                                                                item.previewUrl
                                                            }
                                                            alt={item.file.name}
                                                        />
                                                        {attachmentState ===
                                                            'uploading' && (
                                                            <div
                                                                aria-hidden
                                                                className="absolute inset-0 flex items-center justify-center bg-black/35 text-white"
                                                            >
                                                                <Spinner className="text-white" />
                                                            </div>
                                                        )}
                                                    </AttachmentMedia>
                                                )}

                                                <AttachmentActions>
                                                    <AttachmentAction
                                                        type="button"
                                                        onClick={() =>
                                                            handleRemoveStaged(
                                                                index,
                                                            )
                                                        }
                                                        disabled={
                                                            form.processing
                                                        }
                                                        className="rounded-full bg-black/45 text-white backdrop-blur-xs hover:bg-black/65 hover:text-white"
                                                        aria-label={`Hapus ${item.file.name} dari antrean`}
                                                    >
                                                        <X />
                                                    </AttachmentAction>
                                                </AttachmentActions>

                                                <AttachmentContent>
                                                    <AttachmentTitle
                                                        title={item.file.name}
                                                    >
                                                        {item.file.name}
                                                    </AttachmentTitle>
                                                    <AttachmentDescription
                                                        title={itemError}
                                                    >
                                                        {attachmentState ===
                                                        'uploading'
                                                            ? uploadPercentage !==
                                                              null
                                                                ? `Mengunggah · ${uploadPercentage}%`
                                                                : 'Mengunggah...'
                                                            : (itemError ??
                                                              `${getFileExtension(item.file)} · ${formatFileSize(item.file.size)}`)}
                                                    </AttachmentDescription>
                                                </AttachmentContent>
                                            </Attachment>
                                        );
                                    })}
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
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:grid-cols-7">
                    {photos.map((photo, index) => {
                        const title =
                            photo.original_name ?? `Foto #${index + 1}`;
                        const meta = formatPhotoMeta(photo, index);
                        const isProcessingPhoto = busyPhotoId === photo.id;

                        return (
                            <Attachment
                                key={photo.id}
                                orientation="vertical"
                                state={
                                    isProcessingPhoto ? 'processing' : 'done'
                                }
                                className="w-full has-data-[slot=attachment-content]:w-full"
                            >
                                <AttachmentTrigger
                                    onClick={() => setPreviewPhoto(photo)}
                                    aria-label={`Lihat ${title}`}
                                />

                                <AttachmentMedia variant="image">
                                    <GalleryPhotoImage
                                        src={photo.url}
                                        alt={`${title} - ${equipmentName}`}
                                    />
                                    {photo.is_primary && (
                                        <Badge
                                            variant="default"
                                            className="pointer-events-none absolute top-2 left-2 z-10"
                                        >
                                            <Star data-icon="inline-start" />
                                            Utama
                                        </Badge>
                                    )}
                                </AttachmentMedia>

                                <AttachmentActions>
                                    <DropdownMenu>
                                        <DropdownMenuTrigger
                                            render={
                                                <AttachmentAction
                                                    variant="secondary"
                                                    disabled={isBusy}
                                                    className="bg-background/85 shadow-xs backdrop-blur-xs hover:bg-background"
                                                    aria-label={`Aksi untuk ${title}`}
                                                />
                                            }
                                        >
                                            {isProcessingPhoto ? (
                                                <Spinner />
                                            ) : (
                                                <MoreHorizontal />
                                            )}
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="end"
                                            className="w-auto"
                                        >
                                            <DropdownMenuGroup>
                                                <DropdownMenuItem
                                                    onClick={() =>
                                                        setPreviewPhoto(photo)
                                                    }
                                                >
                                                    <Eye />
                                                    Lihat Foto
                                                </DropdownMenuItem>
                                                {!photo.is_primary && (
                                                    <DropdownMenuItem
                                                        disabled={isBusy}
                                                        onClick={() =>
                                                            handleSetPrimary(
                                                                photo,
                                                            )
                                                        }
                                                    >
                                                        <Star />
                                                        Jadikan Foto Utama
                                                    </DropdownMenuItem>
                                                )}
                                                {photos.length > 1 && (
                                                    <>
                                                        <DropdownMenuItem
                                                            disabled={
                                                                index === 0 ||
                                                                isBusy
                                                            }
                                                            onClick={() =>
                                                                handleMovePhoto(
                                                                    index,
                                                                    -1,
                                                                )
                                                            }
                                                        >
                                                            <ArrowLeft />
                                                            Geser ke Kiri
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            disabled={
                                                                index ===
                                                                    photos.length -
                                                                        1 ||
                                                                isBusy
                                                            }
                                                            onClick={() =>
                                                                handleMovePhoto(
                                                                    index,
                                                                    1,
                                                                )
                                                            }
                                                        >
                                                            <ArrowRight />
                                                            Geser ke Kanan
                                                        </DropdownMenuItem>
                                                    </>
                                                )}
                                            </DropdownMenuGroup>
                                            <DropdownMenuSeparator />
                                            <DropdownMenuGroup>
                                                <DropdownMenuItem
                                                    variant="destructive"
                                                    disabled={isBusy}
                                                    onClick={() =>
                                                        setDeleteTarget(photo)
                                                    }
                                                >
                                                    <Trash2 />
                                                    Hapus Foto
                                                </DropdownMenuItem>
                                            </DropdownMenuGroup>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </AttachmentActions>

                                <AttachmentContent>
                                    <AttachmentTitle title={title}>
                                        {title}
                                    </AttachmentTitle>
                                    <AttachmentDescription>
                                        {meta}
                                    </AttachmentDescription>
                                </AttachmentContent>
                            </Attachment>
                        );
                    })}
                </div>
            )}

            <Dialog
                open={previewPhoto !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setPreviewPhoto(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-2xl">
                    {displayPreviewPhoto && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex min-w-0 items-center gap-2 pr-8 leading-snug">
                                    <span className="truncate py-0.5">
                                        {displayPreviewPhoto.original_name ??
                                            `Foto #${previewIndex >= 0 ? previewIndex + 1 : 1}`}
                                    </span>
                                    {displayPreviewPhoto.is_primary && (
                                        <Badge variant="default">
                                            <Star data-icon="inline-start" />
                                            Foto Utama
                                        </Badge>
                                    )}
                                </DialogTitle>
                                <DialogDescription>
                                    {equipmentName} ·{' '}
                                    {formatPhotoMeta(
                                        displayPreviewPhoto,
                                        previewIndex >= 0 ? previewIndex : 0,
                                    )}
                                </DialogDescription>
                            </DialogHeader>

                            <div className="overflow-hidden rounded-lg border bg-muted">
                                <img
                                    src={displayPreviewPhoto.url}
                                    alt={
                                        displayPreviewPhoto.original_name ??
                                        equipmentName
                                    }
                                    className="max-h-[65vh] w-full object-contain"
                                    onError={(event) => {
                                        if (
                                            event.currentTarget.getAttribute(
                                                'src',
                                            ) !== equipmentPlaceholder
                                        ) {
                                            event.currentTarget.src =
                                                equipmentPlaceholder;
                                        }
                                    }}
                                />
                            </div>

                            <DialogFooter className="flex-col-reverse gap-2 sm:flex-row sm:justify-between">
                                <Button
                                    type="button"
                                    variant="destructive"
                                    disabled={isBusy}
                                    onClick={() =>
                                        setDeleteTarget(displayPreviewPhoto)
                                    }
                                >
                                    <Trash2 data-icon="inline-start" />
                                    Hapus Foto
                                </Button>

                                {!displayPreviewPhoto.is_primary && (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        disabled={isBusy}
                                        onClick={() =>
                                            handleSetPrimary(
                                                displayPreviewPhoto,
                                            )
                                        }
                                    >
                                        {busyPhotoId ===
                                        displayPreviewPhoto.id ? (
                                            <Spinner data-icon="inline-start" />
                                        ) : (
                                            <Star data-icon="inline-start" />
                                        )}
                                        Jadikan Foto Utama
                                    </Button>
                                )}
                            </DialogFooter>
                        </>
                    )}
                </DialogContent>
            </Dialog>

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
