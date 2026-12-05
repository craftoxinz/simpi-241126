import { Head, Link, router } from '@inertiajs/react';
import {
    AlertTriangle,
    Boxes,
    CheckCircle2,
    CircleOff,
    Clock,
    EllipsisVertical,
    Eye,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Trash2,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import {
    UnitConditionBadge,
    UnitRotationBadge,
    UnitStatusBadge,
} from '@/components/equipment/equipment-status-badges';
import { EquipmentUnitFormSheet } from '@/components/equipment/equipment-unit-form-sheet';
import type {
    GlobalEquipmentUnitItem,
    ManualUnitMovementType,
    SelectOption,
} from '@/components/equipment/types';
import { UnitMovementDialog } from '@/components/equipment/unit-movement-dialog';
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
import { formatRupiah } from '@/lib/format';
import { index as equipmentUnitsIndex } from '@/routes/equipment-units';

type Filters = {
    search: string;
    equipment_id: string;
    status: string;
    condition: string;
    active: string;
};

type GlobalUnitStats = {
    total: number;
    active: number;
    available: number;
    rented: number;
    maintenance: number;
    damaged: number;
};

type Props = {
    units: PaginatedData<GlobalEquipmentUnitItem>;
    equipmentOptions: SelectOption[];
    filters: Filters;
    stats: GlobalUnitStats;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
};

const rotationFilterItems = [
    { label: 'Semua Rotasi', value: 'all' },
    { label: 'Dalam Rotasi', value: 'active' },
    { label: 'Nonaktif', value: 'inactive' },
];

function calculatePercentage(part: number, total: number): number {
    if (total === 0) {
        return 0;
    }

    return Math.round((part / total) * 100);
}

export default function EquipmentUnitsIndex({
    units,
    equipmentOptions,
    filters,
    stats,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
}: Props) {
    const [search, setSearch] = useState(filters.search);
    const [equipmentFilter, setEquipmentFilter] = useState(
        filters.equipment_id || 'all',
    );
    const [statusFilter, setStatusFilter] = useState(filters.status || 'all');
    const [conditionFilter, setConditionFilter] = useState(
        filters.condition || 'all',
    );
    const [activeFilter, setActiveFilter] = useState(filters.active || 'all');

    const [unitSheetOpen, setUnitSheetOpen] = useState(false);
    const [editingUnit, setEditingUnit] =
        useState<GlobalEquipmentUnitItem | null>(null);
    const [movementTarget, setMovementTarget] = useState<{
        unit: GlobalEquipmentUnitItem;
        actionType: ManualUnitMovementType;
    } | null>(null);
    const [deleteTarget, setDeleteTarget] =
        useState<GlobalEquipmentUnitItem | null>(null);
    const [deleting, setDeleting] = useState(false);

    const applyFilters = (next: {
        search: string;
        equipmentId: string;
        status: string;
        condition: string;
        active: string;
        perPage?: number;
    }) => {
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? units.per_page;

        if (next.search.trim() !== '') {
            query.search = next.search.trim();
        }

        if (next.equipmentId !== 'all') {
            query.equipment_id = next.equipmentId;
        }

        if (next.status !== 'all') {
            query.status = next.status;
        }

        if (next.condition !== 'all') {
            query.condition = next.condition;
        }

        if (next.active !== 'all') {
            query.active = next.active;
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        router.get(
            EquipmentUnitController.index.url({ query }),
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
            equipmentId: equipmentFilter,
            status: statusFilter,
            condition: conditionFilter,
            active: activeFilter,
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
                equipmentId: equipmentFilter,
                status: statusFilter,
                condition: conditionFilter,
                active: activeFilter,
            });
        }
    };

    const handleEquipmentChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextEquipment = value ?? 'all';
        setEquipmentFilter(nextEquipment);
        applyFilters({
            search,
            equipmentId: nextEquipment,
            status: statusFilter,
            condition: conditionFilter,
            active: activeFilter,
        });
    };

    const handleStatusChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextStatus = value ?? 'all';
        setStatusFilter(nextStatus);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: nextStatus,
            condition: conditionFilter,
            active: activeFilter,
        });
    };

    const handleConditionChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextCondition = value ?? 'all';
        setConditionFilter(nextCondition);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: statusFilter,
            condition: nextCondition,
            active: activeFilter,
        });
    };

    const handleActiveChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextActive = value ?? 'all';
        setActiveFilter(nextActive);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: statusFilter,
            condition: conditionFilter,
            active: nextActive,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setEquipmentFilter('all');
        setStatusFilter('all');
        setConditionFilter('all');
        setActiveFilter('all');

        applyFilters({
            search: '',
            equipmentId: 'all',
            status: 'all',
            condition: 'all',
            active: 'all',
        });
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

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: statusFilter,
            condition: conditionFilter,
            active: activeFilter,
            perPage: nextPerPage,
        });
    };

    const handleOpenCreate = () => {
        setEditingUnit(null);
        setUnitSheetOpen(true);
    };

    const handleOpenEdit = (unit: GlobalEquipmentUnitItem) => {
        setEditingUnit(unit);
        setUnitSheetOpen(true);
    };

    const handleConfirmDelete = () => {
        if (!deleteTarget) {
            return;
        }

        setDeleting(true);
        router.delete(
            EquipmentUnitController.destroy.url({
                equipment: deleteTarget.equipment_id,
                unit: deleteTarget.id,
            }),
            {
                preserveScroll: true,
                onFinish: () => {
                    setDeleting(false);
                    setDeleteTarget(null);
                },
            },
        );
    };

    const equipmentFilterItems = [
        { label: 'Semua Alat', value: 'all' },
        ...equipmentOptions,
    ];

    const statusFilterItems = [
        { label: 'Semua Status', value: 'all' },
        ...statusOptions,
    ];

    const conditionFilterItems = [
        { label: 'Semua Kondisi', value: 'all' },
        { label: 'Perlu Perhatian (Rusak)', value: 'damaged' },
        ...conditionOptions,
    ];

    const hasActiveFilters =
        search.trim() !== '' ||
        equipmentFilter !== 'all' ||
        statusFilter !== 'all' ||
        conditionFilter !== 'all' ||
        activeFilter !== 'all';

    const inactiveUnits = stats.total - stats.active;
    const availabilityPercent = calculatePercentage(
        stats.available,
        stats.active,
    );

    return (
        <>
            <Head title="Unit Fisik" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Unit Fisik
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pantau dan kelola seluruh unit fisik lintas alat,
                            status perawatan, kondisi, dan rotasi sewa.
                        </p>
                    </div>

                    <Button onClick={handleOpenCreate}>
                        <Plus data-icon="inline-start" />
                        Tambah Unit
                    </Button>
                </div>

                <StatCardGrid>
                    <StatCard
                        label="Unit Aktif"
                        value={stats.active.toLocaleString('id-ID')}
                        badge={{
                            label: `${stats.total} total`,
                            icon: Boxes,
                        }}
                        highlight={
                            stats.total === 0
                                ? 'Belum ada unit fisik'
                                : inactiveUnits === 0
                                  ? 'Semua unit dalam rotasi sewa'
                                  : `${inactiveUnits} unit dinonaktifkan`
                        }
                        highlightIcon={Boxes}
                        description="Stok fisik yang berada dalam rotasi sewa"
                    />

                    <StatCard
                        label="Tersedia"
                        value={stats.available.toLocaleString('id-ID')}
                        badge={{
                            label: `${availabilityPercent}%`,
                            icon: CheckCircle2,
                        }}
                        highlight={
                            stats.rented > 0
                                ? `${stats.rented} unit sedang disewa`
                                : 'Tidak ada unit yang sedang disewa'
                        }
                        highlightIcon={stats.rented > 0 ? Clock : CheckCircle2}
                        description="Unit aktif siap diserahkan ke penyewa"
                    />

                    <StatCard
                        label="Dalam Perawatan"
                        value={stats.maintenance.toLocaleString('id-ID')}
                        badge={{
                            label:
                                stats.maintenance > 0
                                    ? 'Sedang servis'
                                    : 'Semua siap',
                            icon: stats.maintenance > 0 ? Wrench : CheckCircle2,
                        }}
                        highlight={
                            stats.maintenance > 0
                                ? 'Otomatis keluar dari stok tersedia'
                                : 'Tidak ada unit yang sedang diservis'
                        }
                        highlightIcon={
                            stats.maintenance > 0 ? Wrench : CheckCircle2
                        }
                        description="Unit yang sedang dicuci atau diperbaiki"
                    />

                    <StatCard
                        label="Perlu Perhatian"
                        value={stats.damaged.toLocaleString('id-ID')}
                        badge={{
                            label:
                                stats.damaged > 0 ? 'Perlu cek' : 'Semua baik',
                            icon:
                                stats.damaged > 0
                                    ? AlertTriangle
                                    : CheckCircle2,
                        }}
                        highlight={
                            stats.damaged === 0
                                ? 'Semua unit dalam kondisi baik'
                                : `${stats.damaged} unit rusak ringan/berat`
                        }
                        highlightIcon={
                            stats.damaged > 0 ? AlertTriangle : CheckCircle2
                        }
                        description="Berdasarkan catatan kondisi terakhir"
                    />
                </StatCardGrid>

                <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                    <div className="relative flex-1 sm:max-w-xs">
                        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                        <Input
                            value={search}
                            onChange={(event) =>
                                handleSearchChange(event.target.value)
                            }
                            placeholder="Cari kode unit, nama alat, catatan..."
                            className="pr-9 pl-9"
                            aria-label="Cari unit fisik"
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
                        items={equipmentFilterItems}
                        value={equipmentFilter}
                        onValueChange={handleEquipmentChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-52"
                            aria-label="Filter jenis alat"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {equipmentFilterItems.map((item) => (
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
                        onValueChange={handleStatusChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-44"
                            aria-label="Filter status unit"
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
                        items={conditionFilterItems}
                        value={conditionFilter}
                        onValueChange={handleConditionChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-52"
                            aria-label="Filter kondisi unit"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {conditionFilterItems.map((item) => (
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
                        items={rotationFilterItems}
                        value={activeFilter}
                        onValueChange={handleActiveChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-40"
                            aria-label="Filter rotasi unit"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {rotationFilterItems.map((item) => (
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
                    {units.data.length === 0 ? (
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <Boxes />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada unit yang cocok'
                                        : 'Belum ada unit fisik'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Ubah kata kunci atau reset filter untuk melihat unit fisik lainnya.'
                                        : 'Daftarkan unit fisik pertama dengan kode unik untuk mulai melacak stok dan QR-Code.'}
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
                                        Tambah Unit
                                    </Button>
                                )}
                            </EmptyContent>
                        </Empty>
                    ) : (
                        <Table>
                            <TableHeader className="bg-muted">
                                <TableRow className="hover:bg-muted">
                                    <TableHead className="px-4 py-3">
                                        Kode Unit
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Alat
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Status
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Kondisi
                                    </TableHead>
                                    <TableHead className="px-4 py-3">
                                        Rotasi
                                    </TableHead>
                                    {canManagePurchasePrice && (
                                        <TableHead className="px-4 py-3">
                                            Harga Beli
                                        </TableHead>
                                    )}
                                    <TableHead className="px-4 py-3">
                                        Catatan
                                    </TableHead>
                                    <TableHead className="w-12 px-4 py-3 text-right">
                                        <span className="sr-only">Aksi</span>
                                    </TableHead>
                                </TableRow>
                            </TableHeader>
                            <TableBody>
                                {units.data.map((unit) => (
                                    <TableRow key={unit.id}>
                                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                            <Badge
                                                variant="secondary"
                                                className="font-mono font-medium"
                                            >
                                                {unit.unit_code}
                                            </Badge>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            <div className="flex flex-col gap-0.5">
                                                <Link
                                                    href={EquipmentController.show(
                                                        unit.equipment_id,
                                                    )}
                                                    prefetch
                                                    className="font-medium underline-offset-4 hover:underline"
                                                >
                                                    {unit.equipment_name}
                                                </Link>
                                                {unit.category_name && (
                                                    <span className="text-xs text-muted-foreground">
                                                        {unit.category_name}
                                                    </span>
                                                )}
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                            <UnitStatusBadge
                                                status={unit.status}
                                                label={unit.status_label}
                                            />
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                            <UnitConditionBadge
                                                condition={unit.unit_condition}
                                                label={
                                                    unit.unit_condition_label
                                                }
                                            />
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                            <UnitRotationBadge
                                                isActive={unit.is_active}
                                            />
                                        </TableCell>

                                        {canManagePurchasePrice && (
                                            <TableCell className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                                                {formatRupiah(
                                                    unit.purchase_price,
                                                )}
                                            </TableCell>
                                        )}

                                        <TableCell className="max-w-xs px-4 py-3.5 text-muted-foreground">
                                            <p className="truncate">
                                                {unit.notes ?? '—'}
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
                                                        {unit.unit_code}
                                                    </span>
                                                </DropdownMenuTrigger>
                                                <DropdownMenuContent align="end">
                                                    {unit.is_active &&
                                                        unit.status !==
                                                            'rented' && (
                                                            <>
                                                                <DropdownMenuGroup>
                                                                    {unit.status ===
                                                                    'available' ? (
                                                                        <DropdownMenuItem
                                                                            onClick={() =>
                                                                                setMovementTarget(
                                                                                    {
                                                                                        unit,
                                                                                        actionType:
                                                                                            'maintenance_out',
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            <Wrench />
                                                                            Kirim
                                                                            Servis
                                                                        </DropdownMenuItem>
                                                                    ) : (
                                                                        <DropdownMenuItem
                                                                            onClick={() =>
                                                                                setMovementTarget(
                                                                                    {
                                                                                        unit,
                                                                                        actionType:
                                                                                            'maintenance_in',
                                                                                    },
                                                                                )
                                                                            }
                                                                        >
                                                                            <CheckCircle2 />
                                                                            Selesai
                                                                            Servis
                                                                        </DropdownMenuItem>
                                                                    )}
                                                                    <DropdownMenuItem
                                                                        onClick={() =>
                                                                            setMovementTarget(
                                                                                {
                                                                                    unit,
                                                                                    actionType:
                                                                                        'deactivated',
                                                                                },
                                                                            )
                                                                        }
                                                                    >
                                                                        <CircleOff />
                                                                        Keluarkan
                                                                        dari
                                                                        Rotasi
                                                                    </DropdownMenuItem>
                                                                </DropdownMenuGroup>
                                                                <DropdownMenuSeparator />
                                                            </>
                                                        )}
                                                    {!unit.is_active && (
                                                        <>
                                                            <DropdownMenuGroup>
                                                                <DropdownMenuItem
                                                                    onClick={() =>
                                                                        setMovementTarget(
                                                                            {
                                                                                unit,
                                                                                actionType:
                                                                                    'reactivated',
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <RotateCcw />
                                                                    Aktifkan
                                                                    Kembali
                                                                </DropdownMenuItem>
                                                            </DropdownMenuGroup>
                                                            <DropdownMenuSeparator />
                                                        </>
                                                    )}
                                                    <DropdownMenuGroup>
                                                        <DropdownMenuItem
                                                            render={
                                                                <Link
                                                                    href={EquipmentController.show(
                                                                        unit.equipment_id,
                                                                    )}
                                                                    prefetch
                                                                />
                                                            }
                                                        >
                                                            <Eye />
                                                            Lihat Alat
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                handleOpenEdit(
                                                                    unit,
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
                                                                unit.status ===
                                                                'rented'
                                                            }
                                                            onClick={() =>
                                                                setDeleteTarget(
                                                                    unit,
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
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>

                <DataTablePagination
                    pagination={units}
                    itemLabel="unit"
                    onPageChange={handlePageChange}
                    onPerPageChange={handlePerPageChange}
                />
            </div>

            <EquipmentUnitFormSheet
                open={unitSheetOpen}
                onOpenChange={setUnitSheetOpen}
                equipmentId={editingUnit?.equipment_id ?? null}
                equipmentOptions={equipmentOptions}
                unit={editingUnit}
                statusOptions={statusOptions}
                conditionOptions={conditionOptions}
                canManagePurchasePrice={canManagePurchasePrice}
            />

            <UnitMovementDialog
                open={movementTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setMovementTarget(null);
                    }
                }}
                equipmentId={movementTarget?.unit.equipment_id ?? 0}
                unit={movementTarget?.unit ?? null}
                actionType={movementTarget?.actionType ?? null}
                conditionOptions={conditionOptions}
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
                        <AlertDialogTitle>Hapus unit fisik?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Unit{' '}
                            <span className="font-mono font-medium text-foreground">
                                {deleteTarget?.unit_code}
                            </span>{' '}
                            akan diarsipkan (soft delete) dan dikeluarkan dari
                            perhitungan stok inventaris.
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

EquipmentUnitsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Inventaris',
        },
        {
            title: 'Unit Fisik',
            href: equipmentUnitsIndex(),
        },
    ],
};
