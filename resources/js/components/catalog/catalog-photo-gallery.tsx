import {
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    ChevronUpIcon,
} from 'lucide-react';
import { useCallback, useEffect, useRef, useState } from 'react';
import ProgressiveImage from '@/components/progressive-image';
import { cn } from '@/lib/utils';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';
import type { CatalogEquipmentPhoto } from './types';

interface CatalogPhotoGalleryProps {
    photos: CatalogEquipmentPhoto[];
    equipmentName: string;
    isSoldOut?: boolean;
    className?: string;
}

export function CatalogPhotoGallery({
    photos,
    equipmentName,
    isSoldOut = false,
    className,
}: CatalogPhotoGalleryProps) {
    const galleryPhotos: CatalogEquipmentPhoto[] =
        photos.length > 0
            ? photos
            : [
                  {
                      id: 0,
                      url: equipmentPlaceholder,
                      placeholder: null,
                      alt: equipmentName,
                      is_primary: true,
                  },
              ];

    const [activePhotoIndex, setActivePhotoIndex] = useState(0);
    const [railScrollState, setRailScrollState] = useState({
        hasOverflow: false,
        canScrollUp: false,
        canScrollDown: false,
    });

    const railListRef = useRef<HTMLDivElement | null>(null);
    const thumbnailRefs = useRef<Array<HTMLButtonElement | null>>([]);

    const safePhotoIndex = Math.min(activePhotoIndex, galleryPhotos.length - 1);
    const currentPhoto = galleryPhotos[safePhotoIndex];
    const hasMultiplePhotos = galleryPhotos.length > 1;

    const updateRailScrollState = useCallback(() => {
        const listElement = railListRef.current;

        if (!listElement) {
            return;
        }

        const hasOverflow =
            listElement.scrollHeight - listElement.clientHeight > 4;
        const canScrollUp = listElement.scrollTop > 2;
        const canScrollDown =
            listElement.scrollTop + listElement.clientHeight <
            listElement.scrollHeight - 2;

        setRailScrollState((prev) =>
            prev.hasOverflow === hasOverflow &&
            prev.canScrollUp === canScrollUp &&
            prev.canScrollDown === canScrollDown
                ? prev
                : { hasOverflow, canScrollUp, canScrollDown },
        );
    }, []);

    useEffect(() => {
        const listElement = railListRef.current;

        if (!listElement) {
            return;
        }

        updateRailScrollState();

        if (typeof ResizeObserver === 'undefined') {
            return;
        }

        const observer = new ResizeObserver(updateRailScrollState);
        observer.observe(listElement);

        return () => observer.disconnect();
    }, [galleryPhotos.length, updateRailScrollState]);

    useEffect(() => {
        const listElement = railListRef.current;
        const activeButton = thumbnailRefs.current[safePhotoIndex];

        if (!listElement || !activeButton) {
            return;
        }

        const isVertical =
            listElement.scrollHeight > listElement.clientHeight + 4;

        if (isVertical) {
            const buttonTop = activeButton.offsetTop;
            const buttonBottom = buttonTop + activeButton.offsetHeight;
            const viewTop = listElement.scrollTop;
            const viewBottom = viewTop + listElement.clientHeight;

            if (buttonTop < viewTop) {
                listElement.scrollTo({
                    top: Math.max(0, buttonTop - 6),
                    behavior: 'smooth',
                });
            } else if (buttonBottom > viewBottom) {
                listElement.scrollTo({
                    top: buttonBottom - listElement.clientHeight + 6,
                    behavior: 'smooth',
                });
            }
        } else if (listElement.scrollWidth > listElement.clientWidth + 4) {
            const buttonLeft = activeButton.offsetLeft;
            const buttonRight = buttonLeft + activeButton.offsetWidth;
            const viewLeft = listElement.scrollLeft;
            const viewRight = viewLeft + listElement.clientWidth;

            if (buttonLeft < viewLeft) {
                listElement.scrollTo({
                    left: Math.max(0, buttonLeft - 6),
                    behavior: 'smooth',
                });
            } else if (buttonRight > viewRight) {
                listElement.scrollTo({
                    left: buttonRight - listElement.clientWidth + 6,
                    behavior: 'smooth',
                });
            }
        }
    }, [safePhotoIndex]);

    function handlePrevPhoto() {
        setActivePhotoIndex((prev) =>
            prev === 0 ? galleryPhotos.length - 1 : prev - 1,
        );
    }

    function handleNextPhoto() {
        setActivePhotoIndex((prev) =>
            prev === galleryPhotos.length - 1 ? 0 : prev + 1,
        );
    }

    function handleScrollRail(direction: 'up' | 'down') {
        const listElement = railListRef.current;

        if (!listElement) {
            return;
        }

        const step = Math.max(120, Math.round(listElement.clientHeight * 0.65));
        listElement.scrollBy({
            top: direction === 'up' ? -step : step,
            behavior: 'smooth',
        });
    }

    return (
        <div
            className={cn(
                'grid grid-cols-1 gap-3 sm:grid-cols-[76px_minmax(0,1fr)] xl:grid-cols-[80px_minmax(0,1fr)] xl:gap-4',
                className,
            )}
        >
            <div className="order-2 sm:relative sm:order-1">
                <div className="flex h-fit w-full flex-row items-center gap-1 rounded-xl border border-border/70 bg-card/40 p-1.5 sm:absolute sm:inset-x-0 sm:top-0 sm:max-h-full sm:flex-col">
                    {railScrollState.hasOverflow && (
                        <button
                            type="button"
                            aria-label="Gulir galeri ke atas"
                            disabled={!railScrollState.canScrollUp}
                            onClick={() => handleScrollRail('up')}
                            className="hidden h-7 w-full shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent sm:flex"
                        >
                            <ChevronUpIcon className="size-4" />
                        </button>
                    )}

                    <div
                        ref={railListRef}
                        role="list"
                        aria-label="Galeri foto alat"
                        onScroll={updateRailScrollState}
                        className="flex w-full [scrollbar-width:none] flex-row gap-2 overflow-x-auto p-1 sm:flex-col sm:overflow-x-hidden sm:overflow-y-auto [&::-webkit-scrollbar]:hidden"
                    >
                        {galleryPhotos.map((photo, index) => {
                            const isSelected = index === safePhotoIndex;

                            return (
                                <button
                                    key={photo.id}
                                    ref={(element) => {
                                        thumbnailRefs.current[index] = element;
                                    }}
                                    type="button"
                                    aria-label={`Lihat foto ${index + 1}`}
                                    aria-current={
                                        isSelected ? 'true' : undefined
                                    }
                                    onClick={() => setActivePhotoIndex(index)}
                                    className={cn(
                                        'aspect-4/5 w-14 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-muted transition-all sm:w-full',
                                        isSelected
                                            ? 'ring-1 ring-foreground/85'
                                            : 'opacity-60 hover:opacity-100',
                                    )}
                                >
                                    <ProgressiveImage
                                        src={photo.url}
                                        placeholder={photo.placeholder}
                                        alt={photo.alt}
                                        loading="lazy"
                                    />
                                </button>
                            );
                        })}
                    </div>

                    {railScrollState.hasOverflow && (
                        <button
                            type="button"
                            aria-label="Gulir galeri ke bawah"
                            disabled={!railScrollState.canScrollDown}
                            onClick={() => handleScrollRail('down')}
                            className="hidden h-7 w-full shrink-0 cursor-pointer items-center justify-center rounded-lg text-muted-foreground transition-colors hover:bg-muted/70 hover:text-foreground disabled:cursor-default disabled:opacity-30 disabled:hover:bg-transparent sm:flex"
                        >
                            <ChevronDownIcon className="size-4" />
                        </button>
                    )}
                </div>
            </div>

            <div className="order-1 sm:order-2">
                <div className="relative aspect-4/5 w-full overflow-hidden rounded-xl bg-muted">
                    <ProgressiveImage
                        src={currentPhoto.url}
                        placeholder={currentPhoto.placeholder}
                        alt={currentPhoto.alt}
                        containerClassName={cn(isSoldOut && 'opacity-80')}
                    />

                    {isSoldOut && (
                        <span className="absolute top-4 left-4 inline-flex items-center rounded-full bg-neutral-900/85 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                            Habis
                        </span>
                    )}

                    {hasMultiplePhotos && (
                        <div className="absolute right-3.5 bottom-3.5 flex items-center gap-2">
                            <button
                                type="button"
                                aria-label="Foto sebelumnya"
                                onClick={handlePrevPhoto}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-border/60 backdrop-blur-xs transition-all hover:bg-background active:scale-95 sm:size-10"
                            >
                                <ChevronLeftIcon className="size-4" />
                            </button>
                            <button
                                type="button"
                                aria-label="Foto berikutnya"
                                onClick={handleNextPhoto}
                                className="flex size-9 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-md ring-1 ring-border/60 backdrop-blur-xs transition-all hover:bg-background active:scale-95 sm:size-10"
                            >
                                <ChevronRightIcon className="size-4" />
                            </button>
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}
