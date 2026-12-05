import { Head, Link, router } from '@inertiajs/react';
import {
    Boxes,
    CheckCircle2,
    EllipsisVertical,
    Eye,
    EyeOff,
    Images,
    Package,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Tags,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { EquipmentFormSheet } from '@/components/equipment/equipment-form-sheet';
import { CatalogStatusBadge } from '@/components/equipment/equipment-status-badges';
import type {
    CategoryOption,
    EquipmentListItem,
} from '@/components/equipment/types';
import { StatCard, StatCardGrid } from '@/components/stat-card';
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
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { resolveCategoryIcon } from '@/lib/category-icons';
import { formatRupiah } from '@/lib/format';
import { index as equipmentIndex } from '@/routes/equipment';

type Filters = {
    search: string;
    category_id: string;
    status: string;
};

type CatalogStats = {
    total_equipment: number;
    active_equipment: number;
    categories_used: number;
    with_available_stock: number;
    without_units: number;
    with_photos: number;
};

type Props = {
    equipment: PaginatedData<EquipmentListItem>;
    categories: CategoryOption[];
    filters: Filters;
    stats: CatalogStats;
};

const statusFilterItems = [
    { label: 'Semua Status', value: 'all' },
    { label: 'Tampil', value: 'active' },
    { label: 'Tersembunyi', value: 'inactive' },
];

function calculatePercentage(part: number, total: number): number {
    if (total === 0) {
        return 0;
    }

    return Math.round((part / total) * 100);
}

export default function EquipmentIndex({
    equipment,
    categories,
    filters,
    stats,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [categoryFilter, setCategoryFilter] = useState(
        filters.category_id || 'all',
    );
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');

    const [formSheetOpen, setFormSheetOpen] = useState(false);
    const [editingEquipment, setEditingEquipment] =
        useState<EquipmentListItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<EquipmentListItem | null>(
        null,
    );
    const [deleting, setDeleting] = useState(false);

    const applyFilters = (next: {
        search: string;
        categoryId: string;
        status: string;
        perPage?: number;
    }) => {
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? equipment.per_page;

        if (next.search.trim() !== '') {
            query.search = next.search.trim();
        }

        if (next.categoryId !== 'all') {
            query.category_id = next.categoryId;
        }

        if (next.status !== 'all') {
            query.status = next.status;
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        router.get(
            EquipmentController.index.url({ query }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const debouncedSearch = useDebouncedCallback((nextSearch: string) => {
        if (nextSearch.trim() === filters.search) {
            return;
        }

        applyFilters({
            search: nextSearch,
            categoryId: categoryFilter,
            status: statusFilter,
        });
    }, 300);

    const handleSearchChange = (value: string) => {
        setSearch(value);
        debouncedSearch.call(value);
    };

    const handleClearSearch = () => {
        debouncedSearch.cancel();
        setSearch('');

        if (filters.search !== '') {
            applyFilters({
                search: '',
                categoryId: categoryFilter,
                status: statusFilter,
            });
        }
    };

    const handleCategoryFilterChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextCategory = value ?? 'all';
        setCategoryFilter(nextCategory);
        applyFilters({
            search,
            categoryId: nextCategory,
            status: statusFilter,
        });
    };

    const handleStatusFilterChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextStatus = value ?? 'all';
        setStatusFilter(nextStatus);
        applyFilters({
            search,
            categoryId: categoryFilter,
            status: nextStatus,
        });
    };

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            categoryId: categoryFilter,
            status: statusFilter,
            perPage: nextPerPage,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setCategoryFilter('all');
        setStatusFilter('all');
        const query =
            equipment.per_page !== 10 ? { per_page: equipment.per_page } : {};

        router.get(
            EquipmentController.index.url({ query }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const handlePageChange = (url: string | null) => {
        if (!url) {
            return;
        }

        router.get(
            url,
            {},
            {
                preserveState: true,
                preserveScroll: true,
            },
        );
    };

    const handleOpenCreate = () => {
        setEditingEquipment(null);
        setFormSheetOpen(true);
    };

    const handleOpenEdit = (item: EquipmentListItem) => {
        setEditingEquipment(item);
        setFormSheetOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(EquipmentController.destroy.url(deleteTarget.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const categoryFilterItems = [
        { label: 'Semua Kategori', value: 'all' },
        ...categories.map((category) => ({
            label: category.name,
            value: String(category.id),
        })),
    ];

    const hasActiveFilters =
        search.trim() !== '' ||
        categoryFilter !== 'all' ||
        statusFilter !== 'all';

    const hiddenEquipmentCount = stats.total_equipment - stats.active_equipment;
    const unavailableStockCount =
        stats.total_equipment - stats.with_available_stock;
    const missingPhotoCount = stats.total_equipment - stats.with_photos;

    const activePercent = calculatePercentage(
        stats.active_equipment,
        stats.total_equipment,
    );
    const readyStockPercent = calculatePercentage(
        stats.with_available_stock,
        stats.total_equipment,
    );
    const photoPercent = calculatePercentage(
        stats.with_photos,
        stats.total_equipment,
    );

    const stockHighlight =
        stats.total_equipment === 0
            ? 'Menunggu data alat'
            : unavailableStockCount === 0
              ? 'Semua jenis alat siap disewa'
              : stats.without_units === unavailableStockCount
                ? `${stats.without_units} alat belum punya unit`
                : stats.without_units > 0
                  ? `${unavailableStockCount} stok habis · ${stats.without_units} tanpa unit`
                  : `${unavailableStockCount} jenis alat stok kosong`;

    return (
        <>
            <Head title="Daftar Alat" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Daftar Alat
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola jenis dan model peralatan camping, harga
                            sewa, visibilitas katalog, dan galeri foto.
                        </p>
                    </div>

                    <Button onClick={handleOpenCreate}>
                        <Plus data-icon="inline-start" />
                        Tambah Alat
                    </Button>
                </div>

                <StatCardGrid>
                    <StatCard
                        label="Total Jenis Alat"
                        value={stats.total_equipment.toLocaleString('id-ID')}
                        badge={{
                            label: `${stats.categories_used} kategori`,
                            icon: Tags,
                        }}
                        highlight={
                            stats.total_equipment === 0
                                ? 'Belum ada data alat'
                                : `Tersebar di ${stats.categories_used} kategori alat`
                        }
                        highlightIcon={Package}
                        description="Jenis dan model peralatan terdaftar"
                    />

                    <StatCard
                        label="Tampil di Katalog"
                        value={stats.active_equipment.toLocaleString('id-ID')}
                        badge={{
                            label: `${activePercent}%`,
                            icon: Eye,
                        }}
                        highlight={
                            stats.total_equipment === 0
                                ? 'Belum ada alat tampil'
                                : hiddenEquipmentCount === 0
                                  ? 'Semua alat tampil di katalog'
                                  : `${hiddenEquipmentCount} alat tersembunyi`
                        }
                        highlightIcon={
                            hiddenEquipmentCount === 0 &&
                            stats.total_equipment > 0
                                ? CheckCircle2
                                : EyeOff
                        }
                        description="Model alat yang dipublikasikan ke penyewa"
                    />

                    <StatCard
                        label="Stok Siap Sewa"
                        value={stats.with_available_stock.toLocaleString(
                            'id-ID',
                        )}
                        badge={{
                            label: `${readyStockPercent}%`,
                            icon: Boxes,
                        }}
                        highlight={stockHighlight}
                        highlightIcon={
                            unavailableStockCount === 0 &&
                            stats.total_equipment > 0
                                ? CheckCircle2
                                : Boxes
                        }
                        description="Jenis alat dengan minimal 1 unit tersedia"
                    />

                    <StatCard
                        label="Galeri Foto Lengkap"
                        value={stats.with_photos.toLocaleString('id-ID')}
                        badge={{
                            label: `${photoPercent}%`,
                            icon: Images,
                        }}
                        highlight={
                            stats.total_equipment === 0
                                ? 'Belum ada foto katalog'
                                : missingPhotoCount === 0
                                  ? 'Semua alat sudah berfoto'
                                  : `${missingPhotoCount} alat belum punya foto`
                        }
                        highlightIcon={
                            missingPhotoCount === 0 && stats.total_equipment > 0
                                ? CheckCircle2
                                : Images
                        }
                        description="Memiliki foto utama untuk tampilan katalog"
                    />
                </StatCardGrid>

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Cari nama alat, slug, kapasitas..."
                            className="pr-9 pl-9"
                            aria-label="Cari inventaris alat"
                        />
                        {search !== '' && (
                            <button
                                type="button"
                                onClick={handleClearSearch}
                                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                aria-label="Hapus pencarian"
                            >
                                <X className="size-4" />
                            </button>
                        )}
                    </div>

                    <Select
                        items={categoryFilterItems}
                        value={categoryFilter}
                        onValueChange={handleCategoryFilterChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-48"
                            aria-label="Filter kategori"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {categoryFilterItems.map((item) => (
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

                    <Select
                        items={statusFilterItems}
                        value={statusFilter}
                        onValueChange={handleStatusFilterChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-44"
                            aria-label="Filter status katalog"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {statusFilterItems.map((item) => (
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

                    {hasActiveFilters && (
                        <Button
                            variant="ghost"
                            size="sm"
                            onClick={handleResetFilters}
                        >
                            <RotateCcw data-icon="inline-start" />
                            Reset
                        </Button>
                    )}
                </div>

                <div className="overflow-hidden rounded-lg border">
                    {equipment.data.length === 0 ? (
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Package />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada alat yang cocok'
                                        : 'Belum ada data alat'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat peralatan lainnya.'
                                        : 'Tambahkan jenis alat pertama lalu daftarkan unit fisik dan fotonya.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                {hasActiveFilters ? (
                                    <Button
                                        variant="outline"
                                        onClick={handleResetFilters}
                                    >
                                        <RotateCcw data-icon="inline-start" />
                                        Reset Filter
                                    </Button>
                                ) : (
                                    <Button onClick={handleOpenCreate}>
                                        <Plus data-icon="inline-start" />
                                        Tambah Alat
                                    </Button>
                                )}
                            </EmptyContent>
                        </Empty>
                    ) : (
                        <Table>
                            <TableHeader className="bg-muted">
                                <TableRow className="hover:bg-muted">
                                    <TableHead className="px-4 py-3">
                                        Alat
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Kategori
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Harga / Hari
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Stok Unit
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Status Katalog
                                    </TableHead>
                                    <TableHead className="w-12 px-4 py-3 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {equipment.data.map((item) => {
                                    const CategoryIcon = resolveCategoryIcon(
                                        item.category?.icon,
                                    );

                                    return (
                                        <TableRow key={item.id}>
                                            <TableCell className="px-4 py-3.5">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50 text-muted-foreground">
                                                        {item.primary_photo_url ? (
                                                            <img
                                                                src={
                                                                    item.primary_photo_url
                                                                }
                                                                alt={item.name}
                                                                className="size-full object-cover"
                                                                loading="lazy"
                                                            />
                                                        ) : (
                                                            <Package className="size-4" />
                                                        )}
                                                    </div>
                                                    <div className="flex min-w-0 flex-col gap-0.5">
                                                        <Link
                                                            href={EquipmentController.show(
                                                                item.id,
                                                            )}
                                                            prefetch
                                                            className="truncate font-medium text-foreground hover:underline"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                        <div className="flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
                                                            {item.capacity && (
                                                                <span>
                                                                    {
                                                                        item.capacity
                                                                    }
                                                                </span>
                                                            )}
                                                            {item.capacity && (
                                                                <span aria-hidden="true">
                                                                    ·
                                                                </span>
                                                            )}
                                                            <span className="inline-flex items-center gap-1 tabular-nums">
                                                                <Images className="size-3" />
                                                                {
                                                                    item.photos_count
                                                                }{' '}
                                                                foto
                                                            </span>
                                                        </div>
                                                    </div>
                                                </div>
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                {item.category ? (
                                                    <Badge variant="secondary">
                                                        {CategoryIcon ? (
                                                            <CategoryIcon data-icon="inline-start" />
                                                        ) : (
                                                            <Tag data-icon="inline-start" />
                                                        )}
                                                        {item.category.name}
                                                    </Badge>
                                                ) : (
                                                    <span className="text-muted-foreground">
                                                        —
                                                    </span>
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 font-medium tabular-nums">
                                                {formatRupiah(
                                                    item.price_per_day,
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                {item.units_count === 0 ? (
                                                    <Link
                                                        href={EquipmentUnitController.index(
                                                            {
                                                                query: {
                                                                    equipment_id:
                                                                        item.id,
                                                                },
                                                            },
                                                        )}
                                                        prefetch
                                                        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                                                    >
                                                        Belum ada unit
                                                    </Link>
                                                ) : (
                                                    <Link
                                                        href={EquipmentUnitController.index(
                                                            {
                                                                query: {
                                                                    equipment_id:
                                                                        item.id,
                                                                },
                                                            },
                                                        )}
                                                        prefetch
                                                        title="Lihat seluruh unit fisik untuk alat ini"
                                                        className="group inline-flex flex-col gap-0.5"
                                                    >
                                                        <span className="text-sm font-medium tabular-nums group-hover:underline">
                                                            {
                                                                item.available_units_count
                                                            }
                                                            /
                                                            {
                                                                item.active_units_count
                                                            }{' '}
                                                            tersedia
                                                        </span>
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            {item.units_count}{' '}
                                                            total unit
                                                            {item.rented_units_count >
                                                                0 &&
                                                                ` · ${item.rented_units_count} disewa`}
                                                        </span>
                                                    </Link>
                                                )}
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5">
                                                <CatalogStatusBadge
                                                    isActive={item.is_active}
                                                />
                                            </TableCell>

                                            <TableCell className="px-4 py-3.5 text-right">
                                                <DropdownMenu>
                                                    <DropdownMenuTrigger
                                                        render={
                                                            <Button
                                                                variant="ghost"
                                                                size="icon-sm"
                                                                className="text-muted-foreground data-open:bg-muted"
                                                            />
                                                        }
                                                    >
                                                        <EllipsisVertical />
                                                        <span className="sr-only">
                                                            Buka menu aksi untuk{' '}
                                                            {item.name}
                                                        </span>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuGroup>
                                                            <DropdownMenuItem
                                                                render={
                                                                    <Link
                                                                        href={EquipmentController.show(
                                                                            item.id,
                                                                        )}
                                                                        prefetch
                                                                    />
                                                                }
                                                            >
                                                                <Eye />
                                                                Lihat Detail
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                render={
                                                                    <Link
                                                                        href={EquipmentUnitController.index(
                                                                            {
                                                                                query: {
                                                                                    equipment_id:
                                                                                        item.id,
                                                                                },
                                                                            },
                                                                        )}
                                                                        prefetch
                                                                    />
                                                                }
                                                            >
                                                                <Boxes />
                                                                Unit Fisik
                                                            </DropdownMenuItem>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    handleOpenEdit(
                                                                        item,
                                                                    )
                                                                }
                                                            >
                                                                <Pencil />
                                                                Edit
                                                            </DropdownMenuItem>
                                                        </DropdownMenuGroup>
                                                        <DropdownMenuSeparator />
                                                        <DropdownMenuGroup>
                                                            <DropdownMenuItem
                                                                variant="destructive"
                                                                onClick={() =>
                                                                    setDeleteTarget(
                                                                        item,
                                                                    )
                                                                }
                                                            >
                                                                <Trash2 />
                                                                Hapus
                                                            </DropdownMenuItem>
                                                        </DropdownMenuGroup>
                                                    </DropdownMenuContent>
                                                </DropdownMenu>
                                            </TableCell>
                                        </TableRow>
                                    );
                                })}
                            </TableBody>
                        </Table>
                    )}
                </div>

                <DataTablePagination
                    pagination={equipment}
                    itemLabel="alat"
                    onPageChange={handlePageChange}
                    onPerPageChange={handlePerPageChange}
                />
            </div>

            <EquipmentFormSheet
                open={formSheetOpen}
                onOpenChange={setFormSheetOpen}
                equipment={editingEquipment}
                categories={categories}
            />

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
                        <AlertDialogTitle>Hapus alat?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Alat{' '}
                            <span className="font-medium text-foreground">
                                {deleteTarget?.name}
                            </span>{' '}
                            akan diarsipkan (soft delete) dari daftar inventaris
                            dan tidak lagi tampil di katalog, sementara riwayat
                            booking lama tetap terjaga.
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
        </>
    );
}

EquipmentIndex.layout = {
    breadcrumbs: [
        {
            title: 'Inventaris',
        },
        {
            title: 'Daftar Alat',
            href: equipmentIndex(),
        },
    ],
};
