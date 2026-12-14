import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDownIcon,
    IdCardIcon,
    MinusIcon,
    PlusIcon,
    StarIcon,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    index as catalogIndex,
    show as catalogShow,
} from '@/actions/App/Http/Controllers/CatalogController';
import { show as customerCheckoutShow } from '@/actions/App/Http/Controllers/Customer/CustomerCheckoutController';
import { CatalogBreadcrumb } from '@/components/catalog/catalog-breadcrumb';
import { CatalogEquipmentCard } from '@/components/catalog/catalog-equipment-card';
import { CatalogPhotoGallery } from '@/components/catalog/catalog-photo-gallery';
import { DateRangePicker } from '@/components/catalog/date-range-picker';
import {
    type LoginPromptIntent,
    LoginRequiredDialog,
} from '@/components/catalog/login-required-dialog';
import type {
    CatalogEquipmentCardItem,
    CatalogEquipmentDetail,
} from '@/components/catalog/types';
import { useRentalBag } from '@/components/catalog/use-rental-bag';
import { StarRatingDisplay } from '@/components/reviews/star-rating';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import { Separator } from '@/components/ui/separator';
import { toast } from '@/components/ui/toast';
import { formatDate, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

interface EquipmentReviewSummary {
    average_rating: number | null;
    total_reviews: number;
    distribution: Array<{ star: number; count: number }>;
}

interface EquipmentReviewItem {
    id: number;
    customer_name: string;
    rating: number;
    comment: string | null;
    created_at: string | null;
}

interface CatalogShowProps {
    equipment: CatalogEquipmentDetail;
    reviewSummary: EquipmentReviewSummary;
    reviews: EquipmentReviewItem[];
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
    reviewSummary,
    reviews,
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
        setItemForDirectCheckout,
        syncMetadata,
    } = useRentalBag();

    const [quantity, setQuantity] = useState(1);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);

    const [specsOpen, setSpecsOpen] = useState(false);
    const [policyOpen, setPolicyOpen] = useState(false);
    const [descriptionOpen, setDescriptionOpen] = useState(false);
    const [loginPromptIntent, setLoginPromptIntent] =
        useState<LoginPromptIntent | null>(null);

    useEffect(() => {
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

    useEffect(() => {
        const hasSyncedDateRange =
            rentalDurationDays !== null &&
            Boolean(bagStartDate && bagEndDate) &&
            filters.start_date === bagStartDate &&
            filters.end_date === bagEndDate;
        const hasNoDateRange =
            !bagStartDate &&
            !bagEndDate &&
            !filters.start_date &&
            !filters.end_date;

        if (!hasSyncedDateRange && !hasNoDateRange) {
            return;
        }

        const updates: Record<
            number,
            { pricePerDay: number; maxAvailable: number }
        > = {
            [equipment.id]: {
                pricePerDay: equipment.price_per_day,
                maxAvailable: equipment.available_units,
            },
        };

        for (const item of relatedEquipment) {
            updates[item.id] = {
                pricePerDay: item.price_per_day,
                maxAvailable: item.available_units,
            };
        }

        syncMetadata(updates);
    }, [
        bagEndDate,
        bagStartDate,
        equipment.available_units,
        equipment.id,
        equipment.price_per_day,
        filters.end_date,
        filters.start_date,
        relatedEquipment,
        rentalDurationDays,
        syncMetadata,
    ]);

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

    const trimmedDescription = equipment.description?.trim() ?? '';
    const hasLongDescription = trimmedDescription.length > 180;

    const shortIntro =
        trimmedDescription !== ''
            ? hasLongDescription
                ? `${trimmedDescription.slice(0, 180).trimEnd()}…`
                : trimmedDescription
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

    const currentEquipmentUrl = catalogShow.url(equipment.slug, {
        query:
            startDate && endDate
                ? { start_date: startDate, end_date: endDate }
                : undefined,
    });

    function handleAddToBag(directCheckout: boolean) {
        if (!auth.user) {
            setLoginPromptIntent(directCheckout ? 'rent' : 'bag');

            return;
        }

        if (auth.user.role !== 'customer') {
            toast.add({
                type: 'warning',
                title: 'Hanya akun penyewa yang dapat menyewa atau menambahkan alat ke Tas Sewa.',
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

        const itemPayload = {
            equipmentId: equipment.id,
            slug: equipment.slug,
            name: equipment.name,
            categoryName: equipment.category.name,
            capacity: equipment.capacity,
            pricePerDay: equipment.price_per_day,
            primaryPhotoUrl: equipment.photos[0]?.url ?? null,
            maxAvailable: equipment.available_units,
        };

        if (directCheckout) {
            const result = setItemForDirectCheckout(itemPayload, quantity);

            if (!result.added) {
                toast.add({
                    type: 'error',
                    title: 'Gagal memproses alat untuk checkout.',
                });

                return;
            }

            router.visit(customerCheckoutShow());

            return;
        }

        const result = addItem(itemPayload, quantity);

        if (!result.added) {
            toast.add({
                type: 'error',
                title: 'Gagal menambahkan alat ke tas sewa.',
            });

            return;
        }

        toast.add({
            type: 'success',
            title: result.clamped
                ? `${equipment.name} disesuaikan ke batas stok (${result.nextQuantity} unit) di Tas Sewa.`
                : `${quantity} unit ${equipment.name} ditambahkan ke Tas Sewa.`,
        });
    }

    const dateQuery =
        startDate && endDate
            ? { start_date: startDate, end_date: endDate }
            : undefined;

    return (
        <>
            <Head title={`${equipment.name} — Katalog`} />

            <div className="mx-auto flex max-w-7xl flex-col gap-10 px-6 py-8 sm:py-10 lg:px-10">
                <div className="flex w-full flex-col gap-6">
                    <CatalogBreadcrumb
                        items={[
                            { label: 'Beranda', href: home() },
                            {
                                label: 'Katalog',
                                href: catalogIndex.url({ query: dateQuery }),
                            },
                            {
                                label: equipment.category.name,
                                href: catalogIndex.url({
                                    query: {
                                        category: equipment.category.slug,
                                        ...dateQuery,
                                    },
                                }),
                            },
                            { label: equipment.name },
                        ]}
                    />

                    <section className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-start lg:gap-12 xl:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)] xl:gap-16">
                        <CatalogPhotoGallery
                            key={equipment.id}
                            photos={equipment.photos}
                            equipmentName={equipment.name}
                            isSoldOut={isSoldOut}
                        />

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

                                <div className="flex flex-wrap items-center justify-between gap-2">
                                    <div className="flex items-baseline gap-1.5">
                                        <span className="text-xl font-semibold text-foreground tabular-nums">
                                            {formatRupiah(
                                                equipment.price_per_day,
                                            )}
                                        </span>
                                        <span className="text-sm text-muted-foreground">
                                            / hari
                                        </span>
                                    </div>

                                    {reviewSummary.total_reviews > 0 &&
                                        reviewSummary.average_rating !==
                                            null && (
                                            <a
                                                href="#ulasan-penyewa"
                                                className="inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                                            >
                                                <StarIcon className="size-4 fill-amber-400 text-amber-400" />
                                                <span className="font-semibold text-foreground tabular-nums">
                                                    {reviewSummary.average_rating.toFixed(
                                                        1,
                                                    )}
                                                </span>
                                                <span className="tabular-nums">
                                                    (
                                                    {
                                                        reviewSummary.total_reviews
                                                    }{' '}
                                                    ulasan)
                                                </span>
                                            </a>
                                        )}
                                </div>

                                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                                    <Badge variant="secondary">DP 50%</Badge>
                                    <Badge variant="secondary">
                                        Lunas saat kembali
                                    </Badge>
                                    <Badge variant="secondary">
                                        <IdCardIcon data-icon="inline-start" />
                                        Wajib KTP asli
                                    </Badge>
                                </div>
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

                            <p className="line-clamp-2 text-sm leading-relaxed text-muted-foreground">
                                {shortIntro}
                            </p>

                            <div className="flex flex-col border-t border-border">
                                <Collapsible
                                    open={specsOpen}
                                    onOpenChange={setSpecsOpen}
                                    className="border-b border-border"
                                >
                                    <CollapsibleTrigger className="flex w-full items-center justify-between py-4 text-left text-sm font-semibold text-foreground transition-colors hover:text-foreground/80">
                                        <span>Spesifikasi Unit</span>
                                        <ChevronDownIcon
                                            className={cn(
                                                'size-4 text-muted-foreground transition-transform duration-200',
                                                specsOpen && 'rotate-180',
                                            )}
                                        />
                                    </CollapsibleTrigger>
                                    <CollapsibleContent className="pb-4 text-sm text-muted-foreground">
                                        <div className="flex flex-col gap-3">
                                            <dl className="grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-3">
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
                                                        Total Unit Operasional
                                                    </dt>
                                                    <dd className="font-medium text-foreground tabular-nums">
                                                        {
                                                            equipment.operational_units
                                                        }{' '}
                                                        unit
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
                                        {trimmedDescription !== ''
                                            ? trimmedDescription
                                            : 'Belum ada deskripsi tambahan untuk perlengkapan ini. Hubungi tim Buver Adventure jika Anda membutuhkan rekomendasi ukuran atau kapasitas yang sesuai.'}
                                    </CollapsibleContent>
                                </Collapsible>
                            </div>
                        </div>
                    </section>
                </div>

                <section
                    id="ulasan-penyewa"
                    aria-labelledby="reviews-heading"
                    className="mt-6 flex flex-col gap-6 border-t border-border pt-10"
                >
                    <div className="flex flex-col gap-1">
                        <h2
                            id="reviews-heading"
                            className="text-xl font-bold tracking-tight text-foreground sm:text-2xl"
                        >
                            Ulasan Penyewa
                        </h2>
                        <p className="text-sm text-muted-foreground">
                            Pengalaman penyewa yang pernah menyewa perlengkapan
                            ini.
                        </p>
                    </div>

                    {reviewSummary.total_reviews === 0 ? (
                        <div className="rounded-xl border border-dashed border-border px-6 py-10 text-center text-sm text-muted-foreground">
                            Belum ada ulasan untuk perlengkapan ini.
                        </div>
                    ) : (
                        <div className="grid grid-cols-1 items-start gap-8 lg:grid-cols-[260px_minmax(0,1fr)]">
                            <div className="flex flex-col gap-4 rounded-xl border border-border p-5">
                                <div className="flex items-baseline gap-2">
                                    <span className="text-4xl font-bold tracking-tight text-foreground tabular-nums">
                                        {reviewSummary.average_rating?.toFixed(
                                            1,
                                        )}
                                    </span>
                                    <span className="text-sm text-muted-foreground">
                                        / 5.0
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1">
                                    <StarRatingDisplay
                                        rating={
                                            reviewSummary.average_rating ?? 0
                                        }
                                        size="sm"
                                    />
                                    <span className="text-xs text-muted-foreground tabular-nums">
                                        Berdasarkan{' '}
                                        {reviewSummary.total_reviews} ulasan
                                    </span>
                                </div>

                                <div className="flex flex-col gap-1.5 pt-1">
                                    {reviewSummary.distribution.map((row) => {
                                        const pct =
                                            reviewSummary.total_reviews > 0
                                                ? Math.round(
                                                      (row.count /
                                                          reviewSummary.total_reviews) *
                                                          100,
                                                  )
                                                : 0;

                                        return (
                                            <div
                                                key={row.star}
                                                className="flex items-center gap-2 text-xs"
                                            >
                                                <span className="w-4 text-right font-medium text-muted-foreground tabular-nums">
                                                    {row.star}
                                                </span>
                                                <StarIcon className="size-3 shrink-0 fill-amber-400 text-amber-400" />
                                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                                                    <div
                                                        className="h-full rounded-full bg-amber-400"
                                                        style={{
                                                            width: `${pct}%`,
                                                        }}
                                                    />
                                                </div>
                                                <span className="w-6 text-right text-muted-foreground tabular-nums">
                                                    {row.count}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>

                            <div className="flex flex-col divide-y divide-border">
                                {reviews.map((review) => {
                                    const initial =
                                        review.customer_name
                                            .trim()
                                            .charAt(0)
                                            .toUpperCase() || 'P';

                                    return (
                                        <article
                                            key={review.id}
                                            className="flex flex-col gap-2 py-5 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex items-center justify-between gap-3">
                                                <div className="flex items-center gap-2.5">
                                                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground">
                                                        {initial}
                                                    </span>
                                                    <div className="flex flex-col">
                                                        <span className="text-sm font-medium text-foreground">
                                                            {
                                                                review.customer_name
                                                            }
                                                        </span>
                                                        <StarRatingDisplay
                                                            rating={
                                                                review.rating
                                                            }
                                                            size="xs"
                                                        />
                                                    </div>
                                                </div>
                                                {review.created_at && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {formatDate(
                                                            review.created_at,
                                                        )}
                                                    </span>
                                                )}
                                            </div>
                                            {review.comment && (
                                                <p className="text-sm leading-relaxed text-muted-foreground">
                                                    {review.comment}
                                                </p>
                                            )}
                                        </article>
                                    );
                                })}
                            </div>
                        </div>
                    )}
                </section>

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

            <LoginRequiredDialog
                open={loginPromptIntent !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setLoginPromptIntent(null);
                    }
                }}
                intent={loginPromptIntent ?? 'rent'}
                equipmentName={equipment.name}
                redirectTo={currentEquipmentUrl}
            />
        </>
    );
}
