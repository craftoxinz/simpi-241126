import { Head, Link, useForm, useHttp } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    ArrowRightIcon,
    ClockIcon,
    IdCardIcon,
    MinusIcon,
    PlusIcon,
    ShoppingBagIcon,
    XIcon,
} from 'lucide-react';
import { type FormEvent, useEffect, useMemo, useState } from 'react';
import {
    index as catalogIndex,
    show as catalogShow,
} from '@/actions/App/Http/Controllers/CatalogController';
import {
    preview as previewCheckout,
    store as storeBooking,
} from '@/actions/App/Http/Controllers/Customer/CustomerCheckoutController';
import type {
    CheckoutPreviewItem,
    CheckoutPreviewResponse,
} from '@/components/bookings/types';
import { CatalogBreadcrumb } from '@/components/catalog/catalog-breadcrumb';
import { DateRangePicker } from '@/components/catalog/date-range-picker';
import { useRentalBag } from '@/components/catalog/use-rental-bag';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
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
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Field,
    FieldError,
    FieldGroup,
    FieldLabel,
} from '@/components/ui/field';
import { Separator } from '@/components/ui/separator';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { Textarea } from '@/components/ui/textarea';
import { formatDate, formatDateTime, formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { home } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

interface Props {
    customer: {
        name: string;
        email: string;
        phone_number: string | null;
    };
    policy: {
        down_payment_rate: number;
        self_cancel_window_hours: number;
        expiration_hours: number;
    };
}

interface PreviewRequestPayload {
    start_date: string;
    end_date: string;
    items: Array<{
        equipment_id: number;
        quantity: number;
    }>;
}

interface BookingFormPayload {
    start_date: string;
    end_date: string;
    items: Array<{
        equipment_id: number;
        quantity: number;
    }>;
    notes: string;
}

function todayIso(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export default function CustomerCheckout({ customer, policy }: Props) {
    const {
        items,
        selectedItems,
        startDate,
        endDate,
        selectedUnits,
        durationDays,
        setOpen: setBagOpen,
        setDates,
        updateQuantity,
        removeItems,
        toggleItemSelection,
        syncMetadata,
    } = useRentalBag();

    const today = todayIso();
    const [preview, setPreview] = useState<CheckoutPreviewResponse | null>(
        null,
    );
    const [previewError, setPreviewError] = useState<string | null>(null);

    const previewHttp = useHttp<PreviewRequestPayload, CheckoutPreviewResponse>(
        {
            start_date: '',
            end_date: '',
            items: [],
        },
    );

    const bookingForm = useForm<BookingFormPayload>({
        start_date: startDate,
        end_date: endDate,
        items: selectedItems.map((item) => ({
            equipment_id: item.equipmentId,
            quantity: item.quantity,
        })),
        notes: '',
    });

    const requestSignature = useMemo(() => {
        if (
            selectedItems.length === 0 ||
            !startDate ||
            !endDate ||
            !durationDays
        ) {
            return '';
        }

        const itemKey = selectedItems
            .map((item) => `${item.equipmentId}:${item.quantity}`)
            .join(',');

        return `${startDate}|${endDate}|${itemKey}`;
    }, [selectedItems, startDate, endDate, durationDays]);

    useEffect(() => {
        if (!requestSignature) {
            return;
        }

        const payload: PreviewRequestPayload = {
            start_date: startDate,
            end_date: endDate,
            items: selectedItems.map((item) => ({
                equipment_id: item.equipmentId,
                quantity: item.quantity,
            })),
        };

        previewHttp.transform(() => payload);
        void previewHttp.post(previewCheckout.url(), {
            onSuccess: (response) => {
                setPreview(response);
                setPreviewError(null);

                const metadataUpdates: Record<
                    number,
                    { pricePerDay: number; maxAvailable: number }
                > = {};

                for (const previewItem of response.items) {
                    if (previewItem.is_active) {
                        metadataUpdates[previewItem.equipment_id] = {
                            pricePerDay: previewItem.price_per_day,
                            maxAvailable: previewItem.available_quantity,
                        };
                    }
                }

                syncMetadata(metadataUpdates);
            },
            onError: () => {
                setPreviewError(
                    'Gagal memverifikasi stok terbaru. Periksa rentang tanggal lalu coba lagi.',
                );
            },
        });

        return () => {
            previewHttp.cancel();
        };
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [requestSignature]);

    const activePreview = requestSignature ? preview : null;

    const previewItemMap = useMemo(() => {
        const map = new Map<number, CheckoutPreviewItem>();

        if (activePreview) {
            for (const entry of activePreview.items) {
                map.set(entry.equipment_id, entry);
            }
        }

        return map;
    }, [activePreview]);

    const effectiveDailyRateTotal = activePreview
        ? activePreview.daily_rate_total
        : selectedItems.reduce(
              (sum, item) => sum + item.pricePerDay * item.quantity,
              0,
          );

    const effectiveTotalPrice = activePreview
        ? activePreview.total_price
        : durationDays !== null
          ? effectiveDailyRateTotal * durationDays
          : null;

    const effectiveDownPayment = activePreview
        ? activePreview.down_payment_amount
        : effectiveTotalPrice !== null
          ? Math.round(effectiveTotalPrice * policy.down_payment_rate)
          : null;

    const effectiveRemainingBalance = activePreview
        ? activePreview.remaining_balance
        : effectiveTotalPrice !== null && effectiveDownPayment !== null
          ? effectiveTotalPrice - effectiveDownPayment
          : null;

    const hasScheduleIssue = !startDate || !endDate || durationDays === null;
    const isPastStartDate = Boolean(startDate && startDate < today);
    const hasBlockingItemIssue = activePreview
        ? !activePreview.can_checkout
        : false;
    const canSubmit =
        selectedItems.length > 0 &&
        !hasScheduleIssue &&
        !isPastStartDate &&
        !previewHttp.processing &&
        activePreview !== null &&
        activePreview.can_checkout &&
        !bookingForm.processing;

    const serverErrorMessages = useMemo(() => {
        const entries = Object.entries(bookingForm.errors).filter(
            ([key]) => key !== 'notes',
        );

        return entries.map(([, message]) => message).filter(Boolean);
    }, [bookingForm.errors]);

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();

        if (!canSubmit) {
            return;
        }

        const submittedIds = selectedItems.map((item) => item.equipmentId);

        bookingForm.transform((current) => ({
            start_date: startDate,
            end_date: endDate,
            items: selectedItems.map((item) => ({
                equipment_id: item.equipmentId,
                quantity: item.quantity,
            })),
            notes: current.notes,
        }));

        bookingForm.post(storeBooking.url(), {
            preserveScroll: true,
            onSuccess: () => {
                removeItems(submittedIds);
                setDates('', '');
            },
        });
    };

    const catalogHref = catalogIndex.url({
        query:
            startDate && endDate
                ? { start_date: startDate, end_date: endDate }
                : undefined,
    });

    return (
        <>
            <Head title="Checkout" />

            <div className="mx-auto flex w-full max-w-7xl flex-col gap-8 px-6 py-8 sm:py-10 lg:px-10">
                <section className="flex flex-col gap-3">
                    <CatalogBreadcrumb
                        items={[
                            { label: 'Beranda', href: home() },
                            { label: 'Katalog', href: catalogHref },
                            { label: 'Checkout' },
                        ]}
                    />
                    <div className="flex flex-col gap-2">
                        <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
                            Checkout
                        </h1>
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Periksa jadwal, daftar alat, dan data penyewa
                            sebelum membuat pesanan.
                        </p>
                    </div>
                </section>

                {selectedItems.length === 0 ? (
                    <Card className="border-dashed">
                        <CardContent className="py-12">
                            <Empty>
                                <EmptyHeader>
                                    <EmptyMedia variant="icon">
                                        <ShoppingBagIcon />
                                    </EmptyMedia>
                                    <EmptyTitle>
                                        {items.length > 0
                                            ? 'Belum ada alat yang dipilih untuk checkout'
                                            : 'Belum ada alat untuk di-checkout'}
                                    </EmptyTitle>
                                    <EmptyDescription>
                                        {items.length > 0
                                            ? `Anda memiliki ${items.length} alat di Tas Sewa. Buka Tas Sewa lalu centang alat yang ingin Anda sewa sekarang.`
                                            : 'Jelajahi katalog perlengkapan outdoor kami, tambahkan alat ke Tas Sewa, lalu pilih item yang ingin disewa.'}
                                    </EmptyDescription>
                                </EmptyHeader>
                                <EmptyContent className="flex flex-wrap items-center justify-center gap-2.5">
                                    {items.length > 0 ? (
                                        <>
                                            <Button
                                                type="button"
                                                size="lg"
                                                onClick={() => setBagOpen(true)}
                                                className="cursor-pointer"
                                            >
                                                <ShoppingBagIcon data-icon="inline-start" />
                                                Buka Tas Sewa
                                            </Button>
                                            <Button
                                                variant="outline"
                                                size="lg"
                                                nativeButton={false}
                                                render={
                                                    <Link
                                                        href={catalogIndex()}
                                                        prefetch
                                                    />
                                                }
                                            >
                                                Jelajahi Katalog
                                            </Button>
                                        </>
                                    ) : (
                                        <Button
                                            size="lg"
                                            nativeButton={false}
                                            render={
                                                <Link
                                                    href={catalogIndex()}
                                                    prefetch
                                                />
                                            }
                                        >
                                            Jelajahi Katalog
                                        </Button>
                                    )}
                                </EmptyContent>
                            </Empty>
                        </CardContent>
                    </Card>
                ) : (
                    <form
                        onSubmit={handleSubmit}
                        className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_390px] lg:gap-8"
                    >
                        <div className="flex flex-col gap-6">
                            {serverErrorMessages.length > 0 && (
                                <Alert variant="destructive">
                                    <AlertTriangleIcon />
                                    <AlertTitle>
                                        Pesanan belum dapat diproses
                                    </AlertTitle>
                                    <AlertDescription>
                                        <ul className="list-disc pl-4">
                                            {serverErrorMessages.map(
                                                (message, index) => (
                                                    <li key={index}>
                                                        {message}
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    </AlertDescription>
                                </Alert>
                            )}

                            {previewError && (
                                <Alert variant="destructive">
                                    <AlertTriangleIcon />
                                    <AlertTitle>
                                        Sinkronisasi stok gagal
                                    </AlertTitle>
                                    <AlertDescription>
                                        {previewError}
                                    </AlertDescription>
                                </Alert>
                            )}

                            <Card>
                                <CardHeader className="border-b">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground tabular-nums">
                                                1
                                            </span>
                                            <CardTitle className="text-base">
                                                Jadwal Sewa
                                            </CardTitle>
                                        </div>
                                        <Badge
                                            variant="secondary"
                                            className="tabular-nums"
                                        >
                                            {durationDays !== null
                                                ? `${durationDays} hari sewa`
                                                : 'Pilih rentang tanggal'}
                                        </Badge>
                                    </div>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-3">
                                    <DateRangePicker
                                        startDate={startDate}
                                        endDate={endDate}
                                        minDate={today}
                                        months={2}
                                        onChange={(nextStart, nextEnd) =>
                                            setDates(nextStart, nextEnd)
                                        }
                                        onClear={() => setDates('', '')}
                                        className="w-full"
                                    />
                                    {isPastStartDate && (
                                        <p className="text-xs font-medium text-destructive">
                                            Tanggal mulai sewa sudah lewat.
                                            Silakan pilih tanggal mulai minimal
                                            hari ini.
                                        </p>
                                    )}
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="border-b">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground tabular-nums">
                                                2
                                            </span>
                                            <CardTitle className="text-base">
                                                Alat yang Dipesan (
                                                {selectedUnits} unit)
                                            </CardTitle>
                                        </div>
                                        <button
                                            type="button"
                                            onClick={() => setBagOpen(true)}
                                            className="cursor-pointer text-xs font-medium text-muted-foreground underline underline-offset-4 transition-colors hover:text-foreground"
                                        >
                                            Ubah dari Tas
                                        </button>
                                    </div>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-0 p-0">
                                    {selectedItems.map((item, index) => {
                                        const liveItem = previewItemMap.get(
                                            item.equipmentId,
                                        );
                                        const unitPrice =
                                            liveItem?.price_per_day ??
                                            item.pricePerDay;
                                        const maxStock =
                                            liveItem !== undefined
                                                ? liveItem.available_quantity
                                                : item.maxAvailable;
                                        const lineTotal =
                                            liveItem?.line_total ??
                                            (durationDays !== null
                                                ? unitPrice *
                                                  item.quantity *
                                                  durationDays
                                                : null);
                                        const photoUrl =
                                            liveItem?.primary_photo_url ??
                                            item.primaryPhotoUrl ??
                                            equipmentPlaceholder;
                                        const itemSlug =
                                            liveItem?.slug ?? item.slug;
                                        const itemHref = itemSlug
                                            ? catalogShow.url(itemSlug, {
                                                  query:
                                                      startDate && endDate
                                                          ? {
                                                                start_date:
                                                                    startDate,
                                                                end_date:
                                                                    endDate,
                                                            }
                                                          : undefined,
                                              })
                                            : null;

                                        return (
                                            <div key={item.equipmentId}>
                                                {index > 0 && <Separator />}
                                                <div
                                                    className={cn(
                                                        'flex gap-4 px-6 py-4 sm:gap-5',
                                                        index === 0 && 'pt-0',
                                                        index ===
                                                            selectedItems.length -
                                                                1 && 'pb-0',
                                                    )}
                                                >
                                                    <div className="size-20 shrink-0 overflow-hidden rounded-xl border border-border bg-muted sm:size-24">
                                                        {itemHref ? (
                                                            <Link
                                                                href={itemHref}
                                                                prefetch
                                                            >
                                                                <img
                                                                    src={
                                                                        photoUrl
                                                                    }
                                                                    alt={
                                                                        liveItem?.name ??
                                                                        item.name
                                                                    }
                                                                    className="size-full object-cover"
                                                                />
                                                            </Link>
                                                        ) : (
                                                            <img
                                                                src={photoUrl}
                                                                alt={
                                                                    liveItem?.name ??
                                                                    item.name
                                                                }
                                                                className="size-full object-cover"
                                                            />
                                                        )}
                                                    </div>

                                                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-3">
                                                        <div className="flex items-start justify-between gap-3">
                                                            <div className="flex min-w-0 flex-col gap-1">
                                                                {itemHref ? (
                                                                    <Link
                                                                        href={
                                                                            itemHref
                                                                        }
                                                                        prefetch
                                                                        className="truncate text-sm font-semibold text-foreground hover:underline sm:text-base"
                                                                    >
                                                                        {liveItem?.name ??
                                                                            item.name}
                                                                    </Link>
                                                                ) : (
                                                                    <span className="truncate text-sm font-semibold text-foreground sm:text-base">
                                                                        {liveItem?.name ??
                                                                            item.name}
                                                                    </span>
                                                                )}

                                                                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted-foreground">
                                                                    {liveItem?.category_name && (
                                                                        <span>
                                                                            {
                                                                                liveItem.category_name
                                                                            }
                                                                        </span>
                                                                    )}
                                                                    {liveItem?.category_name && (
                                                                        <span>
                                                                            •
                                                                        </span>
                                                                    )}
                                                                    <span className="tabular-nums">
                                                                        {formatRupiah(
                                                                            unitPrice,
                                                                        )}
                                                                        /hari
                                                                    </span>
                                                                    {activePreview &&
                                                                        liveItem?.is_active && (
                                                                            <>
                                                                                <span>
                                                                                    •
                                                                                </span>
                                                                                <span className="tabular-nums">
                                                                                    Tersedia{' '}
                                                                                    {
                                                                                        liveItem.available_quantity
                                                                                    }{' '}
                                                                                    unit
                                                                                </span>
                                                                            </>
                                                                        )}
                                                                </div>
                                                            </div>

                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                title="Keluarkan dari checkout"
                                                                aria-label={`Keluarkan ${item.name} dari checkout`}
                                                                onClick={() =>
                                                                    toggleItemSelection(
                                                                        item.equipmentId,
                                                                    )
                                                                }
                                                                className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
                                                            >
                                                                <XIcon />
                                                            </Button>
                                                        </div>

                                                        {liveItem?.issue && (
                                                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                                                                <span>
                                                                    {
                                                                        liveItem.issue
                                                                    }
                                                                </span>
                                                                {liveItem.is_active &&
                                                                    liveItem.available_quantity >
                                                                        0 &&
                                                                    item.quantity >
                                                                        liveItem.available_quantity && (
                                                                        <Button
                                                                            type="button"
                                                                            variant="outline"
                                                                            size="xs"
                                                                            onClick={() =>
                                                                                updateQuantity(
                                                                                    item.equipmentId,
                                                                                    liveItem.available_quantity,
                                                                                )
                                                                            }
                                                                        >
                                                                            Sesuaikan
                                                                            ke{' '}
                                                                            {
                                                                                liveItem.available_quantity
                                                                            }{' '}
                                                                            unit
                                                                        </Button>
                                                                    )}
                                                            </div>
                                                        )}

                                                        <div className="flex flex-wrap items-center justify-between gap-3">
                                                            <div className="text-sm font-bold text-foreground tabular-nums sm:text-base">
                                                                {previewHttp.processing &&
                                                                !activePreview ? (
                                                                    <Skeleton className="h-5 w-24" />
                                                                ) : lineTotal !==
                                                                  null ? (
                                                                    formatRupiah(
                                                                        lineTotal,
                                                                    )
                                                                ) : (
                                                                    <span className="text-xs font-normal text-muted-foreground">
                                                                        Pilih
                                                                        tanggal
                                                                        untuk
                                                                        estimasi
                                                                    </span>
                                                                )}
                                                            </div>

                                                            <div className="inline-flex h-9 items-center rounded-md border border-input bg-transparent shadow-xs dark:bg-input/30">
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Kurangi jumlah ${item.name}`}
                                                                    disabled={
                                                                        item.quantity <=
                                                                        1
                                                                    }
                                                                    onClick={() =>
                                                                        updateQuantity(
                                                                            item.equipmentId,
                                                                            Math.max(
                                                                                1,
                                                                                item.quantity -
                                                                                    1,
                                                                            ),
                                                                        )
                                                                    }
                                                                    className="inline-flex size-9 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                                                >
                                                                    <MinusIcon className="size-3.5" />
                                                                </button>
                                                                <span className="min-w-8 text-center text-sm font-medium text-foreground tabular-nums">
                                                                    {
                                                                        item.quantity
                                                                    }
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Tambah jumlah ${item.name}`}
                                                                    disabled={
                                                                        maxStock <=
                                                                            0 ||
                                                                        item.quantity >=
                                                                            maxStock
                                                                    }
                                                                    onClick={() =>
                                                                        updateQuantity(
                                                                            item.equipmentId,
                                                                            item.quantity +
                                                                                1,
                                                                        )
                                                                    }
                                                                    className="inline-flex size-9 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                                                >
                                                                    <PlusIcon className="size-3.5" />
                                                                </button>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        );
                                    })}
                                </CardContent>
                            </Card>

                            <Card>
                                <CardHeader className="border-b">
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div className="flex items-center gap-2.5">
                                            <span className="inline-flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold text-foreground tabular-nums">
                                                3
                                            </span>
                                            <CardTitle className="text-base">
                                                Data Penyewa &amp; Catatan
                                            </CardTitle>
                                        </div>
                                        <Link
                                            href={editProfile()}
                                            className="text-xs font-medium text-muted-foreground underline underline-offset-4 hover:text-foreground"
                                        >
                                            Ubah di Pengaturan
                                        </Link>
                                    </div>
                                </CardHeader>
                                <CardContent className="flex flex-col gap-5">
                                    <div className="grid gap-4 text-sm sm:grid-cols-3">
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-xs text-muted-foreground">
                                                Nama Lengkap
                                            </span>
                                            <span className="font-medium text-foreground">
                                                {customer.name}
                                            </span>
                                        </div>
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-xs text-muted-foreground">
                                                Email
                                            </span>
                                            <span className="truncate font-medium text-foreground">
                                                {customer.email}
                                            </span>
                                        </div>
                                        <div className="flex flex-col gap-0.5">
                                            <span className="text-xs text-muted-foreground">
                                                Nomor WhatsApp
                                            </span>
                                            <span className="font-medium text-foreground">
                                                {customer.phone_number ?? '—'}
                                            </span>
                                        </div>
                                    </div>

                                    <Separator />

                                    <FieldGroup>
                                        <Field
                                            data-invalid={Boolean(
                                                bookingForm.errors.notes,
                                            )}
                                        >
                                            <FieldLabel htmlFor="checkout-notes">
                                                Catatan untuk Toko (Opsional)
                                            </FieldLabel>
                                            <Textarea
                                                id="checkout-notes"
                                                rows={3}
                                                value={bookingForm.data.notes}
                                                aria-invalid={Boolean(
                                                    bookingForm.errors.notes,
                                                )}
                                                placeholder="Contoh: Rencana ambil alat hari Jumat jam 16.00 WIB..."
                                                onChange={(event) =>
                                                    bookingForm.setData(
                                                        'notes',
                                                        event.target.value,
                                                    )
                                                }
                                            />
                                            <FieldError>
                                                {bookingForm.errors.notes}
                                            </FieldError>
                                        </Field>
                                    </FieldGroup>
                                </CardContent>
                            </Card>
                        </div>

                        <Card className="lg:sticky lg:top-24">
                            <CardHeader className="border-b">
                                <CardTitle className="text-lg">
                                    Ringkasan Pesanan
                                </CardTitle>
                                {startDate && endDate && durationDays && (
                                    <CardDescription>
                                        {formatDate(startDate)} –{' '}
                                        {formatDate(endDate)} ({durationDays}{' '}
                                        hari)
                                    </CardDescription>
                                )}
                            </CardHeader>

                            <CardContent className="flex flex-col gap-5">
                                {previewHttp.processing && !activePreview ? (
                                    <div className="flex flex-col gap-3">
                                        <Skeleton className="h-4 w-full" />
                                        <Skeleton className="h-4 w-3/4" />
                                        <Skeleton className="h-6 w-full" />
                                    </div>
                                ) : (
                                    <div className="flex flex-col gap-3 text-sm">
                                        <div className="flex max-h-56 flex-col gap-3 overflow-y-auto pr-1">
                                            {selectedItems.map((item) => {
                                                const liveItem =
                                                    previewItemMap.get(
                                                        item.equipmentId,
                                                    );
                                                const itemName =
                                                    liveItem?.name ?? item.name;
                                                const unitPrice =
                                                    liveItem?.price_per_day ??
                                                    item.pricePerDay;
                                                const dailySubtotal =
                                                    unitPrice * item.quantity;
                                                const lineTotal =
                                                    liveItem?.line_total ??
                                                    (durationDays !== null
                                                        ? dailySubtotal *
                                                          durationDays
                                                        : null);

                                                return (
                                                    <div
                                                        key={item.equipmentId}
                                                        className="flex items-start justify-between gap-3"
                                                    >
                                                        <div className="min-w-0 flex-1">
                                                            <p className="truncate font-medium text-foreground">
                                                                {itemName}
                                                            </p>
                                                            <p className="text-xs text-muted-foreground tabular-nums">
                                                                {durationDays !==
                                                                null
                                                                    ? `${item.quantity} unit × ${formatRupiah(unitPrice)} × ${durationDays} hari`
                                                                    : `${item.quantity} unit × ${formatRupiah(unitPrice)}/hari`}
                                                            </p>
                                                        </div>
                                                        <span className="shrink-0 font-medium text-foreground tabular-nums">
                                                            {lineTotal !== null
                                                                ? formatRupiah(
                                                                      lineTotal,
                                                                  )
                                                                : `${formatRupiah(dailySubtotal)}/hari`}
                                                        </span>
                                                    </div>
                                                );
                                            })}
                                        </div>

                                        <Separator />

                                        <div className="flex items-center justify-between gap-3 text-base font-bold text-foreground">
                                            <span>Total Biaya Sewa</span>
                                            <span className="tabular-nums">
                                                {effectiveTotalPrice !== null
                                                    ? formatRupiah(
                                                          effectiveTotalPrice,
                                                      )
                                                    : '—'}
                                            </span>
                                        </div>

                                        {effectiveDownPayment !== null &&
                                            effectiveRemainingBalance !==
                                                null && (
                                                <div className="flex flex-col gap-1.5 rounded-xl border border-border bg-muted/40 p-3.5">
                                                    <div className="flex items-center justify-between text-sm">
                                                        <span className="font-semibold text-foreground">
                                                            DP 50% (Transfer)
                                                        </span>
                                                        <span className="font-bold text-foreground tabular-nums">
                                                            {formatRupiah(
                                                                effectiveDownPayment,
                                                            )}
                                                        </span>
                                                    </div>
                                                    <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                        <span>
                                                            Sisa pelunasan saat
                                                            pengambilan
                                                        </span>
                                                        <span className="font-medium text-foreground tabular-nums">
                                                            {formatRupiah(
                                                                effectiveRemainingBalance,
                                                            )}
                                                        </span>
                                                    </div>
                                                </div>
                                            )}
                                    </div>
                                )}

                                <div className="flex flex-col gap-2 text-xs text-muted-foreground">
                                    <div className="flex items-start gap-2">
                                        <IdCardIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                                        <span>
                                            <strong className="text-foreground">
                                                Wajib membawa KTP asli
                                            </strong>{' '}
                                            saat pengambilan alat.
                                        </span>
                                    </div>

                                    {activePreview?.expires_at_estimate && (
                                        <div className="flex items-start gap-2">
                                            <ClockIcon className="mt-0.5 size-3.5 shrink-0 text-foreground" />
                                            <span>
                                                Konfirmasi DP maks.{' '}
                                                <strong className="text-foreground">
                                                    {formatDateTime(
                                                        activePreview.expires_at_estimate,
                                                    )}
                                                </strong>{' '}
                                                · batal mandiri{' '}
                                                {
                                                    policy.self_cancel_window_hours
                                                }{' '}
                                                jam.
                                            </span>
                                        </div>
                                    )}
                                </div>

                                {hasBlockingItemIssue && (
                                    <p className="text-xs font-medium text-destructive">
                                        Perbaiki item yang stoknya kurang atau
                                        tidak aktif di sebelah kiri sebelum
                                        melanjutkan.
                                    </p>
                                )}

                                <Button
                                    type="submit"
                                    size="lg"
                                    disabled={!canSubmit}
                                    className="h-10 w-full cursor-pointer rounded-lg text-sm font-medium"
                                >
                                    {bookingForm.processing ? (
                                        <>
                                            <Spinner data-icon="inline-start" />
                                            Memproses Pesanan...
                                        </>
                                    ) : (
                                        <>
                                            Buat Pesanan
                                            <ArrowRightIcon data-icon="inline-end" />
                                        </>
                                    )}
                                </Button>
                            </CardContent>
                        </Card>
                    </form>
                )}
            </div>
        </>
    );
}
