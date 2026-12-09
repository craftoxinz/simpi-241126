import { Link, usePage } from '@inertiajs/react';
import {
    IdCardIcon,
    LogInIcon,
    MinusIcon,
    PlusIcon,
    ShieldAlertIcon,
    ShoppingBagIcon,
    Trash2Icon,
} from 'lucide-react';
import {
    index as catalogIndex,
    show as catalogShow,
} from '@/actions/App/Http/Controllers/CatalogController';
import { DateRangePicker } from '@/components/catalog/date-range-picker';
import { Badge } from '@/components/ui/badge';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    Empty,
    EmptyContent,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { toast } from '@/components/ui/toast';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';
import { useRentalBag } from './use-rental-bag';

function todayIso(): string {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');

    return `${year}-${month}-${day}`;
}

export function RentalBagSheet() {
    const { auth } = usePage().props;
    const {
        items,
        startDate,
        endDate,
        isOpen,
        totalUnits,
        dailyRateTotal,
        durationDays,
        estimatedSubtotal,
        estimatedDownPayment,
        setOpen,
        setDates,
        updateQuantity,
        removeItem,
        clearBag,
    } = useRentalBag();

    const today = todayIso();
    const isStaff = Boolean(auth.user && auth.user.role !== 'customer');

    function handleCheckoutClick() {
        if (!durationDays) {
            toast.add({
                type: 'warning',
                title: 'Pilih tanggal mulai dan tanggal selesai sewa terlebih dahulu.',
            });

            return;
        }

        toast.add({
            type: 'info',
            title: 'Tas Sewa tersimpan — halaman checkout booking akan dibuka di tahap berikutnya.',
        });
    }

    return (
        <Sheet open={isOpen} onOpenChange={setOpen}>
            <SheetContent
                side="right"
                className="flex w-full flex-col gap-0 bg-background p-0 text-foreground sm:max-w-md"
            >
                <SheetHeader className="border-b border-border px-5 py-4 pr-12">
                    <div className="flex items-center gap-2">
                        <SheetTitle className="text-base font-semibold">
                            Tas Sewa
                        </SheetTitle>
                        {totalUnits > 0 && (
                            <Badge variant="secondary" className="tabular-nums">
                                {totalUnits} unit
                            </Badge>
                        )}
                    </div>
                    <SheetDescription className="text-xs">
                        Tambahkan beberapa alat dan atur jadwal sewa dalam satu
                        pemesanan.
                    </SheetDescription>
                </SheetHeader>

                {!auth.user ? (
                    <div className="flex flex-1 items-center justify-center p-6">
                        <Empty className="p-6">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <LogInIcon />
                                </EmptyMedia>
                                <EmptyTitle>
                                    Masuk untuk menggunakan Tas Sewa
                                </EmptyTitle>
                                <EmptyDescription>
                                    Masuk atau buat akun penyewa terlebih dahulu
                                    untuk menambahkan alat dan mengatur jadwal
                                    pemesanan.
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent className="gap-3">
                                <Link
                                    href={login()}
                                    onClick={() => setOpen(false)}
                                    className={cn(
                                        buttonVariants({ size: 'sm' }),
                                        'w-full',
                                    )}
                                >
                                    Masuk
                                </Link>
                                <p className="text-xs text-muted-foreground">
                                    Belum punya akun?{' '}
                                    <Link
                                        href={register()}
                                        onClick={() => setOpen(false)}
                                        className="font-medium text-foreground underline underline-offset-4"
                                    >
                                        Daftar sekarang
                                    </Link>
                                </p>
                            </EmptyContent>
                        </Empty>
                    </div>
                ) : isStaff ? (
                    <div className="flex flex-1 items-center justify-center p-6">
                        <Empty className="p-6">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <ShieldAlertIcon />
                                </EmptyMedia>
                                <EmptyTitle>Khusus akun penyewa</EmptyTitle>
                                <EmptyDescription>
                                    Anda masuk sebagai akun staf. Gunakan akun
                                    penyewa untuk menambahkan alat ke Tas Sewa
                                    dan membuat booking.
                                </EmptyDescription>
                            </EmptyHeader>
                        </Empty>
                    </div>
                ) : items.length === 0 ? (
                    <div className="flex flex-1 items-center justify-center p-6">
                        <Empty className="p-6">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <ShoppingBagIcon />
                                </EmptyMedia>
                                <EmptyTitle>Tas sewa masih kosong</EmptyTitle>
                                <EmptyDescription>
                                    Jelajahi katalog perlengkapan outdoor lalu
                                    tambahkan alat yang Anda butuhkan ke dalam
                                    tas sewa.
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                <Link
                                    href={catalogIndex()}
                                    prefetch
                                    onClick={() => setOpen(false)}
                                    className={buttonVariants({ size: 'sm' })}
                                >
                                    Jelajahi Katalog
                                </Link>
                            </EmptyContent>
                        </Empty>
                    </div>
                ) : (
                    <>
                        <div className="flex-1 overflow-y-auto px-5 py-5">
                            <div className="flex flex-col gap-5">
                                <div className="flex flex-col gap-2">
                                    <div className="flex items-center justify-between gap-2">
                                        <span className="text-xs font-semibold text-foreground">
                                            Jadwal Sewa
                                        </span>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {durationDays !== null
                                                ? `${durationDays} hari sewa`
                                                : 'Min. 1 hari'}
                                        </span>
                                    </div>

                                    <DateRangePicker
                                        startDate={startDate}
                                        endDate={endDate}
                                        minDate={today}
                                        months={1}
                                        onChange={(nextStart, nextEnd) =>
                                            setDates(nextStart, nextEnd)
                                        }
                                        onClear={() => setDates('', '')}
                                        className="w-full"
                                    />
                                </div>

                                <div className="flex flex-col gap-3">
                                    <div className="flex items-center justify-between">
                                        <span className="text-xs font-medium text-muted-foreground">
                                            Daftar Alat ({items.length} model)
                                        </span>
                                        <Button
                                            type="button"
                                            variant="ghost"
                                            size="xs"
                                            onClick={clearBag}
                                            className="cursor-pointer text-muted-foreground hover:text-destructive"
                                        >
                                            Kosongkan
                                        </Button>
                                    </div>

                                    <div className="flex flex-col gap-3">
                                        {items.map((item) => {
                                            const itemHref = catalogShow.url(
                                                item.slug,
                                                {
                                                    query:
                                                        startDate && endDate
                                                            ? {
                                                                  start_date:
                                                                      startDate,
                                                                  end_date:
                                                                      endDate,
                                                              }
                                                            : undefined,
                                                },
                                            );
                                            const lineEstimate =
                                                durationDays !== null
                                                    ? item.pricePerDay *
                                                      item.quantity *
                                                      durationDays
                                                    : null;

                                            return (
                                                <div
                                                    key={item.equipmentId}
                                                    className="flex gap-3 rounded-xl border border-border bg-card p-3"
                                                >
                                                    <Link
                                                        href={itemHref}
                                                        prefetch
                                                        onClick={() =>
                                                            setOpen(false)
                                                        }
                                                        className="size-16 shrink-0 overflow-hidden rounded-lg bg-muted"
                                                    >
                                                        <img
                                                            src={
                                                                item.primaryPhotoUrl ??
                                                                equipmentPlaceholder
                                                            }
                                                            alt={item.name}
                                                            className="size-full object-cover"
                                                        />
                                                    </Link>

                                                    <div className="flex min-w-0 flex-1 flex-col justify-between gap-2">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <Link
                                                                    href={
                                                                        itemHref
                                                                    }
                                                                    prefetch
                                                                    onClick={() =>
                                                                        setOpen(
                                                                            false,
                                                                        )
                                                                    }
                                                                    className="block truncate text-sm font-semibold text-foreground hover:underline"
                                                                >
                                                                    {item.name}
                                                                </Link>
                                                                <p className="truncate text-xs text-muted-foreground tabular-nums">
                                                                    {formatRupiah(
                                                                        item.pricePerDay,
                                                                    )}
                                                                    /hari
                                                                </p>
                                                            </div>

                                                            <Button
                                                                type="button"
                                                                variant="ghost"
                                                                size="icon-xs"
                                                                aria-label={`Hapus ${item.name} dari tas`}
                                                                onClick={() =>
                                                                    removeItem(
                                                                        item.equipmentId,
                                                                    )
                                                                }
                                                                className="shrink-0 cursor-pointer text-muted-foreground hover:text-destructive"
                                                            >
                                                                <Trash2Icon />
                                                            </Button>
                                                        </div>

                                                        <div className="flex items-center justify-between gap-2">
                                                            <div className="inline-flex h-7 items-center rounded-md border border-input bg-transparent dark:bg-input/30">
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Kurangi jumlah ${item.name}`}
                                                                    onClick={() =>
                                                                        updateQuantity(
                                                                            item.equipmentId,
                                                                            item.quantity -
                                                                                1,
                                                                        )
                                                                    }
                                                                    className="inline-flex size-7 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
                                                                >
                                                                    <MinusIcon className="size-3" />
                                                                </button>
                                                                <span className="min-w-7 text-center text-xs font-medium text-foreground tabular-nums">
                                                                    {
                                                                        item.quantity
                                                                    }
                                                                </span>
                                                                <button
                                                                    type="button"
                                                                    aria-label={`Tambah jumlah ${item.name}`}
                                                                    disabled={
                                                                        item.quantity >=
                                                                        item.maxAvailable
                                                                    }
                                                                    onClick={() =>
                                                                        updateQuantity(
                                                                            item.equipmentId,
                                                                            item.quantity +
                                                                                1,
                                                                        )
                                                                    }
                                                                    className="inline-flex size-7 cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                                                                >
                                                                    <PlusIcon className="size-3" />
                                                                </button>
                                                            </div>

                                                            {lineEstimate !==
                                                                null && (
                                                                <span className="text-xs font-semibold text-foreground tabular-nums">
                                                                    {formatRupiah(
                                                                        lineEstimate,
                                                                    )}
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                            );
                                        })}
                                    </div>
                                </div>
                            </div>
                        </div>

                        <SheetFooter className="gap-3.5 border-t border-border px-5 py-4">
                            <div className="flex flex-col gap-1.5 text-sm">
                                <div className="flex items-center justify-between text-muted-foreground">
                                    <span>
                                        Tarif harian ({totalUnits} unit)
                                    </span>
                                    <span className="font-medium text-foreground tabular-nums">
                                        {formatRupiah(dailyRateTotal)}/hari
                                    </span>
                                </div>

                                {estimatedSubtotal !== null &&
                                    estimatedDownPayment !== null && (
                                        <>
                                            <div className="flex items-center justify-between text-foreground">
                                                <span className="font-semibold">
                                                    Estimasi Total (
                                                    {durationDays} hari)
                                                </span>
                                                <span className="font-bold tabular-nums">
                                                    {formatRupiah(
                                                        estimatedSubtotal,
                                                    )}
                                                </span>
                                            </div>
                                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                                <span>Estimasi DP 50%</span>
                                                <span className="font-semibold text-foreground tabular-nums">
                                                    {formatRupiah(
                                                        estimatedDownPayment,
                                                    )}
                                                </span>
                                            </div>
                                        </>
                                    )}
                            </div>

                            <div className="flex items-center gap-2.5 rounded-lg bg-muted/40 px-3 py-2 text-xs text-muted-foreground">
                                <IdCardIcon
                                    aria-hidden="true"
                                    className="size-4 shrink-0 text-foreground/80"
                                />
                                <span>
                                    Wajib membawa KTP asli saat pengambilan alat
                                    di lokasi.
                                </span>
                            </div>

                            <Button
                                type="button"
                                className="h-10 w-full cursor-pointer rounded-lg text-sm font-medium"
                                onClick={handleCheckoutClick}
                            >
                                Lanjut ke Checkout
                            </Button>
                        </SheetFooter>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
}
