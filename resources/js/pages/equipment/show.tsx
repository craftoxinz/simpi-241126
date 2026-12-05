import { Head, router, setLayoutProps } from '@inertiajs/react';
import {
    AlertTriangle,
    Boxes,
    CheckCircle2,
    CircleOff,
    Clock,
    EllipsisVertical,
    FileText,
    History,
    Images,
    Package,
    Pencil,
    Plus,
    RotateCcw,
    Search,
    Tag,
    Trash2,
    Wrench,
    X,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { EquipmentFormSheet } from '@/components/equipment/equipment-form-sheet';
import { EquipmentPhotoGallery } from '@/components/equipment/equipment-photo-gallery';
import {
    CatalogStatusBadge,
    UnitConditionBadge,
    UnitEventBadge,
    UnitRotationBadge,
    UnitStatusBadge,
} from '@/components/equipment/equipment-status-badges';
import { EquipmentUnitFormSheet } from '@/components/equipment/equipment-unit-form-sheet';
import type {
    CategoryOption,
    EquipmentBase,
    EquipmentPhotoItem,
    EquipmentUnitEventItem,
    EquipmentUnitItem,
    ManualUnitMovementType,
    SelectOption,
    UnitEventTypeOption,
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
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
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
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { resolveCategoryIcon } from '@/lib/category-icons';
import { formatDateTime, formatRupiah } from '@/lib/format';
import {
    index as equipmentIndex,
    show as equipmentShow,
} from '@/routes/equipment';

type UnitFilters = {
    unit_search: string;
    unit_status: string;
    unit_condition: string;
    unit_active: string;
};

type EventFilters = {
    event_unit_id: string;
    event_direction: string;
    event_type: string;
};

type UnitStats = {
    total: number;
    active: number;
    available: number;
    rented: number;
    maintenance: number;
    damaged: number;
    photos_count: number;
    events_count: number;
};

type Props = {
    equipment: EquipmentBase;
    units: EquipmentUnitItem[];
    photos: EquipmentPhotoItem[];
    categories: CategoryOption[];
    unitEvents: PaginatedData<EquipmentUnitEventItem>;
    eventUnitOptions: SelectOption[];
    eventFilters: EventFilters;
    unitFilters: UnitFilters;
    unitStats: UnitStats;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    eventDirectionOptions: SelectOption[];
    eventTypeOptions: UnitEventTypeOption[];
    canManagePurchasePrice: boolean;
};

const rotationFilterItems = [
    { label: 'Semua Rotasi', value: 'all' },
    { label: 'Dalam Rotasi', value: 'active' },
    { label: 'Nonaktif', value: 'inactive' },
];

export default function EquipmentShow({
    equipment,
    units,
    photos,
    categories,
    unitEvents,
    eventUnitOptions,
    eventFilters,
    unitFilters,
    unitStats,
    statusOptions,
    conditionOptions,
    eventDirectionOptions,
    eventTypeOptions,
    canManagePurchasePrice,
}: Props) {
    const [activeTab, setActiveTab] = useState<string>(() =>
        eventFilters.event_unit_id !== '' ||
        eventFilters.event_direction !== '' ||
        eventFilters.event_type !== '' ||
        unitEvents.current_page > 1
            ? 'history'
            : 'units',
    );

    const [unitSearch, setUnitSearch] = useState(unitFilters.unit_search);
    const [unitStatus, setUnitStatus] = useState(
        unitFilters.unit_status || 'all',
    );
    const [unitCondition, setUnitCondition] = useState(
        unitFilters.unit_condition || 'all',
    );
    const [unitActive, setUnitActive] = useState(
        unitFilters.unit_active || 'all',
    );

    const [eventUnitId, setEventUnitId] = useState(
        eventFilters.event_unit_id || 'all',
    );
    const [eventDirection, setEventDirection] = useState(
        eventFilters.event_direction || 'all',
    );
    const [eventType, setEventType] = useState(
        eventFilters.event_type || 'all',
    );

    const [equipmentSheetOpen, setEquipmentSheetOpen] = useState(false);

    const [unitSheetOpen, setUnitSheetOpen] = useState(false);
    const [editingUnit, setEditingUnit] = useState<EquipmentUnitItem | null>(
        null,
    );
    const [movementTarget, setMovementTarget] = useState<{
        unit: EquipmentUnitItem;
        actionType: ManualUnitMovementType;
    } | null>(null);
    const [deleteUnitTarget, setDeleteUnitTarget] =
        useState<EquipmentUnitItem | null>(null);
    const [deletingUnit, setDeletingUnit] = useState(false);

    useEffect(() => {
        setLayoutProps({
            breadcrumbs: [
                {
                    title: 'Inventaris',
                },
                {
                    title: 'Daftar Alat',
                    href: equipmentIndex(),
                },
                {
                    title: equipment.name,
                    href: equipmentShow(equipment.id),
                },
            ],
        });
    }, [equipment.id, equipment.name]);

    const applyFilters = (next: {
        unitSearch: string;
        unitStatus: string;
        unitCondition: string;
        unitActive: string;
        eventUnitId: string;
        eventDirection: string;
        eventType: string;
    }) => {
        const query: Record<string, string> = {};

        if (next.unitSearch.trim() !== '') {
            query.unit_search = next.unitSearch.trim();
        }

        if (next.unitStatus !== 'all') {
            query.unit_status = next.unitStatus;
        }

        if (next.unitCondition !== 'all') {
            query.unit_condition = next.unitCondition;
        }

        if (next.unitActive !== 'all') {
            query.unit_active = next.unitActive;
        }

        if (next.eventUnitId !== 'all') {
            query.event_unit_id = next.eventUnitId;
        }

        if (next.eventDirection !== 'all') {
            query.event_direction = next.eventDirection;
        }

        if (next.eventType !== 'all') {
            query.event_type = next.eventType;
        }

        router.get(
            EquipmentController.show.url(equipment.id, { query }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    };

    const debouncedUnitSearch = useDebouncedCallback((nextSearch: string) => {
        if (nextSearch.trim() === unitFilters.unit_search) {
            return;
        }

        applyFilters({
            unitSearch: nextSearch,
            unitStatus,
            unitCondition,
            unitActive,
            eventUnitId,
            eventDirection,
            eventType,
        });
    }, 300);

    const handleUnitSearchChange = (value: string) => {
        setUnitSearch(value);
        debouncedUnitSearch.call(value);
    };

    const handleClearUnitSearch = () => {
        debouncedUnitSearch.cancel();
        setUnitSearch('');

        if (unitFilters.unit_search !== '') {
            applyFilters({
                unitSearch: '',
                unitStatus,
                unitCondition,
                unitActive,
                eventUnitId,
                eventDirection,
                eventType,
            });
        }
    };

    const handleUnitStatusChange = (value: string | null) => {
        debouncedUnitSearch.cancel();
        const nextStatus = value ?? 'all';
        setUnitStatus(nextStatus);
        applyFilters({
            unitSearch,
            unitStatus: nextStatus,
            unitCondition,
            unitActive,
            eventUnitId,
            eventDirection,
            eventType,
        });
    };

    const handleUnitConditionChange = (value: string | null) => {
        debouncedUnitSearch.cancel();
        const nextCondition = value ?? 'all';
        setUnitCondition(nextCondition);
        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition: nextCondition,
            unitActive,
            eventUnitId,
            eventDirection,
            eventType,
        });
    };

    const handleUnitActiveChange = (value: string | null) => {
        debouncedUnitSearch.cancel();
        const nextActive = value ?? 'all';
        setUnitActive(nextActive);
        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition,
            unitActive: nextActive,
            eventUnitId,
            eventDirection,
            eventType,
        });
    };

    const handleResetUnitFilters = () => {
        debouncedUnitSearch.cancel();
        setUnitSearch('');
        setUnitStatus('all');
        setUnitCondition('all');
        setUnitActive('all');

        applyFilters({
            unitSearch: '',
            unitStatus: 'all',
            unitCondition: 'all',
            unitActive: 'all',
            eventUnitId,
            eventDirection,
            eventType,
        });
    };

    const handleEventUnitChange = (value: string | null) => {
        const nextUnitId = value ?? 'all';
        setEventUnitId(nextUnitId);
        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition,
            unitActive,
            eventUnitId: nextUnitId,
            eventDirection,
            eventType,
        });
    };

    const handleEventDirectionChange = (value: string | null) => {
        const nextDirection = value ?? 'all';
        setEventDirection(nextDirection);
        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition,
            unitActive,
            eventUnitId,
            eventDirection: nextDirection,
            eventType,
        });
    };

    const handleEventTypeChange = (value: string | null) => {
        const nextType = value ?? 'all';
        setEventType(nextType);
        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition,
            unitActive,
            eventUnitId,
            eventDirection,
            eventType: nextType,
        });
    };

    const handleResetEventFilters = () => {
        setEventUnitId('all');
        setEventDirection('all');
        setEventType('all');

        applyFilters({
            unitSearch,
            unitStatus,
            unitCondition,
            unitActive,
            eventUnitId: 'all',
            eventDirection: 'all',
            eventType: 'all',
        });
    };

    const handleEventPageChange = (url: string | null) => {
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

    const handleOpenCreateUnit = () => {
        setEditingUnit(null);
        setUnitSheetOpen(true);
    };

    const handleOpenEditUnit = (unit: EquipmentUnitItem) => {
        setEditingUnit(unit);
        setUnitSheetOpen(true);
    };

    const handleOpenMovementDialog = (
        unit: EquipmentUnitItem,
        actionType: ManualUnitMovementType,
    ) => {
        setMovementTarget({ unit, actionType });
    };

    const handleConfirmDeleteUnit = () => {
        if (!deleteUnitTarget) {
            return;
        }

        setDeletingUnit(true);
        router.delete(
            EquipmentUnitController.destroy.url({
                equipment: equipment.id,
                unit: deleteUnitTarget.id,
            }),
            {
                preserveScroll: true,
                onFinish: () => {
                    setDeletingUnit(false);
                    setDeleteUnitTarget(null);
                },
            },
        );
    };

    const statusFilterItems = [
        { label: 'Semua Status', value: 'all' },
        ...statusOptions,
    ];

    const conditionFilterItems = [
        { label: 'Semua Kondisi', value: 'all' },
        { label: 'Perlu Perhatian (Rusak)', value: 'damaged' },
        ...conditionOptions,
    ];

    const eventUnitFilterItems = [
        { label: 'Semua Unit', value: 'all' },
        ...eventUnitOptions,
    ];

    const eventDirectionFilterItems = [
        { label: 'Semua Arah', value: 'all' },
        ...eventDirectionOptions,
    ];

    const eventTypeFilterItems = [
        { label: 'Semua Aktivitas', value: 'all' },
        ...eventTypeOptions.map((option) => ({
            label: option.label,
            value: option.value,
        })),
    ];

    const hasActiveUnitFilters =
        unitSearch.trim() !== '' ||
        unitStatus !== 'all' ||
        unitCondition !== 'all' ||
        unitActive !== 'all';

    const hasActiveEventFilters =
        eventUnitId !== 'all' ||
        eventDirection !== 'all' ||
        eventType !== 'all';

    const CategoryIcon = resolveCategoryIcon(equipment.category?.icon);
    const inactiveUnits = unitStats.total - unitStats.active;

    return (
        <>
            <Head title={equipment.name} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex items-start gap-4">
                    <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/50 text-muted-foreground">
                        {equipment.primary_photo_url ? (
                            <img
                                src={equipment.primary_photo_url}
                                alt={equipment.name}
                                className="size-full object-cover"
                            />
                        ) : (
                            <Package className="size-6" />
                        )}
                    </div>

                    <div className="flex flex-col gap-1.5">
                        <div className="flex flex-wrap items-center gap-2">
                            <h1 className="text-2xl font-semibold tracking-tight">
                                {equipment.name}
                            </h1>
                            <CatalogStatusBadge
                                isActive={equipment.is_active}
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                            {equipment.category && (
                                <Badge variant="secondary">
                                    {CategoryIcon ? (
                                        <CategoryIcon data-icon="inline-start" />
                                    ) : (
                                        <Tag data-icon="inline-start" />
                                    )}
                                    {equipment.category.name}
                                </Badge>
                            )}
                            <span className="font-medium text-foreground tabular-nums">
                                {formatRupiah(equipment.price_per_day)} / hari
                            </span>
                            {equipment.capacity && (
                                <>
                                    <span aria-hidden="true">·</span>
                                    <span>Kapasitas: {equipment.capacity}</span>
                                </>
                            )}
                        </div>
                    </div>
                </div>

                <StatCardGrid>
                    <StatCard
                        label="Unit Aktif"
                        value={unitStats.active.toLocaleString('id-ID')}
                        badge={{
                            label: `${unitStats.total} total`,
                            icon: Boxes,
                        }}
                        highlight={
                            unitStats.total === 0
                                ? 'Belum ada unit terdaftar'
                                : inactiveUnits === 0
                                  ? 'Semua unit dalam rotasi'
                                  : `${inactiveUnits} unit dinonaktifkan`
                        }
                        highlightIcon={Boxes}
                        description="Unit fisik yang tersedia untuk rotasi sewa"
                    />

                    <StatCard
                        label="Tersedia"
                        value={unitStats.available.toLocaleString('id-ID')}
                        badge={{
                            label: 'Siap sewa',
                            icon: CheckCircle2,
                        }}
                        highlight={
                            unitStats.rented > 0 && unitStats.maintenance > 0
                                ? `${unitStats.rented} disewa · ${unitStats.maintenance} perawatan`
                                : unitStats.rented > 0
                                  ? `${unitStats.rented} unit sedang disewa`
                                  : unitStats.maintenance > 0
                                    ? `${unitStats.maintenance} unit dalam perawatan`
                                    : 'Seluruh unit aktif ada di gudang'
                        }
                        highlightIcon={
                            unitStats.rented > 0
                                ? Clock
                                : unitStats.maintenance > 0
                                  ? Wrench
                                  : CheckCircle2
                        }
                        description="Unit aktif dengan status tersedia"
                    />

                    <StatCard
                        label="Perlu Perhatian"
                        value={unitStats.damaged.toLocaleString('id-ID')}
                        badge={{
                            label:
                                unitStats.damaged > 0
                                    ? 'Perlu cek'
                                    : 'Semua baik',
                            icon:
                                unitStats.damaged > 0
                                    ? AlertTriangle
                                    : CheckCircle2,
                        }}
                        highlight={
                            unitStats.damaged === 0
                                ? 'Tidak ada unit rusak'
                                : `${unitStats.damaged} unit rusak ringan/berat`
                        }
                        highlightIcon={
                            unitStats.damaged > 0 ? AlertTriangle : CheckCircle2
                        }
                        description="Berdasarkan catatan kondisi terakhir"
                    />

                    <StatCard
                        label="Galeri Foto"
                        value={unitStats.photos_count.toLocaleString('id-ID')}
                        badge={{
                            label:
                                unitStats.photos_count > 0
                                    ? 'Siap tampil'
                                    : 'Kosong',
                            icon: Images,
                        }}
                        highlight={
                            unitStats.photos_count > 0
                                ? 'Foto utama siap di katalog'
                                : 'Belum ada foto diunggah'
                        }
                        highlightIcon={Images}
                        description="Foto tampilan katalog dan halaman detail"
                    />
                </StatCardGrid>

                <Tabs
                    value={activeTab}
                    onValueChange={setActiveTab}
                    className="gap-4"
                >
                    <TabsList className="**:data-[slot=badge]:h-5 **:data-[slot=badge]:min-w-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:bg-muted-foreground/30 **:data-[slot=badge]:px-1 **:data-[slot=badge]:tabular-nums">
                        <TabsTrigger value="units">
                            <Boxes data-icon="inline-start" />
                            Unit Fisik
                            <Badge variant="secondary">{unitStats.total}</Badge>
                        </TabsTrigger>
                        <TabsTrigger value="photos">
                            <Images data-icon="inline-start" />
                            Galeri Foto
                            <Badge variant="secondary">{photos.length}</Badge>
                        </TabsTrigger>
                        <TabsTrigger value="details">
                            <FileText data-icon="inline-start" />
                            Spesifikasi & Detail
                        </TabsTrigger>
                        <TabsTrigger value="history">
                            <History data-icon="inline-start" />
                            Riwayat
                            <Badge variant="secondary">
                                {unitStats.events_count}
                            </Badge>
                        </TabsTrigger>
                    </TabsList>

                    <TabsContent value="units" className="flex flex-col gap-4">
                        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
                            <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                                <div className="relative flex-1 sm:max-w-xs">
                                    <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                    <Input
                                        value={unitSearch}
                                        onChange={(event) =>
                                            handleUnitSearchChange(
                                                event.target.value,
                                            )
                                        }
                                        placeholder="Cari kode unit atau catatan..."
                                        className="pr-9 pl-9"
                                        aria-label="Cari unit fisik"
                                    />
                                    {unitSearch !== '' && (
                                        <button
                                            type="button"
                                            onClick={handleClearUnitSearch}
                                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                            aria-label="Hapus pencarian unit"
                                        >
                                            <X className="size-4" />
                                        </button>
                                    )}
                                </div>

                                <Select
                                    items={statusFilterItems}
                                    value={unitStatus}
                                    onValueChange={handleUnitStatusChange}
                                >
                                    <SelectTrigger
                                        className="w-full sm:w-40"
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
                                    value={unitCondition}
                                    onValueChange={handleUnitConditionChange}
                                >
                                    <SelectTrigger
                                        className="w-full sm:w-52"
                                        aria-label="Filter kondisi unit"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent alignItemWithTrigger={false}>
                                        <SelectGroup>
                                            {conditionFilterItems.map(
                                                (item) => (
                                                    <SelectItem
                                                        key={item.value}
                                                        value={item.value}
                                                    >
                                                        {item.label}
                                                    </SelectItem>
                                                ),
                                            )}
                                        </SelectGroup>
                                    </SelectContent>
                                </Select>

                                <Select
                                    items={rotationFilterItems}
                                    value={unitActive}
                                    onValueChange={handleUnitActiveChange}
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

                                {hasActiveUnitFilters && (
                                    <Button
                                        variant="ghost"
                                        size="sm"
                                        onClick={handleResetUnitFilters}
                                    >
                                        <RotateCcw data-icon="inline-start" />
                                        Reset
                                    </Button>
                                )}
                            </div>

                            <Button onClick={handleOpenCreateUnit}>
                                <Plus data-icon="inline-start" />
                                Tambah Unit
                            </Button>
                        </div>

                        <div className="overflow-hidden rounded-lg border">
                            {units.length === 0 ? (
                                <Empty className="border-0 py-14">
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <Boxes />
                                        </EmptyMedia>
                                        <EmptyTitle>
                                            {hasActiveUnitFilters
                                                ? 'Tidak ada unit yang cocok'
                                                : 'Belum ada unit fisik'}
                                        </EmptyTitle>
                                        <EmptyDescription>
                                            {hasActiveUnitFilters
                                                ? 'Ubah kata kunci atau reset filter untuk melihat unit fisik lainnya.'
                                                : 'Daftarkan unit fisik pertama dengan kode unik agar stok alat tersedia untuk disewa.'}
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    <EmptyContent>
                                        {hasActiveUnitFilters ? (
                                            <Button
                                                variant="outline"
                                                onClick={handleResetUnitFilters}
                                            >
                                                <RotateCcw data-icon="inline-start" />
                                                Reset Filter
                                            </Button>
                                        ) : (
                                            <Button
                                                onClick={handleOpenCreateUnit}
                                            >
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
                                                <span className="sr-only">
                                                    Aksi
                                                </span>
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {units.map((unit) => (
                                            <TableRow key={unit.id}>
                                                <TableCell className="px-4 py-3.5">
                                                    <Badge
                                                        variant="secondary"
                                                        className="font-mono font-medium"
                                                    >
                                                        {unit.unit_code}
                                                    </Badge>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    <UnitStatusBadge
                                                        status={unit.status}
                                                        label={
                                                            unit.status_label
                                                        }
                                                    />
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    <UnitConditionBadge
                                                        condition={
                                                            unit.unit_condition
                                                        }
                                                        label={
                                                            unit.unit_condition_label
                                                        }
                                                    />
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5">
                                                    <UnitRotationBadge
                                                        isActive={
                                                            unit.is_active
                                                        }
                                                    />
                                                </TableCell>

                                                {canManagePurchasePrice && (
                                                    <TableCell className="px-4 py-3.5 tabular-nums">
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
                                                                Buka menu aksi
                                                                untuk{' '}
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
                                                                                        handleOpenMovementDialog(
                                                                                            unit,
                                                                                            'maintenance_out',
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
                                                                                        handleOpenMovementDialog(
                                                                                            unit,
                                                                                            'maintenance_in',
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
                                                                                    handleOpenMovementDialog(
                                                                                        unit,
                                                                                        'deactivated',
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
                                                                                handleOpenMovementDialog(
                                                                                    unit,
                                                                                    'reactivated',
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
                                                                        handleOpenEditUnit(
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
                                                                        setDeleteUnitTarget(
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
                    </TabsContent>

                    <TabsContent value="photos">
                        <EquipmentPhotoGallery
                            equipmentId={equipment.id}
                            equipmentName={equipment.name}
                            photos={photos}
                        />
                    </TabsContent>

                    <TabsContent value="details">
                        <Card>
                            <CardHeader>
                                <CardTitle>Informasi & Spesifikasi</CardTitle>
                                <CardDescription>
                                    Ringkasan informasi yang ditampilkan pada
                                    halaman katalog dan detail alat untuk
                                    penyewa.
                                </CardDescription>
                                <CardAction>
                                    <Button
                                        variant="outline"
                                        size="sm"
                                        onClick={() =>
                                            setEquipmentSheetOpen(true)
                                        }
                                    >
                                        <Pencil data-icon="inline-start" />
                                        Edit
                                    </Button>
                                </CardAction>
                            </CardHeader>
                            <CardContent className="flex flex-col gap-6">
                                <dl className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-xs font-medium text-muted-foreground">
                                            Slug URL
                                        </dt>
                                        <dd className="font-mono text-sm">
                                            {equipment.slug}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-xs font-medium text-muted-foreground">
                                            Kategori
                                        </dt>
                                        <dd className="text-sm font-medium">
                                            {equipment.category?.name ?? '—'}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-xs font-medium text-muted-foreground">
                                            Harga Sewa / Hari
                                        </dt>
                                        <dd className="text-sm font-medium tabular-nums">
                                            {formatRupiah(
                                                equipment.price_per_day,
                                            )}
                                        </dd>
                                    </div>
                                    <div className="flex flex-col gap-1">
                                        <dt className="text-xs font-medium text-muted-foreground">
                                            Kapasitas
                                        </dt>
                                        <dd className="text-sm">
                                            {equipment.capacity ?? '—'}
                                        </dd>
                                    </div>
                                </dl>

                                <Separator />

                                <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
                                    <div className="flex flex-col gap-2">
                                        <h3 className="text-sm font-semibold">
                                            Deskripsi
                                        </h3>
                                        <p className="text-sm whitespace-pre-line text-muted-foreground">
                                            {equipment.description ??
                                                'Belum ada deskripsi untuk alat ini.'}
                                        </p>
                                    </div>

                                    <div className="flex flex-col gap-2">
                                        <h3 className="text-sm font-semibold">
                                            Spesifikasi Teknis
                                        </h3>
                                        <p className="text-sm whitespace-pre-line text-muted-foreground">
                                            {equipment.specifications ??
                                                'Belum ada spesifikasi teknis yang dicatat.'}
                                        </p>
                                    </div>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>

                    <TabsContent
                        value="history"
                        className="flex flex-col gap-4"
                    >
                        <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                            <Select
                                items={eventUnitFilterItems}
                                value={eventUnitId}
                                onValueChange={handleEventUnitChange}
                            >
                                <SelectTrigger
                                    className="w-full sm:w-48"
                                    aria-label="Filter kode unit riwayat"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        {eventUnitFilterItems.map((item) => (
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
                                items={eventDirectionFilterItems}
                                value={eventDirection}
                                onValueChange={handleEventDirectionChange}
                            >
                                <SelectTrigger
                                    className="w-full sm:w-40"
                                    aria-label="Filter arah riwayat"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        {eventDirectionFilterItems.map(
                                            (item) => (
                                                <SelectItem
                                                    key={item.value}
                                                    value={item.value}
                                                >
                                                    {item.label}
                                                </SelectItem>
                                            ),
                                        )}
                                    </SelectGroup>
                                </SelectContent>
                            </Select>

                            <Select
                                items={eventTypeFilterItems}
                                value={eventType}
                                onValueChange={handleEventTypeChange}
                            >
                                <SelectTrigger
                                    className="w-full sm:w-52"
                                    aria-label="Filter jenis aktivitas riwayat"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        {eventTypeFilterItems.map((item) => (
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

                            {hasActiveEventFilters && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetEventFilters}
                                >
                                    <RotateCcw data-icon="inline-start" />
                                    Reset
                                </Button>
                            )}
                        </div>

                        <div className="overflow-hidden rounded-lg border">
                            {unitEvents.data.length === 0 ? (
                                <Empty className="border-0 py-14">
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <History />
                                        </EmptyMedia>
                                        <EmptyTitle>
                                            {hasActiveEventFilters
                                                ? 'Tidak ada riwayat yang cocok'
                                                : 'Belum ada riwayat aktivitas'}
                                        </EmptyTitle>
                                        <EmptyDescription>
                                            {hasActiveEventFilters
                                                ? 'Ubah pilihan filter untuk melihat riwayat keluar-masuk lainnya.'
                                                : 'Setiap penambahan unit, pengiriman servis, perubahan kondisi, atau penghapusan unit akan tercatat otomatis di sini.'}
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    {hasActiveEventFilters && (
                                        <EmptyContent>
                                            <Button
                                                variant="outline"
                                                onClick={
                                                    handleResetEventFilters
                                                }
                                            >
                                                <RotateCcw data-icon="inline-start" />
                                                Reset Filter
                                            </Button>
                                        </EmptyContent>
                                    )}
                                </Empty>
                            ) : (
                                <Table>
                                    <TableHeader className="bg-muted">
                                        <TableRow className="hover:bg-muted">
                                            <TableHead className="px-4 py-3">
                                                Waktu
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Kode Unit
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Aktivitas
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Kondisi
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Catatan
                                            </TableHead>
                                            <TableHead className="px-4 py-3">
                                                Petugas
                                            </TableHead>
                                        </TableRow>
                                    </TableHeader>
                                    <TableBody>
                                        {unitEvents.data.map((event) => (
                                            <TableRow key={event.id}>
                                                <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                                                    {formatDateTime(
                                                        event.created_at,
                                                    )}
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                                    <div className="flex items-center gap-1.5">
                                                        <Badge
                                                            variant="secondary"
                                                            className="font-mono font-medium"
                                                        >
                                                            {event.unit_code}
                                                        </Badge>
                                                        {event.unit_archived && (
                                                            <span className="text-xs text-muted-foreground">
                                                                (Diarsipkan)
                                                            </span>
                                                        )}
                                                    </div>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                                    <UnitEventBadge
                                                        direction={
                                                            event.direction
                                                        }
                                                        label={event.type_label}
                                                    />
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 whitespace-nowrap">
                                                    {event.unit_condition &&
                                                    event.unit_condition_label ? (
                                                        <UnitConditionBadge
                                                            condition={
                                                                event.unit_condition
                                                            }
                                                            label={
                                                                event.unit_condition_label
                                                            }
                                                        />
                                                    ) : (
                                                        <span className="text-muted-foreground">
                                                            —
                                                        </span>
                                                    )}
                                                </TableCell>

                                                <TableCell className="max-w-sm px-4 py-3.5 text-sm text-muted-foreground">
                                                    <p className="line-clamp-2 whitespace-normal">
                                                        {event.notes ?? '—'}
                                                    </p>
                                                </TableCell>

                                                <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap">
                                                    {event.staff_name}
                                                </TableCell>
                                            </TableRow>
                                        ))}
                                    </TableBody>
                                </Table>
                            )}
                        </div>

                        {unitEvents.total > 0 && (
                            <DataTablePagination
                                pagination={unitEvents}
                                itemLabel="aktivitas"
                                onPageChange={handleEventPageChange}
                            />
                        )}
                    </TabsContent>
                </Tabs>
            </div>

            <EquipmentFormSheet
                open={equipmentSheetOpen}
                onOpenChange={setEquipmentSheetOpen}
                equipment={equipment}
                categories={categories}
            />

            <EquipmentUnitFormSheet
                open={unitSheetOpen}
                onOpenChange={setUnitSheetOpen}
                equipmentId={equipment.id}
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
                equipmentId={equipment.id}
                unit={movementTarget?.unit ?? null}
                actionType={movementTarget?.actionType ?? null}
                conditionOptions={conditionOptions}
            />

            <AlertDialog
                open={deleteUnitTarget !== null}
                onOpenChange={(open) => {
                    if (!open && !deletingUnit) {
                        setDeleteUnitTarget(null);
                    }
                }}
            >
                <AlertDialogContent>
                    <AlertDialogHeader>
                        <AlertDialogTitle>Hapus unit fisik?</AlertDialogTitle>
                        <AlertDialogDescription>
                            Unit{' '}
                            <span className="font-mono font-medium text-foreground">
                                {deleteUnitTarget?.unit_code}
                            </span>{' '}
                            akan diarsipkan (soft delete) dan dikeluarkan dari
                            perhitungan stok inventaris.
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel disabled={deletingUnit}>
                            Batal
                        </AlertDialogCancel>
                        <AlertDialogAction
                            variant="destructive"
                            disabled={deletingUnit}
                            onClick={handleConfirmDeleteUnit}
                        >
                            {deletingUnit && (
                                <Spinner data-icon="inline-start" />
                            )}
                            Ya, Hapus
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </>
    );
}

EquipmentShow.layout = {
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
