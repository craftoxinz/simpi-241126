import { Head, Link, router } from '@inertiajs/react';
import {
    Boxes,
    CheckCircle2,
    CircleOff,
    EllipsisVertical,
    Eye,
    History,
    Pencil,
    Plus,
    QrCode,
    RotateCcw,
    Search,
    Trash2,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import InventoryLogController from '@/actions/App/Http/Controllers/InventoryLogController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import {
    UnitConditionBadge,
    UnitStatusIndicator,
} from '@/components/equipment/equipment-status-badges';
import { EquipmentUnitFormSheet } from '@/components/equipment/equipment-unit-form-sheet';
import type {
    EquipmentUnitSelectOption,
    GlobalEquipmentUnitItem,
    ManualUnitMovementType,
    SelectOption,
} from '@/components/equipment/types';
import { UnitMovementDialog } from '@/components/equipment/unit-movement-dialog';
import {
    UnitQrDialog,
    type UnitQrDialogTarget,
} from '@/components/equipment/unit-qr-dialog';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { toast } from '@/components/ui/toast';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { formatRupiah } from '@/lib/format';
import { index as equipmentUnitsIndex } from '@/routes/equipment-units';

type Filters = {
    search: string;
    equipment_id: string;
    status: string;
    condition: string;
};

type GlobalUnitStats = {
    total: number;
    available: number;
    rented: number;
    maintenance: number;
    inactive: number;
};

type Props = {
    units: PaginatedData<GlobalEquipmentUnitItem>;
    equipmentOptions: EquipmentUnitSelectOption[];
    filters: Filters;
    stats: GlobalUnitStats;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
};

