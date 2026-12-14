import { Head, Link, router, usePage } from '@inertiajs/react';
import {
    Boxes,
    CheckCircle2,
    CircleOff,
    EllipsisVertical,
    FileText,
    History,
    Images,
    Pencil,
    Plus,
    Printer,
    QrCode,
    RotateCcw,
    Search,
    Tag,
    Trash2,
    Wallet,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import EquipmentUnitQrController from '@/actions/App/Http/Controllers/EquipmentUnitQrController';
import InventoryLogController from '@/actions/App/Http/Controllers/InventoryLogController';
import { EquipmentFormSheet } from '@/components/equipment/equipment-form-sheet';
import { EquipmentPhotoGallery } from '@/components/equipment/equipment-photo-gallery';
import {
    CatalogStatusBadge,
    UnitConditionBadge,
    UnitStatusIndicator,
} from '@/components/equipment/equipment-status-badges';
import { EquipmentUnitFormSheet } from '@/components/equipment/equipment-unit-form-sheet';
import type {
    CategoryOption,
    EquipmentBase,
    EquipmentPhotoItem,
    EquipmentUnitItem,
    ManualUnitMovementType,
    SelectOption,
    UnitCodeSuggestion,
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
    Card,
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
import { toast } from '@/components/ui/toast';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { resolveCategoryIcon } from '@/lib/category-icons';
import { formatRupiah } from '@/lib/format';
import {
    index as equipmentIndex,
    show as equipmentShow,
} from '@/routes/equipment';
import { index as staffFinancesIndex } from '@/routes/staff/finances';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

type UnitFilters = {
    unit_search: string;
    unit_status: string;
    unit_condition: string;
};

type EquipmentSummary = {
    total_units: number;
    available_units: number;
};

type Props = {
    equipment: EquipmentBase;
    units: EquipmentUnitItem[];
    photos: EquipmentPhotoItem[];
    categories: CategoryOption[];
    unitFilters: UnitFilters;
    summary: EquipmentSummary;
    unitCodeSuggestion: UnitCodeSuggestion;
    statusOptions: SelectOption[];
    conditionOptions: SelectOption[];
    canManagePurchasePrice: boolean;
};

type EquipmentShowTab = 'units' | 'photos' | 'details';

function parseEquipmentShowUrl(url: string): URL {
    return new URL(url, 'http://localhost');
}

function resolveTabFromUrl(url: string): EquipmentShowTab {
    const tab = parseEquipmentShowUrl(url).searchParams.get('tab');

    if (tab === 'photos' || tab === 'details') {
        return tab;
    }

    return 'units';
}

export default function EquipmentShow({
    equipment,
    units,
    photos,
    categories,
    unitFilters,
    summary,
    unitCodeSuggestion,
    statusOptions,
    conditionOptions,
    canManagePurchasePrice,
}: Props) {
    const { url: pageUrl } = usePage();
    const activeTab = resolveTabFromUrl(pageUrl);

    const normalizedUnitStatus = unitFilters.unit_status || 'all';
    const normalizedUnitCondition = unitFilters.unit_condition || 'all';

    const [unitSearch, setUnitSearch] = useState(unitFilters.unit_search);
    const [previousUnitSearch, setPreviousUnitSearch] = useState(
        unitFilters.unit_search,
    );
    const [lastRequestedUnitSearch, setLastRequestedUnitSearch] = useState<
        string | null
    >(null);
    const [unitStatus, setUnitStatus] = useState(normalizedUnitStatus);
    const [previousUnitStatus, setPreviousUnitStatus] =
        useState(normalizedUnitStatus);
    const [unitCondition, setUnitCondition] = useState(normalizedUnitCondition);
    const [previousUnitCondition, setPreviousUnitCondition] = useState(
        normalizedUnitCondition,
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
    const [qrTarget, setQrTarget] = useState<UnitQrDialogTarget | null>(null);
    const [deleteUnitTarget, setDeleteUnitTarget] =
        useState<EquipmentUnitItem | null>(null);
    const [lastDeleteUnitTarget, setLastDeleteUnitTarget] =
        useState<EquipmentUnitItem | null>(null);
    const [deletingUnit, setDeletingUnit] = useState(false);

    if (previousUnitSearch !== unitFilters.unit_search) {
        setPreviousUnitSearch(unitFilters.unit_search);

        if (unitFilters.unit_search === lastRequestedUnitSearch) {
            setLastRequestedUnitSearch(null);
        } else {
            setLastRequestedUnitSearch(null);
            setUnitSearch(unitFilters.unit_search);
        }
    }

    if (previousUnitStatus !== normalizedUnitStatus) {
        setPreviousUnitStatus(normalizedUnitStatus);
        setUnitStatus(normalizedUnitStatus);
    }

    if (previousUnitCondition !== normalizedUnitCondition) {
        setPreviousUnitCondition(normalizedUnitCondition);
        setUnitCondition(normalizedUnitCondition);
    }

    if (
        deleteUnitTarget !== null &&
        deleteUnitTarget !== lastDeleteUnitTarget
    ) {
        setLastDeleteUnitTarget(deleteUnitTarget);
    }

    const displayDeleteUnitTarget = deleteUnitTarget ?? lastDeleteUnitTarget;
    const hasAppliedUnitFilters =
        unitFilters.unit_search !== '' ||
        unitFilters.unit_status !== '' ||
        unitFilters.unit_condition !== '';

    const handleTabChange = (nextTab: string) => {
        const resolvedTab: EquipmentShowTab =
            nextTab === 'photos' || nextTab === 'details' ? nextTab : 'units';
        const parsedUrl = parseEquipmentShowUrl(pageUrl);

        if (resolvedTab === 'units') {
            parsedUrl.searchParams.delete('tab');
        } else {
            parsedUrl.searchParams.set('tab', resolvedTab);
        }

        const nextUrl = `${parsedUrl.pathname}${parsedUrl.search}${parsedUrl.hash}`;

        if (nextUrl === pageUrl) {
            return;
        }

        router.replace({
            url: nextUrl,
            preserveState: true,
            preserveScroll: true,
        });
    };

    const applyUnitFilters = (next: {
        unitSearch: string;
        unitStatus: string;
        unitCondition: string;
    }) => {
        const trimmedUnitSearch = next.unitSearch.trim();
        const query: Record<string, string> = {};

        if (trimmedUnitSearch !== '') {
            query.unit_search = trimmedUnitSearch;
        }

        if (next.unitStatus !== 'all') {
            query.unit_status = next.unitStatus;
        }

        if (next.unitCondition !== 'all') {
            query.unit_condition = next.unitCondition;
        }

        if (trimmedUnitSearch !== unitFilters.unit_search) {
            setLastRequestedUnitSearch(trimmedUnitSearch);
        }

        router.get(
            EquipmentController.show.url(equipment.slug, { query }),
            {},
            {
                only: ['units', 'unitFilters'],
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

        applyUnitFilters({
            unitSearch: nextSearch,
            unitStatus,
            unitCondition,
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
            applyUnitFilters({
                unitSearch: '',
                unitStatus,
                unitCondition,
            });
        }
    };

    const handleUnitStatusChange = (value: string | null) => {
        debouncedUnitSearch.cancel();
        const nextStatus = value ?? 'all';
        setUnitStatus(nextStatus);
        applyUnitFilters({
            unitSearch,
            unitStatus: nextStatus,
            unitCondition,
        });
    };

    const handleUnitConditionChange = (value: string | null) => {
        debouncedUnitSearch.cancel();
        const nextCondition = value ?? 'all';
        setUnitCondition(nextCondition);
        applyUnitFilters({
            unitSearch,
            unitStatus,
            unitCondition: nextCondition,
        });
    };

    const handleResetUnitFilters = () => {
        debouncedUnitSearch.cancel();
        setUnitSearch('');
        setUnitStatus('all');
        setUnitCondition('all');

        if (hasAppliedUnitFilters) {
            applyUnitFilters({
                unitSearch: '',
                unitStatus: 'all',
                unitCondition: 'all',
            });
        }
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
        if (!deleteUnitTarget || deletingUnit) {
            return;
        }

        setDeletingUnit(true);
        router.delete(
            EquipmentUnitController.destroy.url({
                equipment: equipment.id,
                unit: deleteUnitTarget.id,
            }),
            {
                only: ['units', 'summary'],
                preserveScroll: true,
                onSuccess: () => {
                    setDeleteUnitTarget(null);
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

                    setDeleteUnitTarget(null);
                },
                onFinish: () => {
                    setDeletingUnit(false);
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
        ...conditionOptions,
    ];

    const hasActiveUnitFilters =
        unitSearch.trim() !== '' ||
        unitStatus !== 'all' ||
        unitCondition !== 'all';

    const CategoryIcon = resolveCategoryIcon(equipment.category?.icon);

    return (
        <>
            <Head title={equipment.name} />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                    <div className="flex items-start gap-4">
                        <div className="flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border bg-muted/50">
                            <img
                                src={
                                    equipment.primary_photo_url ??
                                    equipmentPlaceholder
                                }
                                alt={equipment.name}
                                className="size-full object-cover"
                                decoding="async"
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
                                    {formatRupiah(equipment.price_per_day)} /
                                    hari
                                </span>
                                {equipment.capacity && (
                                    <>
                                        <span aria-hidden="true">·</span>
                                        <span>
                                            Kapasitas: {equipment.capacity}
                                        </span>
                                    </>
                                )}
                                <span aria-hidden="true">·</span>
                                <span className="tabular-nums">
                                    {summary.total_units > 0
                                        ? `${summary.available_units.toLocaleString('id-ID')} tersedia dari ${summary.total_units.toLocaleString('id-ID')} unit`
                                        : 'Belum ada unit'}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="flex items-center gap-2 self-start">
                        <Button
                            variant="outline"
                            nativeButton={false}
                            render={
                                <Link
                                    href={InventoryLogController.index({
                                        query: {
                                            equipment_id: equipment.id,
                                        },
                                    })}
                                    prefetch
                                />
                            }
                        >
                            <History data-icon="inline-start" />
                            Riwayat
                        </Button>
                        <Button onClick={() => setEquipmentSheetOpen(true)}>
                            <Pencil data-icon="inline-start" />
                            Edit Alat
                        </Button>
                    </div>
                </div>

                <Tabs
                    value={activeTab}
                    onValueChange={handleTabChange}
                    className="gap-4"
                >
                    <TabsList className="**:data-[slot=badge]:h-5 **:data-[slot=badge]:min-w-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:bg-muted-foreground/30 **:data-[slot=badge]:px-1 **:data-[slot=badge]:tabular-nums">
                        <TabsTrigger value="units">
                            <Boxes data-icon="inline-start" />
                            Unit Fisik
                            <Badge variant="secondary">
                                {summary.total_units}
                            </Badge>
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
                                            className="absolute top-1/2 right-2.5 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50"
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
                                        className="w-full sm:w-40"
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

                            <div className="flex flex-wrap items-center gap-2">
                                {summary.total_units > 0 && (
                                    <Button
                                        variant="outline"
                                        nativeButton={false}
                                        render={
                                            <Link
                                                href={EquipmentUnitQrController.print(
                                                    {
                                                        query: {
                                                            equipment_id:
                                                                equipment.id,
                                                        },
                                                    },
                                                )}
                                            />
                                        }
                                    >
                                        <Printer data-icon="inline-start" />
                                        Cetak Label QR
                                    </Button>
                                )}
                                <Button
                                    variant="outline"
                                    onClick={handleOpenCreateUnit}
                                >
                                    <Plus data-icon="inline-start" />
                                    Tambah Unit
                                </Button>
                            </div>
                        </div>

                        <div className="overflow-hidden rounded-lg border">
                            {units.length === 0 ? (
                                <Empty className="border-0 py-14">
                                    <EmptyHeader>
                                        <EmptyMedia variant="icon">
                                            <Boxes />
                                        </EmptyMedia>
                                        <EmptyTitle>
                                            {hasAppliedUnitFilters
                                                ? 'Tidak ada unit yang cocok'
                                                : 'Belum ada unit fisik'}
                                        </EmptyTitle>
                                        <EmptyDescription>
                                            {hasAppliedUnitFilters
                                                ? 'Ubah kata kunci atau reset filter untuk melihat unit fisik lainnya.'
                                                : 'Daftarkan unit fisik pertama dengan kode unik agar stok alat tersedia untuk disewa.'}
                                        </EmptyDescription>
                                    </EmptyHeader>
                                    <EmptyContent>
                                        {hasAppliedUnitFilters ? (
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
                                                    <UnitStatusIndicator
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
                                                                        setQrTarget(
                                                                            {
                                                                                id: unit.id,
                                                                                unit_code:
                                                                                    unit.unit_code,
                                                                                equipment_name:
                                                                                    equipment.name,
                                                                                category_name:
                                                                                    equipment
                                                                                        .category
                                                                                        ?.name ??
                                                                                    null,
                                                                            },
                                                                        )
                                                                    }
                                                                >
                                                                    <QrCode />
                                                                    Lihat
                                                                    QR-Code
                                                                </DropdownMenuItem>
                                                                <DropdownMenuItem
                                                                    render={
                                                                        <Link
                                                                            href={InventoryLogController.index(
                                                                                {
                                                                                    query: {
                                                                                        equipment_id:
                                                                                            equipment.id,
                                                                                        search: unit.unit_code,
                                                                                    },
                                                                                },
                                                                            )}
                                                                            prefetch
                                                                        />
                                                                    }
                                                                >
                                                                    <History />
                                                                    Lihat
                                                                    Riwayat
                                                                </DropdownMenuItem>
                                                                {canManagePurchasePrice && (
                                                                    <DropdownMenuItem
                                                                        render={
                                                                            <Link
                                                                                href={staffFinancesIndex.url(
                                                                                    {
                                                                                        query: {
                                                                                            unit: String(
                                                                                                unit.id,
                                                                                            ),
                                                                                            period: 'all',
                                                                                        },
                                                                                    },
                                                                                )}
                                                                                prefetch
                                                                            />
                                                                        }
                                                                    >
                                                                        <Wallet />
                                                                        Biaya
                                                                        Perawatan
                                                                    </DropdownMenuItem>
                                                                )}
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
                                                                            'rented' ||
                                                                        unit.status ===
                                                                            'maintenance'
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
                            key={equipment.id}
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
                            </CardHeader>
                            <CardContent className="flex flex-col gap-6">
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

                                <Separator />

                                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
                                    <span>Slug katalog:</span>
                                    <code className="font-mono text-foreground">
                                        {equipment.slug}
                                    </code>
                                </div>
                            </CardContent>
                        </Card>
                    </TabsContent>
                </Tabs>
            </div>

            <EquipmentFormSheet
                open={equipmentSheetOpen}
                onOpenChange={setEquipmentSheetOpen}
                equipment={equipment}
                categories={categories}
                reloadOnly={['equipment']}
            />

            <EquipmentUnitFormSheet
                open={unitSheetOpen}
                onOpenChange={setUnitSheetOpen}
                equipmentId={equipment.id}
                unitCodeSuggestion={unitCodeSuggestion}
                unit={editingUnit}
                statusOptions={statusOptions}
                conditionOptions={conditionOptions}
                canManagePurchasePrice={canManagePurchasePrice}
                reloadOnly={['units', 'summary', 'unitCodeSuggestion']}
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
                reloadOnly={['units', 'summary']}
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
                                {displayDeleteUnitTarget?.unit_code}
                            </span>{' '}
                            akan diarsipkan dan dikeluarkan dari daftar aktif.
                            Riwayat mutasinya tetap tersimpan untuk kebutuhan
                            audit.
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

EquipmentShow.layout = (props: Props) => ({
    breadcrumbs: [
        {
            title: 'Inventaris',
        },
        {
            title: 'Daftar Alat',
            href: equipmentIndex(),
        },
        {
            title: props.equipment.name,
            href: equipmentShow(props.equipment.slug),
        },
    ],
});
