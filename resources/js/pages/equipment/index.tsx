import { Head, Link, router } from '@inertiajs/react';
import {
    EllipsisVertical,
    Eye,
    Package,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Trash2,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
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
    Dialog,
    DialogContent,
    DialogDescription,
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
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

type Filters = {
    search: string;
    category_id: string;
    status: string;
    photo: string;
};

type Props = {
    equipment: PaginatedData<EquipmentListItem>;
    categories: CategoryOption[];
    filters: Filters;
};

const statusFilterItems = [
    { label: 'Semua Status', value: 'all' },
    { label: 'Tampil', value: 'active' },
    { label: 'Tersembunyi', value: 'inactive' },
];

const photoFilterItems = [
    { label: 'Semua Foto', value: 'all' },
    { label: 'Ada Foto', value: 'with_photo' },
    { label: 'Tanpa Foto', value: 'without_photo' },
];

export default function EquipmentIndex({
    equipment,
    categories,
    filters,
}: Props) {
    const normalizedCategoryFilter = filters.category_id || 'all';
    const normalizedStatusFilter = filters.status || 'all';
    const normalizedPhotoFilter = filters.photo || 'all';

    const [search, setSearch] = useState(filters.search);
    const [previousFiltersSearch, setPreviousFiltersSearch] = useState(
        filters.search,
    );
    const [lastRequestedSearch, setLastRequestedSearch] = useState<
        string | null
    >(null);
    const [categoryFilter, setCategoryFilter] = useState(
        normalizedCategoryFilter,
    );
    const [previousCategoryFilter, setPreviousCategoryFilter] = useState(
        normalizedCategoryFilter,
    );
    const [statusFilter, setStatusFilter] = useState(normalizedStatusFilter);
    const [previousStatusFilter, setPreviousStatusFilter] = useState(
        normalizedStatusFilter,
    );
    const [photoFilter, setPhotoFilter] = useState(normalizedPhotoFilter);
    const [previousPhotoFilter, setPreviousPhotoFilter] = useState(
        normalizedPhotoFilter,
    );

    const [formSheetOpen, setFormSheetOpen] = useState(false);
    const [editingEquipment, setEditingEquipment] =
        useState<EquipmentListItem | null>(null);
    const [previewEquipment, setPreviewEquipment] =
        useState<EquipmentListItem | null>(null);
    const [lastPreviewEquipment, setLastPreviewEquipment] =
        useState<EquipmentListItem | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<EquipmentListItem | null>(
        null,
    );
    const [lastDeleteTarget, setLastDeleteTarget] =
        useState<EquipmentListItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    if (previousFiltersSearch !== filters.search) {
        setPreviousFiltersSearch(filters.search);

        if (filters.search === lastRequestedSearch) {
            setLastRequestedSearch(null);
        } else {
            setLastRequestedSearch(null);
            setSearch(filters.search);
        }
    }

    if (previousCategoryFilter !== normalizedCategoryFilter) {
        setPreviousCategoryFilter(normalizedCategoryFilter);
        setCategoryFilter(normalizedCategoryFilter);
    }

    if (previousStatusFilter !== normalizedStatusFilter) {
        setPreviousStatusFilter(normalizedStatusFilter);
        setStatusFilter(normalizedStatusFilter);
    }

    if (previousPhotoFilter !== normalizedPhotoFilter) {
        setPreviousPhotoFilter(normalizedPhotoFilter);
        setPhotoFilter(normalizedPhotoFilter);
    }

    if (
        previewEquipment !== null &&
        previewEquipment !== lastPreviewEquipment
    ) {
        setLastPreviewEquipment(previewEquipment);
    }

    if (deleteTarget !== null && deleteTarget !== lastDeleteTarget) {
        setLastDeleteTarget(deleteTarget);
    }

    const displayPreviewEquipment = previewEquipment ?? lastPreviewEquipment;
    const displayDeleteTarget = deleteTarget ?? lastDeleteTarget;
    const hasAppliedFilters =
        filters.search !== '' ||
        filters.category_id !== '' ||
        filters.status !== '' ||
        filters.photo !== '';

    const applyFilters = (next: {
        search: string;
        categoryId: string;
        status: string;
        photo: string;
        perPage?: number;
    }) => {
        const trimmedSearch = next.search.trim();
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? equipment.per_page;

        if (trimmedSearch !== '') {
            query.search = trimmedSearch;
        }

        if (next.categoryId !== 'all') {
            query.category_id = next.categoryId;
        }

        if (next.status !== 'all') {
            query.status = next.status;
        }

        if (next.photo !== 'all') {
            query.photo = next.photo;
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        if (trimmedSearch !== filters.search) {
            setLastRequestedSearch(trimmedSearch);
        }

        router.get(
            EquipmentController.index.url({ query }),
            {},
            {
                only: ['equipment', 'filters'],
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
            photo: photoFilter,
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
                photo: photoFilter,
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
            photo: photoFilter,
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
            photo: photoFilter,
        });
    };

    const handlePhotoFilterChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextPhoto = value ?? 'all';
        setPhotoFilter(nextPhoto);
        applyFilters({
            search,
            categoryId: categoryFilter,
            status: statusFilter,
            photo: nextPhoto,
        });
    };

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            categoryId: categoryFilter,
            status: statusFilter,
            photo: photoFilter,
            perPage: nextPerPage,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setCategoryFilter('all');
        setStatusFilter('all');
        setPhotoFilter('all');

        if (hasAppliedFilters) {
            applyFilters({
                search: '',
                categoryId: 'all',
                status: 'all',
                photo: 'all',
            });
        }
    };

    const handlePageChange = (url: string | null) => {
        if (!url) {
            return;
        }

        debouncedSearch.cancel();

        if (search !== filters.search) {
            setSearch(filters.search);
        }

        router.get(
            url,
            {},
            {
                only: ['equipment', 'filters'],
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
        if (!deleteTarget || deleting) {
            return;
        }

        setDeleting(true);
        router.delete(EquipmentController.destroy.url(deleteTarget.id), {
            only: ['equipment'],
            preserveScroll: true,
            onSuccess: () => {
                setDeleteTarget(null);
            },
            onFinish: () => {
                setDeleting(false);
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
        statusFilter !== 'all' ||
        photoFilter !== 'all';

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

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Cari nama alat atau kapasitas..."
                            className="pr-9 pl-9"
                            aria-label="Cari inventaris alat"
                        />
                        {search !== '' && (
                            <button
                                type="button"
                                onClick={handleClearSearch}
                                className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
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
                            aria-label="Filter status"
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

                    <Select
                        items={photoFilterItems}
                        value={photoFilter}
                        onValueChange={handlePhotoFilterChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-40"
                            aria-label="Filter foto"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {photoFilterItems.map((item) => (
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
                                    {hasAppliedFilters
                                        ? 'Tidak ada alat yang cocok'
                                        : 'Belum ada data alat'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasAppliedFilters
                                        ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat peralatan lainnya.'
                                        : 'Tambahkan jenis alat pertama lalu daftarkan unit fisik dan fotonya.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                {hasAppliedFilters ? (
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
                                        Status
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
                                                    <button
                                                        type="button"
                                                        onClick={() =>
                                                            setPreviewEquipment(
                                                                item,
                                                            )
                                                        }
                                                        aria-label={`Lihat foto ${item.name}`}
                                                        className="flex size-10 shrink-0 cursor-pointer items-center justify-center overflow-hidden rounded-md border bg-muted/50 transition-opacity outline-none hover:opacity-85 focus-visible:ring-3 focus-visible:ring-ring/50"
                                                    >
                                                        <img
                                                            src={
                                                                item.primary_photo_url ??
                                                                equipmentPlaceholder
                                                            }
                                                            alt={item.name}
                                                            className="size-full object-cover"
                                                            loading="lazy"
                                                            decoding="async"
                                                            onError={(
                                                                event,
                                                            ) => {
                                                                if (
                                                                    event.currentTarget.getAttribute(
                                                                        'src',
                                                                    ) !==
                                                                    equipmentPlaceholder
                                                                ) {
                                                                    event.currentTarget.src =
                                                                        equipmentPlaceholder;
                                                                }
                                                            }}
                                                        />
                                                    </button>
                                                    <div className="flex min-w-0 flex-col gap-0.5">
                                                        <Link
                                                            href={EquipmentController.show(
                                                                item.slug,
                                                            )}
                                                            prefetch
                                                            className="truncate font-medium text-foreground hover:underline"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                        {item.capacity && (
                                                            <span className="truncate text-xs text-muted-foreground">
                                                                {item.capacity}
                                                            </span>
                                                        )}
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
                                                        href={EquipmentController.show(
                                                            item.slug,
                                                        )}
                                                        className="text-xs text-muted-foreground underline-offset-4 hover:text-foreground hover:underline"
                                                    >
                                                        Belum ada unit
                                                    </Link>
                                                ) : (
                                                    <Link
                                                        href={EquipmentController.show(
                                                            item.slug,
                                                        )}
                                                        title="Lihat unit fisik untuk alat ini"
                                                        className="group inline-flex flex-col gap-0.5"
                                                    >
                                                        <span className="text-sm font-medium tabular-nums group-hover:underline">
                                                            {item.available_units_count.toLocaleString(
                                                                'id-ID',
                                                            )}{' '}
                                                            tersedia
                                                        </span>
                                                        <span className="text-xs text-muted-foreground tabular-nums">
                                                            dari{' '}
                                                            {item.units_count.toLocaleString(
                                                                'id-ID',
                                                            )}{' '}
                                                            unit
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
                                                    <DropdownMenuContent
                                                        align="end"
                                                        className="w-auto"
                                                    >
                                                        <DropdownMenuGroup>
                                                            <DropdownMenuItem
                                                                render={
                                                                    <Link
                                                                        href={EquipmentController.show(
                                                                            item.slug,
                                                                        )}
                                                                        prefetch
                                                                    />
                                                                }
                                                            >
                                                                <Eye />
                                                                Lihat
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
                                                                disabled={
                                                                    !item.can_delete
                                                                }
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
                reloadOnly={['equipment', 'filters']}
            />

            <Dialog
                open={previewEquipment !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setPreviewEquipment(null);
                    }
                }}
            >
                <DialogContent className="sm:max-w-2xl">
                    {displayPreviewEquipment && (
                        <>
                            <DialogHeader>
                                <DialogTitle className="flex min-w-0 items-center gap-2 pr-8 leading-snug">
                                    <span className="truncate py-0.5">
                                        {displayPreviewEquipment.name}
                                    </span>
                                </DialogTitle>
                                <DialogDescription>
                                    {[
                                        displayPreviewEquipment.category?.name,
                                        displayPreviewEquipment.capacity,
                                        !displayPreviewEquipment.primary_photo_url
                                            ? 'Belum ada foto'
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ') || 'Foto utama alat'}
                                </DialogDescription>
                            </DialogHeader>
                            <div className="overflow-hidden rounded-lg border bg-muted">
                                <img
                                    src={
                                        displayPreviewEquipment.primary_photo_url ??
                                        equipmentPlaceholder
                                    }
                                    alt={displayPreviewEquipment.name}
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
                        <AlertDialogTitle>Hapus alat?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Alat{' '}
                            <span className="font-medium text-foreground">
                                {displayDeleteTarget?.name}
                            </span>{' '}
                            akan diarsipkan dari daftar inventaris dan tidak
                            lagi tampil di katalog, sementara riwayat booking
                            lama tetap terjaga.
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
