import { Head, router } from '@inertiajs/react';
import {
    AlertCircle,
    CheckCircle2,
    EllipsisVertical,
    FileText,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Sparkles,
    Tag,
    Tags,
    Trash2,
    TrendingUp,
    X,
} from 'lucide-react';
import { useState } from 'react';
import CategoryController from '@/actions/App/Http/Controllers/CategoryController';
import {
    CategoryFormSheet,
    type CategoryItem,
} from '@/components/categories/category-form-sheet';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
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
import { index as categoriesIndex } from '@/routes/categories';

type Filters = {
    search: string;
};

type CategoryStats = {
    total: number;
    with_description: number;
    with_icon: number;
    complete: number;
    added_this_month: number;
};

type Props = {
    categories: PaginatedData<CategoryItem>;
    filters: Filters;
    stats: CategoryStats;
};

function calculatePercentage(part: number, total: number): number {
    if (total === 0) {
        return 0;
    }

    return Math.round((part / total) * 100);
}

export default function CategoriesIndex({ categories, filters, stats }: Props) {
    const [search, setSearch] = useState(filters.search);
    const [formSheetOpen, setFormSheetOpen] = useState(false);
    const [editingCategory, setEditingCategory] = useState<CategoryItem | null>(
        null,
    );
    const [deleteTarget, setDeleteTarget] = useState<CategoryItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const applyFilters = (next: { search: string; perPage?: number }) => {
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? categories.per_page;

        if (next.search.trim() !== '') {
            query.search = next.search.trim();
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        router.get(
            CategoryController.index.url({ query }),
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

        applyFilters({ search: nextSearch });
    }, 300);

    const handleSearchChange = (value: string) => {
        setSearch(value);
        debouncedSearch.call(value);
    };

    const handleClearSearch = () => {
        debouncedSearch.cancel();
        setSearch('');

        if (filters.search !== '') {
            applyFilters({ search: '' });
        }
    };

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            perPage: nextPerPage,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        const query =
            categories.per_page !== 10 ? { per_page: categories.per_page } : {};

        router.get(
            CategoryController.index.url({ query }),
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
        setEditingCategory(null);
        setFormSheetOpen(true);
    };

    const handleOpenEdit = (category: CategoryItem) => {
        setEditingCategory(category);
        setFormSheetOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(CategoryController.destroy.url(deleteTarget.id), {
            preserveScroll: true,
            onFinish: () => {
                setDeleting(false);
                setDeleteTarget(null);
            },
        });
    };

    const hasActiveFilters = search.trim() !== '';

    const descriptionPercent = calculatePercentage(
        stats.with_description,
        stats.total,
    );
    const iconPercent = calculatePercentage(stats.with_icon, stats.total);
    const completionPercent = calculatePercentage(stats.complete, stats.total);
    const missingDescription = stats.total - stats.with_description;
    const missingIcon = stats.total - stats.with_icon;
    const incompleteCount = stats.total - stats.complete;

    return (
        <>
            <Head title="Kategori Alat" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Kategori Alat
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Kelola kategori peralatan camping untuk
                            pengelompokan katalog dan inventaris.
                        </p>
                    </div>

                    <Button onClick={handleOpenCreate}>
                        <Plus data-icon="inline-start" />
                        Tambah Kategori
                    </Button>
                </div>

                <StatCardGrid>
                    <StatCard
                        label="Total Kategori"
                        value={stats.total.toLocaleString('id-ID')}
                        badge={{
                            label:
                                stats.added_this_month > 0
                                    ? `+${stats.added_this_month} bulan ini`
                                    : 'Stabil',
                            icon:
                                stats.added_this_month > 0 ? TrendingUp : Tags,
                        }}
                        highlight={
                            stats.added_this_month > 0
                                ? `Bertambah ${stats.added_this_month} kategori baru`
                                : 'Struktur kategori stabil'
                        }
                        highlightIcon={
                            stats.added_this_month > 0 ? TrendingUp : Tags
                        }
                        description="Seluruh kategori peralatan terdaftar"
                    />

                    <StatCard
                        label="Dengan Deskripsi"
                        value={stats.with_description.toLocaleString('id-ID')}
                        badge={{
                            label: `${descriptionPercent}%`,
                            icon: FileText,
                        }}
                        highlight={
                            stats.total === 0
                                ? 'Belum ada kategori'
                                : missingDescription === 0
                                  ? 'Semua kategori berdeskripsi'
                                  : `${missingDescription} belum berdeskripsi`
                        }
                        highlightIcon={
                            missingDescription === 0 && stats.total > 0
                                ? CheckCircle2
                                : FileText
                        }
                        description="Keterangan tampil pada katalog alat"
                    />

                    <StatCard
                        label="Dengan Ikon"
                        value={stats.with_icon.toLocaleString('id-ID')}
                        badge={{
                            label: `${iconPercent}%`,
                            icon: Sparkles,
                        }}
                        highlight={
                            stats.total === 0
                                ? 'Belum ada ikon dipilih'
                                : missingIcon === 0
                                  ? 'Semua ikon telah dipilih'
                                  : `${missingIcon} pakai ikon bawaan`
                        }
                        highlightIcon={
                            missingIcon === 0 && stats.total > 0
                                ? Sparkles
                                : Tag
                        }
                        description="Identitas visual pada daftar kategori"
                    />

                    <StatCard
                        label="Kelengkapan Data"
                        value={`${completionPercent}%`}
                        badge={{
                            label: `${stats.complete}/${stats.total}`,
                            icon: CheckCircle2,
                        }}
                        highlight={
                            stats.total === 0
                                ? 'Menunggu data kategori'
                                : incompleteCount === 0
                                  ? 'Semua metadata lengkap'
                                  : `${incompleteCount} perlu dilengkapi`
                        }
                        highlightIcon={
                            incompleteCount === 0 && stats.total > 0
                                ? TrendingUp
                                : AlertCircle
                        }
                        description="Memiliki deskripsi dan ikon visual"
                    />
                </StatCardGrid>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                    <div className="relative flex-1 sm:max-w-sm">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Cari nama, slug, atau deskripsi..."
                            className="pr-9 pl-9"
                            aria-label="Cari kategori alat"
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
                    {categories.data.length === 0 ? (
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Tags />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada kategori yang cocok'
                                        : 'Belum ada kategori alat'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Coba ubah kata kunci pencarian atau reset filter untuk melihat kategori lainnya.'
                                        : 'Tambahkan kategori peralatan pertama agar katalog dan inventaris lebih terstruktur.'}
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
                                        Tambah Kategori
                                    </Button>
                                )}
                            </EmptyContent>
                        </Empty>
                    ) : (
                        <Table>
                            <TableHeader className="bg-muted">
                                <TableRow className="hover:bg-muted">
                                    <TableHead className="px-4 py-3">
                                        Kategori
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Slug
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Deskripsi
                                    </TableHead>
                                    <TableHead className="w-12 px-4 py-3 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {categories.data.map((category) => {
                                    const IconComponent = resolveCategoryIcon(
                                        category.icon,
                                    );

                                    return (
                                        <TableRow key={category.id}>
                                            <TableCell className="px-4 py-3.5 font-medium text-foreground">
                                                <div className="flex items-center gap-3">
                                                    <div className="flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/50 text-muted-foreground">
                                                        {IconComponent ? (
                                                            <IconComponent className="size-4 text-foreground" />
                                                        ) : (
                                                            <Tag className="size-4" />
                                                        )}
                                                    </div>
                                                    <span>{category.name}</span>
                                                </div>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5">
                                                <Badge
                                                    variant="secondary"
                                                    className="font-mono font-normal"
                                                >
                                                    {category.slug}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="max-w-md px-4 py-3.5 text-muted-foreground">
                                                <p className="truncate">
                                                    {category.description ??
                                                        '—'}
                                                </p>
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
                                                            {category.name}
                                                        </span>
                                                    </DropdownMenuTrigger>
                                                    <DropdownMenuContent align="end">
                                                        <DropdownMenuGroup>
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    handleOpenEdit(
                                                                        category,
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
                                                                        category,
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
                    pagination={categories}
                    itemLabel="kategori"
                    onPageChange={handlePageChange}
                    onPerPageChange={handlePerPageChange}
                />
            </div>

            <CategoryFormSheet
                open={formSheetOpen}
                onOpenChange={setFormSheetOpen}
                category={editingCategory}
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
                        <AlertDialogTitle>Hapus kategori?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Kategori{' '}
                            <span className="font-medium text-foreground">
                                {deleteTarget?.name}
                            </span>{' '}
                            akan dihapus permanen dari daftar master data.
                            Tindakan ini tidak dapat dibatalkan.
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

CategoriesIndex.layout = {
    breadcrumbs: [
        {
            title: 'Kategori Alat',
            href: categoriesIndex(),
        },
    ],
};
