import { Link, router, usePage } from '@inertiajs/react';
import {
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
import { show as customerCheckoutShow } from '@/actions/App/Http/Controllers/Customer/CustomerCheckoutController';
import { Button, buttonVariants } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';
import { useRentalBag } from './use-rental-bag';

export function RentalBagSheet() {
    const { props, url } = usePage();
    const { auth } = props;
    const {
        items,
        selectedIds,
        selectedItems,
        isOpen,
        selectedUnits,
        selectedDailyRateTotal,
        allSelected,
        someSelected,
        setOpen,
        updateQuantity,
        removeItem,
        toggleItemSelection,
        toggleSelectAll,
        clearBag,
    } = useRentalBag();

    const isStaff = Boolean(auth.user && auth.user.role !== 'customer');
    const selectedIdSet = new Set(selectedIds);
    const hasSelectedItems = selectedItems.length > 0;
    const pathname = url.split('?')[0].split('#')[0];
    const isCheckoutPage = pathname === customerCheckoutShow.url();

    function handleCheckoutClick(): void {
        if (!hasSelectedItems) {
            return;
        }

        setOpen(false);

        if (!isCheckoutPage) {
            router.visit(customerCheckoutShow());
        }
    }

    return (
        <Sheet open={isOpen} onOpenChange={setOpen}>
            <SheetContent
                side="right"
                className="flex w-full flex-col gap-0 bg-background p-0 text-foreground sm:max-w-md"
            >
                <SheetHeader className="border-b border-border px-5 py-4 pr-12">
                    <SheetTitle className="text-base font-semibold">
                        Tas Sewa
                    </SheetTitle>
                    <SheetDescription className="sr-only">
                        Simpan alat yang Anda minati, lalu centang item yang
                        ingin dilanjutkan ke checkout.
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
                                    untuk menyimpan alat ke Tas Sewa dan membuat
                                    pesanan.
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
                        <div className="flex items-center justify-between gap-2 border-b border-border px-5 py-3">
                            <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs font-medium text-foreground select-none">
                                <Checkbox
                                    checked={allSelected}
                                    indeterminate={someSelected}
                                    onCheckedChange={toggleSelectAll}
                                    aria-label="Pilih semua alat di tas sewa"
                                />
                                <span>
                                    Pilih semua{' '}
                                    <span className="text-muted-foreground tabular-nums">
                                        ({selectedItems.length}/{items.length})
                                    </span>
                                </span>
                            </label>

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

                        <div className="flex-1 overflow-y-auto px-5">
                            <div className="flex flex-col divide-y divide-border">
                                {items.map((item) => {
                                    const isSelected = selectedIdSet.has(
                                        item.equipmentId,
                                    );
                                    const itemHref = catalogShow.url(item.slug);
                                    const dailySubtotal =
                                        item.pricePerDay * item.quantity;

                                    return (
                                        <div
                                            key={item.equipmentId}
                                            className={cn(
                                                'flex items-start gap-3 py-4 transition-opacity',
                                                !isSelected && 'opacity-60',
                                            )}
                                        >
                                            <div className="pt-1">
                                                <Checkbox
                                                    checked={isSelected}
                                                    onCheckedChange={() =>
                                                        toggleItemSelection(
                                                            item.equipmentId,
                                                        )
                                                    }
                                                    aria-label={`Pilih ${item.name} untuk checkout`}
                                                />
                                            </div>

                                            <Link
                                                href={itemHref}
                                                prefetch
                                                onClick={() => setOpen(false)}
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
                                                            href={itemHref}
                                                            prefetch
                                                            onClick={() =>
                                                                setOpen(false)
                                                            }
                                                            className="block truncate text-sm font-semibold text-foreground hover:underline"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                        <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-muted-foreground tabular-nums">
                                                            <span>
                                                                {formatRupiah(
                                                                    item.pricePerDay,
                                                                )}
                                                                /unit
                                                            </span>
                                                            <span aria-hidden="true">
                                                                ·
                                                            </span>
                                                            <span
                                                                className={cn(
                                                                    (item.maxAvailable <=
                                                                        0 ||
                                                                        item.quantity >
                                                                            item.maxAvailable) &&
                                                                        'text-destructive',
                                                                )}
                                                            >
                                                                {item.maxAvailable >
                                                                0
                                                                    ? `${item.maxAvailable} tersedia`
                                                                    : 'Habis'}
                                                            </span>
                                                        </div>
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
                                                            {item.quantity}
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

                                                    <span className="text-xs font-semibold text-foreground tabular-nums">
                                                        {formatRupiah(
                                                            dailySubtotal,
                                                        )}
                                                        /hari
                                                    </span>
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </div>

                        <SheetFooter className="gap-3 border-t border-border px-5 py-4">
                            <div className="flex items-center justify-between text-sm text-muted-foreground">
                                <span>Tarif harian ({selectedUnits} unit)</span>
                                <span className="font-semibold text-foreground tabular-nums">
                                    {formatRupiah(selectedDailyRateTotal)}/hari
                                </span>
                            </div>

                            {!hasSelectedItems && (
                                <p className="text-xs text-muted-foreground">
                                    Centang minimal 1 alat di atas untuk
                                    melanjutkan ke checkout.
                                </p>
                            )}

                            <Button
                                type="button"
                                disabled={!hasSelectedItems}
                                className="h-10 w-full cursor-pointer rounded-lg text-sm font-medium"
                                onClick={handleCheckoutClick}
                            >
                                {isCheckoutPage ? 'Terapkan' : 'Checkout'}
                            </Button>
                        </SheetFooter>
                    </>
                )}
            </SheetContent>
        </Sheet>
    );
}