export default function EquipmentUnitsIndex({
    units,
    equipmentOptions,
    filters,
    stats,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
}: Props) {
    const normalizedEquipmentFilter = filters.equipment_id || 'all';
    const normalizedStatusFilter = filters.status || 'all';
    const normalizedConditionFilter = filters.condition || 'all';

    const [search, setSearch] = useState(filters.search);
    const [previousFiltersSearch, setPreviousFiltersSearch] = useState(
        filters.search,
    );
    const [lastRequestedSearch, setLastRequestedSearch] = useState<
        string | null
    >(null);
    const [equipmentFilter, setEquipmentFilter] = useState(
        normalizedEquipmentFilter,
    );
    const [previousEquipmentFilter, setPreviousEquipmentFilter] = useState(
        normalizedEquipmentFilter,
    );
    const [statusFilter, setStatusFilter] = useState(normalizedStatusFilter);
    const [previousStatusFilter, setPreviousStatusFilter] = useState(
        normalizedStatusFilter,
    );
    const [conditionFilter, setConditionFilter] = useState(
        normalizedConditionFilter,
    );
    const [previousConditionFilter, setPreviousConditionFilter] = useState(
        normalizedConditionFilter,
    );

    const [unitSheetOpen, setUnitSheetOpen] = useState(false);
    const [editingUnit, setEditingUnit] =
        useState<GlobalEquipmentUnitItem | null>(null);
    const [movementTarget, setMovementTarget] = useState<{
        unit: GlobalEquipmentUnitItem;
        actionType: ManualUnitMovementType;
    } | null>(null);
    const [qrTarget, setQrTarget] = useState<UnitQrDialogTarget | null>(null);
    const [deleteTarget, setDeleteTarget] =
        useState<GlobalEquipmentUnitItem | null>(null);
    const [lastDeleteTarget, setLastDeleteTarget] =
        useState<GlobalEquipmentUnitItem | null>(null);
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

    if (previousEquipmentFilter !== normalizedEquipmentFilter) {
        setPreviousEquipmentFilter(normalizedEquipmentFilter);
        setEquipmentFilter(normalizedEquipmentFilter);
    }

    if (previousStatusFilter !== normalizedStatusFilter) {
        setPreviousStatusFilter(normalizedStatusFilter);
        setStatusFilter(normalizedStatusFilter);
    }

    if (previousConditionFilter !== normalizedConditionFilter) {
        setPreviousConditionFilter(normalizedConditionFilter);
        setConditionFilter(normalizedConditionFilter);
    }

    if (deleteTarget !== null && deleteTarget !== lastDeleteTarget) {
        setLastDeleteTarget(deleteTarget);
    }

    const displayDeleteTarget = deleteTarget ?? lastDeleteTarget;
    const hasAppliedFilters =
        filters.search !== '' ||
        filters.equipment_id !== '' ||
        filters.status !== '' ||
        filters.condition !== '';

    const applyFilters = (next: {
        search: string;
        equipmentId: string;
        status: string;
        condition: string;
        perPage?: number;
        includeStats?: boolean;
    }) => {
        const trimmedSearch = next.search.trim();
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? units.per_page;

        if (trimmedSearch !== '') {
            query.search = trimmedSearch;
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

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        if (trimmedSearch !== filters.search) {
            setLastRequestedSearch(trimmedSearch);
        }

        router.get(
            EquipmentUnitController.index.url({ query }),
            {},
            {
                only: next.includeStats
                    ? ['units', 'filters', 'stats']
                    : ['units', 'filters'],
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
            });
        }
    };

    const handleEquipmentChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextEquipment = value ?? 'all';

        if (nextEquipment === equipmentFilter) {
            return;
        }

        setEquipmentFilter(nextEquipment);
        applyFilters({
            search,
            equipmentId: nextEquipment,
            status: statusFilter,
            condition: conditionFilter,
            includeStats: true,
        });
    };

    const handleStatusChange = (value: string) => {
        debouncedSearch.cancel();
        const nextStatus = value || 'all';

        if (nextStatus === statusFilter) {
            return;
        }

        setStatusFilter(nextStatus);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: nextStatus,
            condition: conditionFilter,
        });
    };

    const handleConditionChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextCondition = value ?? 'all';

        if (nextCondition === conditionFilter) {
            return;
        }

        setConditionFilter(nextCondition);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            status: statusFilter,
            condition: nextCondition,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setEquipmentFilter('all');
        setStatusFilter('all');
        setConditionFilter('all');

        if (hasAppliedFilters) {
            applyFilters({
                search: '',
                equipmentId: 'all',
                status: 'all',
                condition: 'all',
                includeStats: filters.equipment_id !== '',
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
                only: ['units', 'filters'],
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
        if (!deleteTarget || deleting) {
            return;
        }

        setDeleting(true);
        router.delete(
            EquipmentUnitController.destroy.url({
                equipment: deleteTarget.equipment_id,
                unit: deleteTarget.id,
            }),
            {
                only: ['units', 'stats'],
                preserveScroll: true,
                onSuccess: () => {
                    setDeleteTarget(null);
                },
                onError: (errors) => {
                    const message = Object.values(errors)[0];

                    if (message) {
                        toast.add({
                            type: 'error',
                            title: message,
                            priority: 'high',
                        });
                    }

                    setDeleteTarget(null);
                },
                onFinish: () => {
                    setDeleting(false);
                },
            },
        );
    };

    const equipmentFilterItems = [
        { label: 'Semua Alat', value: 'all' },
        ...equipmentOptions,
    ];

    const conditionFilterItems = [
        { label: 'Semua Kondisi', value: 'all' },
        ...conditionOptions,
    ];

    const statusTabs = [
        { value: 'all', label: 'Semua', count: stats.total },
        { value: 'available', label: 'Tersedia', count: stats.available },
        { value: 'rented', label: 'Disewa', count: stats.rented },
        { value: 'maintenance', label: 'Perawatan', count: stats.maintenance },
        { value: 'inactive', label: 'Nonaktif', count: stats.inactive },
    ];

    const hasActiveFilters =
        search.trim() !== '' ||
        equipmentFilter !== 'all' ||
        statusFilter !== 'all' ||
        conditionFilter !== 'all';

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
                            status operasional, perawatan, dan kondisi.
                        </p>
                    </div>

                    <Button onClick={handleOpenCreate}>
                        <Plus data-icon="inline-start" />
                        Tambah Unit
                    </Button>
                </div>

                <div className="flex flex-col gap-4">
                    <Tabs
                        value={statusFilter}
                        onValueChange={handleStatusChange}
                    >
                        <TabsList className="max-w-full **:data-[slot=badge]:h-5 **:data-[slot=badge]:min-w-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:bg-muted-foreground/30 **:data-[slot=badge]:px-1.5 **:data-[slot=badge]:tabular-nums max-sm:h-auto max-sm:flex-wrap">
                            {statusTabs.map((tab) => (
                                <TabsTrigger key={tab.value} value={tab.value}>
                                    {tab.label}
                                    <Badge variant="secondary">
                                        {tab.count.toLocaleString('id-ID')}
                                    </Badge>
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </Tabs>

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
                            items={conditionFilterItems}
                            value={conditionFilter}
                            onValueChange={handleConditionChange}
                        >
                            <SelectTrigger
                                className="w-full sm:w-44"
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
                                                        unit.equipment_slug,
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
                                            <UnitStatusIndicator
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

                                        {canManagePurchasePrice && (
                                            <TableCell className="px-4 py-3.5 whitespace-nowrap tabular-nums">
                                                {formatRupiah(
                                                    unit.purchase_price,
                                                )}
                                            </TableCell>
                                        )}

                                        <TableCell className="max-w-md px-4 py-3.5 text-muted-foreground">
                                            <p
                                                className="truncate"
                                                title={unit.notes ?? undefined}
                                            >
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
                                                <DropdownMenuContent
                                                    align="end"
                                                    className="w-auto"
                                                >
                                                    {(unit.status ===
                                                        'available' ||
                                                        unit.status ===
                                                            'maintenance') && (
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
                                                                    Nonaktifkan
                                                                </DropdownMenuItem>
                                                            </DropdownMenuGroup>
                                                            <DropdownMenuSeparator />
                                                        </>
                                                    )}
                                                    {unit.status ===
                                                        'inactive' && (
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
                                                            onClick={() =>
                                                                setQrTarget({
                                                                    id: unit.id,
                                                                    unit_code:
                                                                        unit.unit_code,
                                                                    equipment_name:
                                                                        unit.equipment_name,
                                                                    category_name:
                                                                        unit.category_name,
                                                                })
                                                            }
                                                        >
                                                            <QrCode />
                                                            Lihat QR-Code
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            render={
                                                                <Link
                                                                    href={EquipmentController.show(
                                                                        unit.equipment_slug,
                                                                    )}
                                                                    prefetch
                                                                />
                                                            }
                                                        >
                                                            <Eye />
                                                            Lihat Alat
                                                        </DropdownMenuItem>
                                                        <DropdownMenuItem
                                                            render={
                                                                <Link
                                                                    href={InventoryLogController.index(
                                                                        {
                                                                            query: {
                                                                                equipment_id:
                                                                                    unit.equipment_id,
                                                                                search: unit.unit_code,
                                                                            },
                                                                        },
                                                                    )}
                                                                    prefetch
                                                                />
                                                            }
                                                        >
                                                            <History />
                                                            Lihat Riwayat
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
                                                                    'rented' ||
                                                                unit.status ===
                                                                    'maintenance'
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
                defaultEquipmentId={
                    equipmentFilter !== 'all' ? Number(equipmentFilter) : null
                }
                equipmentOptions={equipmentOptions}
                unit={editingUnit}
                statusOptions={statusOptions}
                conditionOptions={conditionOptions}
                canManagePurchasePrice={canManagePurchasePrice}
                reloadOnly={['units', 'stats', 'equipmentOptions']}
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
                reloadOnly={['units', 'stats']}
            />

            <UnitQrDialog
                open={qrTarget !== null}
                onOpenChange={(open) => {
                    if (!open) {
                        setQrTarget(null);
                    }
                }}
                unit={qrTarget}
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
                                {displayDeleteTarget?.unit_code}
                            </span>{' '}
                            akan diarsipkan dan dikeluarkan dari daftar aktif.
                            Riwayat mutasinya tetap tersimpan untuk kebutuhan
                            audit.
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
