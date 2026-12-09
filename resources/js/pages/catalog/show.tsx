import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeftIcon,
    ChevronDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    MinusIcon,
    PlusIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    index as catalogIndex,
    show as catalogShow,
} from '@/actions/App/Http/Controllers/CatalogController';
import { CatalogEquipmentCard } from '@/components/catalog/catalog-equipment-card';
import { DateRangePicker } from '@/components/catalog/date-range-picker';
import type {
    CatalogEquipmentCardItem,
    CatalogEquipmentDetail,
} from '@/components/catalog/types';
import { useRentalBag } from '@/components/catalog/use-rental-bag';
import ProgressiveImage from '@/components/progressive-image';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { login } from '@/routes';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

interface CatalogShowProps {
    equipment: CatalogEquipmentDetail;
    relatedEquipment: CatalogEquipmentCardItem[];
    filters: {
        start_date: string;
        end_date: string;
    };
    rentalDurationDays: number | null;
    dateError: string | null;
    today: string;
}

export default function CatalogShow({
    equipment,
    relatedEquipment,
    filters,
    rentalDurationDays,
    dateError,
    today,
}: CatalogShowProps) {
    const { auth } = usePage().props;
    const {
        startDate: bagStartDate,
        endDate: bagEndDate,
        setDates: setBagDates,
        addItem,
        setOpen: setBagOpen,
    } = useRentalBag();

    const [activePhotoIndex, setActivePhotoIndex] = useState(0);
    const [quantity, setQuantity] = useState(1);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);

    const [specsOpen, setSpecsOpen] = useState(false);
    const [policyOpen, setPolicyOpen] = useState(false);
    const [descriptionOpen, setDescriptionOpen] = useState(false);

    useEffect(() => {
        setActivePhotoIndex(0);
        setQuantity(1);
    }, [equipment.id]);

    useEffect(() => {
        setStartDate(filters.start_date);
        setEndDate(filters.end_date);
    }, [filters.start_date, filters.end_date]);

    useEffect(() => {
        if (
            !filters.start_date &&
            !filters.end_date &&
            bagStartDate &&
            bagEndDate &&
            bagStartDate >= today &&
            bagEndDate > bagStartDate
        ) {
            setStartDate(bagStartDate);
            setEndDate(bagEndDate);
            router.get(
                catalogShow.url(equipment.slug),
                {
                    start_date: bagStartDate,
                    end_date: bagEndDate,
                },
                {
                    only: [
                        'equipment',
                        'relatedEquipment',
                        'filters',
                        'rentalDurationDays',
                        'dateError',
                    ],
                    preserveState: true,
                    preserveScroll: true,
                    replace: true,
                },
            );
        }
        // Only run when navigating to an equipment item without URL dates.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [equipment.slug]);

    useEffect(() => {
        if (
            equipment.available_units > 0 &&
            quantity > equipment.available_units
        ) {
            setQuantity(equipment.available_units);
        }
    }, [equipment.available_units, quantity]);

    const galleryPhotos =
        equipment.photos.length > 0
            ? equipment.photos
            : [
                  {
                      id: 0,
                      url: equipmentPlaceholder,
                      placeholder: null,
                      alt: equipment.name,
                      is_primary: true,
                  },
              ];

    const safePhotoIndex = Math.min(activePhotoIndex, galleryPhotos.length - 1);
    const currentPhoto = galleryPhotos[safePhotoIndex];
    const hasMultiplePhotos = galleryPhotos.length > 1;
    const isSoldOut = equipment.available_units <= 0;
    const maxQuantity = Math.max(1, equipment.available_units);

    const estimatedSubtotal =
        rentalDurationDays !== null
            ? equipment.price_per_day * quantity * rentalDurationDays
            : null;
    const estimatedDownPayment =
        estimatedSubtotal !== null ? Math.round(estimatedSubtotal * 0.5) : null;

    const specificationLines = (equipment.specifications ?? '')
        .split(/\r?\n/)
        .map((line) => line.trim())
        .filter((line) => line !== '');

    const shortIntro =
        equipment.description && equipment.description.trim() !== ''
            ? equipment.description.trim().length > 180
                ? `${equipment.description.trim().slice(0, 180).trimEnd()}…`
                : equipment.description.trim()
            : 'Perlengkapan outdoor berstandar ekspedisi dari Buver Adventure. Dicek, dibersihkan, dan siap pakai langsung untuk perjalanan Anda.';

    function reloadAvailability(nextStart: string, nextEnd: string) {
        const query =
            nextStart && nextEnd
                ? { start_date: nextStart, end_date: nextEnd }
                : {};

        router.get(catalogShow.url(equipment.slug), query, {
            only: [
                'equipment',
                'relatedEquipment',
                'filters',
                'rentalDurationDays',
                'dateError',
            ],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    function handleDateRangeChange(nextStart: string, nextEnd: string) {
        setStartDate(nextStart);
        setEndDate(nextEnd);
        setBagDates(nextStart, nextEnd);
        reloadAvailability(nextStart, nextEnd);
    }

    function handleClearDates() {
        setStartDate('');
        setEndDate('');
        setBagDates('', '');
        reloadAvailability('', '');
    }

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

    function handleAddToBag(openDrawerAfter: boolean) {
        if (!auth.user) {
            toast.add({
                type: 'info',
                title: 'Silakan masuk terlebih dahulu untuk menambahkan alat ke Tas Sewa.',
            });
            router.visit(login().url);

            return;
        }

        if (auth.user.role !== 'customer') {
            toast.add({
                type: 'warning',
                title: 'Hanya akun penyewa yang dapat menambahkan alat ke Tas Sewa.',
            });

            return;
        }

        if (isSoldOut) {
            toast.add({
                type: 'error',
                title: 'Stok alat tidak tersedia untuk tanggal yang dipilih.',
            });

            return;
        }

        if (startDate && endDate) {
            setBagDates(startDate, endDate);
        }

        const result = addItem(
            {
                equipmentId: equipment.id,
                slug: equipment.slug,
                name: equipment.name,
                categoryName: equipment.category.name,
                capacity: equipment.capacity,
                pricePerDay: equipment.price_per_day,
                primaryPhotoUrl: equipment.photos[0]?.url ?? null,
                maxAvailable: equipment.available_units,
            },
            quantity,
        );

        if (!result.added) {
            toast.add({
                type: 'error',
                title: 'Gagal menambahkan alat ke tas sewa.',
            });

            return;
        }

        if (openDrawerAfter) {
            setBagOpen(true);

            return;
        }

        toast.add({
            type: 'success',
            title: result.clamped
                ? `${equipment.name} disesuaikan ke batas stok (${result.nextQuantity} unit) di Tas Sewa.`
                : `${quantity} unit ${equipment.name} ditambahkan ke Tas Sewa.`,
        });
    }

    return (
        <>
            <Head title={`${equipment.name} — Katalog`} />

            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-8 sm:py-10 lg:px-10">
                <div className="mx-auto flex w-full max-w-[980px] flex-col gap-6">
                    <Link
                        href={catalogIndex.url({
                            query:
                                startDate && endDate
                                    ? {
                                          start_date: startDate,
                                          end_date: endDate,
                                      }
                                    : undefined,
                        })}
                        prefetch
                        className="inline-flex w-fit items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                        <ArrowLeftIcon aria-hidden="true" className="size-4" />
                        <span>Kembali ke Katalog</span>
                    </Link>

                    <section className="grid grid-cols-1 gap-8 lg:grid-cols-[440px_minmax(0,1fr)] lg:items-start lg:gap-12">
                        <div className="mx-auto flex w-full max-w-[440px] flex-col gap-3 lg:mx-0">
                            <div className="relative aspect-4/5 w-full overflow-hidden rounded-xl bg-muted">
                                <ProgressiveImage
                                    src={currentPhoto.url}
                                    placeholder={currentPhoto.placeholder}
                                    alt={currentPhoto.alt}
                                    containerClassName={cn(
                                        isSoldOut && 'opacity-80',
                                    )}
                                />

                                {isSoldOut && (
                                    <span className="absolute top-4 left-4 inline-flex items-center rounded-full bg-neutral-900/85 px-3.5 py-1 text-xs font-medium text-white backdrop-blur-xs">
                                        Habis
                                    </span>
                                )}

                                {hasMultiplePhotos && (
                                    <>
                                        <button
                                            type="button"
                                            aria-label="Foto sebelumnya"
                                            onClick={handlePrevPhoto}
                                            className="absolute top-1/2 left-3.5 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur-xs transition-transform hover:scale-105 hover:bg-background"
                                        >
                                            <ChevronLeftIcon className="size-4" />
                                        </button>
                                        <button
                                            type="button"
                                            aria-label="Foto berikutnya"
                                            onClick={handleNextPhoto}
                                            className="absolute top-1/2 right-3.5 flex size-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-full bg-background/90 text-foreground shadow-sm backdrop-blur-xs transition-transform hover:scale-105 hover:bg-background"
                                        >
                                            <ChevronRightIcon className="size-4" />
                                        </button>
                                    </>
                                )}
                            </div>

                            {hasMultiplePhotos && (
                                <div
                                    role="list"
                                    aria-label="Galeri foto alat"
                                    className="flex flex-row gap-2.5 overflow-x-auto py-0.5"
                                >
                                    {galleryPhotos.map((photo, index) => {
                                        const isSelected =
                                            index === safePhotoIndex;

                                        return (
                                            <button
                                                key={photo.id}
                                                type="button"
                                                aria-label={`Lihat foto ${index + 1}`}
                                                aria-current={
                                                    isSelected
                                                        ? 'true'
                                                        : undefined
                                                }
                                                onClick={() =>
                                                    setActivePhotoIndex(index)
                                                }
                                                className={cn(
                                                    'size-16 shrink-0 cursor-pointer overflow-hidden rounded-lg bg-muted transition-all',
                                                    isSelected
                                                        ? 'ring-2 ring-foreground ring-offset-2 ring-offset-background'
                                                        : 'opacity-65 hover:opacity-100',
                                                )}
                                            >
                                                <ProgressiveImage
                                                    src={photo.url}
                                                    placeholder={
                                                        photo.placeholder
                                                    }
                                                    alt={photo.alt}
                                                    loading="lazy"
                                                />
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>

                        <div className="flex min-w-0 flex-col gap-6">
                            <div className="flex flex-col gap-2">
                                <Link
                                    href={catalogIndex.url({
                                        query: {
                                            category: equipment.category.slug,
                                            ...(startDate && endDate
                                                ? {
                                                      start_date: startDate,
                                                      end_date: endDate,
                                                  }
                                                : {}),
                                        },
                                    })}
                                    prefetch
                                    className="w-fit text-xs font-semibold tracking-[0.14em] text-muted-foreground uppercase transition-colors hover:text-foreground"
                                >
                                    {equipment.category.name}
                                </Link>

                                <div className="flex items-start justify-between gap-4">
                                    <h1 className="text-2xl font-bold tracking-[-0.02em] text-foreground sm:text-3xl">
                                        {equipment.name}
                                    </h1>

                                    <div className="mt-1.5 flex shrink-0 items-center gap-1.5 text-xs font-medium text-muted-foreground">
                                        <span
                                            aria-hidden="true"
                                            className={cn(
                                                'size-2 rounded-full',
                                                isSoldOut
                                                    ? 'bg-muted-foreground/50'
                                                    : 'bg-emerald-500',
                                            )}
                                        />
                                        <span className="tabular-nums">
                                            {isSoldOut
                                                ? 'Habis'
                                                : `${equipment.available_units} tersedia`}
                                        </span>
                                    </div>
                                </div>

                                <div className="flex items-baseline gap-1.5">
                                    <span className="text-xl font-semibold text-foreground tabular-nums">
                                        {formatRupiah(equipment.price_per_day)}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                        / hari
                                    </span>
                                </div>

                                <p className="text-xs leading-relaxed text-muted-foreground">
                                    DP 50% saat pemesanan · Pelunasan saat
                                    pengembalian ·{' '}
                                    <span className="font-medium text-foreground">
                                        Wajib bawa KTP asli
                                    </span>{' '}
                                    saat pengambilan.
                                </p>
                            </div>

                            <Separator />

                            <div className="flex flex-col gap-3">
                                <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
                                    <div className="flex min-w-0 flex-1 flex-col gap-2">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-foreground">
                                                Periode Sewa
                                            </span>
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                {rentalDurationDays !== null
                                                    ? `${rentalDurationDays} hari sewa`
                                                    : 'Min. 1 hari'}
                                            </span>
                                        </div>

                                        <DateRangePicker
                                            startDate={startDate}
                                            endDate={endDate}
                                            minDate={today}
                                            onChange={handleDateRangeChange}
                                            onClear={handleClearDates}
                                            className="w-full"
                                        />
                                    </div>

                                    <div className="flex w-full shrink-0 flex-col gap-2 sm:w-36">
                                        <div className="flex items-center justify-between gap-2">
                                            <span className="text-xs font-semibold text-foreground">
                                                Jumlah Unit
                                            </span>
                                            <span className="text-xs text-muted-foreground tabular-nums">
                                                {isSoldOut
                                                    ? 'Habis'
                                                    : `Maks. ${equipment.available_units}`}
                                            </span>
                                        </div>

                                        <div className="flex h-9 w-full items-center justify-between rounded-md border border-input bg-transparent shadow-xs dark:bg-input/30">
                                            <button
                                                type="button"
                                                aria-label="Kurangi jumlah unit"
                                                disabled={
                                                    isSoldOut || quantity <= 1
                                                }
                                                onClick={() =>
                                                    setQuantity((prev) =>
                                                        Math.max(1, prev - 1),
                                                    )
                                                }
                                                className="inline-flex size-9 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <MinusIcon className="size-3.5" />
                                            </button>
                                            <span className="flex-1 text-center text-sm font-medium text-foreground tabular-nums">
                                                {isSoldOut ? 0 : quantity}
                                            </span>
                                            <button
                                                type="button"
                                                aria-label="Tambah jumlah unit"
                                                disabled={
                                                    isSoldOut ||
                                                    quantity >= maxQuantity
                                                }
                                                onClick={() =>
                                                    setQuantity((prev) =>
                                                        Math.min(
                                                            maxQuantity,
                                                            prev + 1,
                                                        ),
                                                    )
                                                }
                                                className="inline-flex size-9 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                            >
                                                <PlusIcon className="size-3.5" />
                                            </button>
                                        </div>
                                    </div>
                                </div>

                                {dateError && (
                                    <Alert
                                        variant="destructive"
                                        className="py-2"
                                    >
                                        <AlertDescription className="text-xs">
                                            {dateError}
                                        </AlertDescription>
                                    </Alert>
                                )}

                                {estimatedSubtotal !== null &&
                                    estimatedDownPayment !== null &&
                                    !isSoldOut && (
                                        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-muted/50 px-3.5 py-2.5 text-xs">
                                            <span className="text-muted-foreground tabular-nums">
                                                Estimasi ({quantity} unit ×{' '}
                                                {rentalDurationDays} hari)
                                            </span>
                                            <div className="flex items-baseline gap-2 tabular-nums">
                                                <span className="font-semibold text-foreground">
                                                    {formatRupiah(
                                                        estimatedSubtotal,
                                                    )}
                                                </span>
                                                <span className="text-muted-foreground">
                                                    (DP 50%:{' '}
                                                    {formatRupiah(
                                                        estimatedDownPayment,
                                                    )}
                                                    )
                                                </span>
                                            </div>
                                        </div>
                                    )}
                            </div>

                            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                                <Button
                                    type="button"
                                    variant="outline"
                                    disabled={isSoldOut}
                                    onClick={() => handleAddToBag(false)}
                                    className="h-10 cursor-pointer rounded-lg text-sm font-medium"
                                >
                                    Tambah ke Tas
                                </Button>

                                <Button
                                    type="button"
                                    disabled={isSoldOut}
                                    onClick={() => handleAddToBag(true)}
                                    className="h-10 cursor-pointer rounded-lg text-sm font-medium"
                                >
                                    {isSoldOut ? 'Stok Habis' : 'Sewa Sekarang'}
                                </Button>
                            </div>

                            <p className="text-sm leading-relaxed text-muted-foreground">
                                {shortIntro}
                            </p>

                            <div className="flex flex-col border-t border-border">
                                <Collapsible
                                    open={specsOpen}
                                    onOpenChange={setSpecsOpen}
                                    className="border-b border-border"
                                >
                                    <CollapsibleTrigger className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-foreground/80">
                                        <span>
                                            Spesifikasi &amp; Kondisi Unit
                                        </span>
                                        <ChevronDownIcon
                                            className={cn(
                                                'size-4 text-muted-foreground transition-transform duration-200',
                                                specsOpen && 'rotate-180',
                                            )}
                                        />
                                    </CollapsibleTrigger>
                                    <CollapsibleContent className="pb-4 text-sm text-muted-foreground">
                                        <div className="flex flex-col gap-3">
                                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs">
                                                <div>
                                                    <dt className="text-muted-foreground">
                                                        Kategori
                                                    </dt>
                                                    <dd className="font-medium text-foreground">
                                                        {
                                                            equipment.category
                                                                .name
                                                        }
                                                    </dd>
                                                </div>
                                                <div>
                                                    <dt className="text-muted-foreground">
                                                        Kapasitas
                                                    </dt>
                                                    <dd className="font-medium text-foreground">
                                                        {equipment.capacity ??
                                                            '—'}
                                                    </dd>
                                                </div>
                                                <div>
                                                    <dt className="text-muted-foreground">
                                                        Kondisi Armada
                                                    </dt>
                                                    <dd className="font-medium text-foreground">
                                                        {
                                                            equipment.condition_summary
                                                        }
                                                    </dd>
                                                </div>
                                                <div>
                                                    <dt className="text-muted-foreground">
                                                        Total Unit Operasional
                                                    </dt>
                                                    <dd className="font-medium text-foreground tabular-nums">
                                                        {
                                                            equipment.operational_units
                                                        }{' '}
                                                        unit (
                                                        {equipment.good_units}{' '}
                                                        baik
                                                        {equipment.minor_damage_units >
                                                        0
                                                            ? `, ${equipment.minor_damage_units} rusak ringan`
                                                            : ''}
                                                        )
                                                    </dd>
                                                </div>
                                            </dl>

                                            {specificationLines.length > 0 && (
                                                <ul className="flex flex-col gap-1.5 border-t border-border/60 pt-3 text-xs leading-relaxed">
                                                    {specificationLines.map(
                                                        (line, index) => (
                                                            <li
                                                                key={index}
                                                                className="flex items-start gap-2"
                                                            >
                                                                <span
                                                                    aria-hidden="true"
                                                                    className="mt-1.5 size-1 shrink-0 rounded-full bg-muted-foreground"
                                                                />
                                                                <span>
                                                                    {line}
                                                                </span>
                                                            </li>
                                                        ),
                                                    )}
                                                </ul>
                                            )}
                                        </div>
                                    </CollapsibleContent>
                                </Collapsible>

                                <Collapsible
                                    open={policyOpen}
                                    onOpenChange={setPolicyOpen}
                                    className="border-b border-border"
                                >
                                    <CollapsibleTrigger className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-foreground/80">
                                        <span>
                                            Syarat Sewa, DP &amp; Jaminan KTP
                                        </span>
                                        <ChevronDownIcon
                                            className={cn(
                                                'size-4 text-muted-foreground transition-transform duration-200',
                                                policyOpen && 'rotate-180',
                                            )}
                                        />
                                    </CollapsibleTrigger>
                                    <CollapsibleContent className="pb-4 text-xs leading-relaxed text-muted-foreground">
                                        <ul className="flex flex-col gap-2">
                                            <li>
                                                <strong className="font-medium text-foreground">
                                                    DP 50%:
                                                </strong>{' '}
                                                Pembayaran uang muka sebesar 50%
                                                diunggah maksimal 7×24 jam
                                                setelah booking dibuat (sebelum
                                                tanggal mulai sewa).
                                            </li>
                                            <li>
                                                <strong className="font-medium text-foreground">
                                                    Jaminan KTP Asli:
                                                </strong>{' '}
                                                Penyewa wajib membawa dan
                                                menyerahkan KTP asli saat
                                                pengambilan alat di toko sebagai
                                                jaminan.
                                            </li>
                                            <li>
                                                <strong className="font-medium text-foreground">
                                                    Pelunasan &amp;
                                                    Pengembalian:
                                                </strong>{' '}
                                                Sisa 50% dilunasi saat
                                                pengembalian alat. Keterlambatan
                                                dikenakan denda harian sesuai
                                                tarif sewa per hari.
                                            </li>
                                            <li>
                                                <strong className="font-medium text-foreground">
                                                    Pembatalan:
                                                </strong>{' '}
                                                Gratis pembatalan langsung dalam
                                                6 jam pertama. Lewat 6 jam dapat
                                                mengajukan pembatalan ke kasir.
                                            </li>
                                        </ul>
                                    </CollapsibleContent>
                                </Collapsible>

                                <Collapsible
                                    open={descriptionOpen}
                                    onOpenChange={setDescriptionOpen}
                                    className="border-b border-border"
                                >
                                    <CollapsibleTrigger className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-foreground/80">
                                        <span>Deskripsi Lengkap</span>
                                        <ChevronDownIcon
                                            className={cn(
                                                'size-4 text-muted-foreground transition-transform duration-200',
                                                descriptionOpen && 'rotate-180',
                                            )}
                                        />
                                    </CollapsibleTrigger>
                                    <CollapsibleContent className="pb-4 text-sm leading-relaxed whitespace-pre-line text-muted-foreground">
                                        {equipment.description &&
                                        equipment.description.trim() !== ''
                                            ? equipment.description
                                            : 'Belum ada deskripsi tambahan untuk perlengkapan ini. Hubungi tim Buver Adventure jika Anda membutuhkan rekomendasi ukuran atau kapasitas yang sesuai.'}
                                    </CollapsibleContent>
                                </Collapsible>
                            </div>
                        </div>
                    </section>
                </div>

                {relatedEquipment.length > 0 && (
                    <section
                        aria-labelledby="related-heading"
                        className="mt-6 flex flex-col gap-6 border-t border-border pt-10"
                    >
                        <div className="flex items-end justify-between gap-4">
                            <div className="flex flex-col gap-1">
                                <h2
                                    id="related-heading"
                                    className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                                >
                                    Perlengkapan Lainnya
                                </h2>
                                <p className="text-sm text-muted-foreground">
                                    Lengkapi tas sewa Anda dengan perlengkapan
                                    pendukung lainnya.
                                </p>
                            </div>

                            <Link
                                href={catalogIndex()}
                                prefetch
                                className="text-sm font-medium text-foreground underline-offset-4 hover:underline"
                            >
                                Lihat semua
                            </Link>
                        </div>

                        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
                            {relatedEquipment.map((item) => (
                                <CatalogEquipmentCard
                                    key={item.id}
                                    equipment={item}
                                    startDate={
                                        rentalDurationDays !== null
                                            ? startDate
                                            : undefined
                                    }
                                    endDate={
                                        rentalDurationDays !== null
                                            ? endDate
                                            : undefined
                                    }
                                />
                            ))}
                        </div>
                    </section>
                )}
            </div>
        </>
    );
}
