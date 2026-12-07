import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeft,
    ArrowLeftRight,
    ArrowUpRight,
    CheckCircle2,
    RotateCcw,
    Search,
    Wrench,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import InventoryLogController from '@/actions/App/Http/Controllers/InventoryLogController';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import {
    UnitConditionBadge,
    UnitEventBadge,
} from '@/components/equipment/equipment-status-badges';
import type {
    InventoryLogItem,
    SelectOption,
    UnitEventTypeOption,
} from '@/components/equipment/types';
import { StatCard, StatCardGrid } from '@/components/stat-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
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
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { formatDateTime } from '@/lib/format';
import { index as inventoryLogsIndex } from '@/routes/inventory-logs';

type Filters = {
    search: string;
    equipment_id: string;
    direction: string;
    type: string;
    period: string;
};

type LogStats = {
    total_events: number;
    month_events: number;
    month_in: number;
    month_out: number;
    maintenance_units: number;
};

type Props = {
    logs: PaginatedData<InventoryLogItem>;
    filters: Filters;
    stats: LogStats;
    equipmentOptions: SelectOption[];
    directionOptions: SelectOption[];
    typeOptions: UnitEventTypeOption[];
    canViewEquipment: boolean;
};

const periodFilterItems = [
    { label: 'Semua Waktu', value: 'all' },
    { label: 'Hari Ini', value: 'today' },
    { label: '7 Hari Terakhir', value: '7d' },
    { label: '30 Hari Terakhir', value: '30d' },
    { label: 'Bulan Ini', value: 'this_month' },
];

export default function InventoryLogsIndex({
    logs,
    filters,
    stats,
    equipmentOptions,
    directionOptions,
    typeOptions,
    canViewEquipment,
}: Props) {
    const normalizedEquipment = filters.equipment_id || 'all';
    const normalizedDirection = filters.direction || 'all';
    const normalizedType = filters.type || 'all';
    const normalizedPeriod = filters.period || 'all';

    const [search, setSearch] = useState(filters.search);
    const [previousSearch, setPreviousSearch] = useState(filters.search);
    const [lastRequestedSearch, setLastRequestedSearch] = useState<
        string | null
    >(null);
    const [equipmentFilter, setEquipmentFilter] = useState(normalizedEquipment);
    const [previousEquipment, setPreviousEquipment] =
        useState(normalizedEquipment);
    const [direction, setDirection] = useState(normalizedDirection);
    const [previousDirection, setPreviousDirection] =
        useState(normalizedDirection);
    const [type, setType] = useState(normalizedType);
    const [previousType, setPreviousType] = useState(normalizedType);
    const [period, setPeriod] = useState(normalizedPeriod);
    const [previousPeriod, setPreviousPeriod] = useState(normalizedPeriod);

    if (previousSearch !== filters.search) {
        setPreviousSearch(filters.search);

        if (filters.search === lastRequestedSearch) {
            setLastRequestedSearch(null);
        } else {
            setLastRequestedSearch(null);
            setSearch(filters.search);
        }
    }

    if (previousEquipment !== normalizedEquipment) {
        setPreviousEquipment(normalizedEquipment);
        setEquipmentFilter(normalizedEquipment);
    }

    if (previousDirection !== normalizedDirection) {
        setPreviousDirection(normalizedDirection);
        setDirection(normalizedDirection);
    }

    if (previousType !== normalizedType) {
        setPreviousType(normalizedType);
        setType(normalizedType);
    }

    if (previousPeriod !== normalizedPeriod) {
        setPreviousPeriod(normalizedPeriod);
        setPeriod(normalizedPeriod);
    }

    const applyFilters = (next: {
        search: string;
        equipmentId: string;
        direction: string;
        type: string;
        period: string;
        perPage?: number;
    }) => {
        const trimmedSearch = next.search.trim();
        const query: Record<string, string | number> = {};
        const perPage = next.perPage ?? logs.per_page;

        if (trimmedSearch !== '') {
            query.search = trimmedSearch;
        }

        if (next.equipmentId !== 'all') {
            query.equipment_id = next.equipmentId;
        }

        if (next.direction !== 'all') {
            query.direction = next.direction;
        }

        if (next.type !== 'all') {
            query.type = next.type;
        }

        if (next.period !== 'all') {
            query.period = next.period;
        }

        if (perPage !== 10) {
            query.per_page = perPage;
        }

        if (trimmedSearch !== filters.search) {
            setLastRequestedSearch(trimmedSearch);
        }

        router.get(
            InventoryLogController.index.url({ query }),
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
            direction,
            type,
            period,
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
                direction,
                type,
                period,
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
            direction,
            type,
            period,
        });
    };

    const handleDirectionChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextDirection = value ?? 'all';
        setDirection(nextDirection);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction: nextDirection,
            type,
            period,
        });
    };

    const handleTypeChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextType = value ?? 'all';
        setType(nextType);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction,
            type: nextType,
            period,
        });
    };

    const handlePeriodChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextPeriod = value ?? 'all';
        setPeriod(nextPeriod);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction,
            type,
            period: nextPeriod,
        });
    };

    const handlePerPageChange = (nextPerPage: number) => {
        debouncedSearch.cancel();
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction,
            type,
            period,
            perPage: nextPerPage,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setEquipmentFilter('all');
        setDirection('all');
        setType('all');
        setPeriod('all');

        const query = logs.per_page !== 10 ? { per_page: logs.per_page } : {};

        router.get(
            InventoryLogController.index.url({ query }),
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

    const equipmentFilterItems = [
        { label: 'Semua Alat', value: 'all' },
        ...equipmentOptions,
    ];

    const directionFilterItems = [
        { label: 'Semua Kelompok', value: 'all' },
        ...directionOptions,
    ];

    const typeFilterItems = [
        { label: 'Semua Aktivitas', value: 'all' },
        ...typeOptions.map((option) => ({
            label: option.label,
            value: option.value,
        })),
    ];

    const hasActiveFilters =
        search.trim() !== '' ||
        equipmentFilter !== 'all' ||
        direction !== 'all' ||
        type !== 'all' ||
        period !== 'all';

    return (
        <>
            <Head title="Log Inventaris" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-col gap-1">
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Log Inventaris
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau seluruh catatan keluar-masuk, perawatan, dan
                        perubahan kondisi unit fisik di gudang.
                    </p>
                </div>

                <StatCardGrid>
                    <StatCard
                        label="Aktivitas Bulan Ini"
                        value={stats.month_events.toLocaleString('id-ID')}
                        badge={{
                            label: `${stats.total_events} total`,
                            icon: ArrowLeftRight,
                        }}
                        highlight={
                            stats.month_events > 0
                                ? `${stats.month_in} masuk · ${stats.month_out} keluar`
                                : 'Belum ada aktivitas bulan ini'
                        }
                        highlightIcon={ArrowLeftRight}
                        description="Seluruh catatan keluar-masuk, status & audit"
                    />

                    <StatCard
                        label="Barang Masuk"
                        value={stats.month_in.toLocaleString('id-ID')}
                        badge={{
                            label: 'Bulan ini',
                            icon: ArrowDownLeft,
                        }}
                        highlight="Unit baru, selesai servis & kembali"
                        highlightIcon={ArrowDownLeft}
                        description="Pergerakan unit masuk ke stok siap sewa"
                    />

                    <StatCard
                        label="Barang Keluar"
                        value={stats.month_out.toLocaleString('id-ID')}
                        badge={{
                            label: 'Bulan ini',
                            icon: ArrowUpRight,
                        }}
                        highlight="Servis, arsip & sewa"
                        highlightIcon={ArrowUpRight}
                        description="Pergerakan unit keluar dari stok tersedia"
                    />

                    <StatCard
                        label="Dalam Perawatan"
                        value={stats.maintenance_units.toLocaleString('id-ID')}
                        badge={{
                            label:
                                stats.maintenance_units > 0
                                    ? 'Aktif servis'
                                    : 'Semua siap',
                            icon:
                                stats.maintenance_units > 0
                                    ? Wrench
                                    : CheckCircle2,
                        }}
                        highlight={
                            stats.maintenance_units > 0
                                ? `${stats.maintenance_units} unit sedang diperbaiki`
                                : 'Tidak ada unit dalam perawatan'
                        }
                        highlightIcon={
                            stats.maintenance_units > 0 ? Wrench : CheckCircle2
                        }
                        description="Unit yang sementara keluar untuk servis"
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
                            placeholder="Cari kode unit, alat, catatan, petugas..."
                            className="pr-9 pl-9"
                            aria-label="Cari log inventaris"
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
                        items={directionFilterItems}
                        value={direction}
                        onValueChange={handleDirectionChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-44"
                            aria-label="Filter kelompok aktivitas"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {directionFilterItems.map((item) => (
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
                        items={typeFilterItems}
                        value={type}
                        onValueChange={handleTypeChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-52"
                            aria-label="Filter jenis aktivitas"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {typeFilterItems.map((item) => (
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
                        items={periodFilterItems}
                        value={period}
                        onValueChange={handlePeriodChange}
                    >
                        <SelectTrigger
                            className="w-full sm:w-44"
                            aria-label="Filter periode"
                        >
                            <SelectValue />
                        </SelectTrigger>
                        <SelectContent alignItemWithTrigger={false}>
                            <SelectGroup>
                                {periodFilterItems.map((item) => (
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
                    {logs.data.length === 0 ? (
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <ArrowLeftRight />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada log yang cocok'
                                        : 'Belum ada log keluar-masuk'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Coba ubah kata kunci atau reset filter untuk melihat catatan aktivitas lainnya.'
                                        : 'Log akan tercatat otomatis setiap kali unit fisik ditambah, diservis, dinonaktifkan, atau disewakan.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            {hasActiveFilters && (
                                <EmptyContent>
                                    <Button
                                        variant="outline"
                                        onClick={handleResetFilters}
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
                                        Alat & Unit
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
                                {logs.data.map((log) => (
                                    <TableRow key={log.id}>
                                        <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                                            {formatDateTime(log.created_at)}
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            <div className="flex flex-col gap-1">
                                                {canViewEquipment &&
                                                !log.equipment_archived ? (
                                                    <Link
                                                        href={EquipmentController.show(
                                                            log.equipment_slug,
                                                        )}
                                                        prefetch
                                                        className="font-medium hover:underline"
                                                    >
                                                        {log.equipment_name}
                                                    </Link>
                                                ) : (
                                                    <span className="font-medium">
                                                        {log.equipment_name}
                                                        {log.equipment_archived && (
                                                            <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                                                (Diarsipkan)
                                                            </span>
                                                        )}
                                                    </span>
                                                )}
                                                <div className="flex items-center gap-1.5">
                                                    <Badge
                                                        variant="secondary"
                                                        className="font-mono text-xs font-medium"
                                                    >
                                                        {log.unit_code}
                                                    </Badge>
                                                    {log.unit_archived && (
                                                        <span className="text-xs text-muted-foreground">
                                                            Diarsipkan
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            <UnitEventBadge
                                                direction={log.direction}
                                                directionLabel={
                                                    log.direction_label
                                                }
                                                label={log.type_label}
                                            />
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5">
                                            {log.unit_condition &&
                                            log.unit_condition_label ? (
                                                <UnitConditionBadge
                                                    condition={
                                                        log.unit_condition
                                                    }
                                                    label={
                                                        log.unit_condition_label
                                                    }
                                                />
                                            ) : (
                                                <span className="text-muted-foreground">
                                                    —
                                                </span>
                                            )}
                                        </TableCell>

                                        <TableCell className="max-w-xs px-4 py-3.5 text-sm text-muted-foreground">
                                            <p
                                                className="truncate"
                                                title={log.notes ?? undefined}
                                            >
                                                {log.notes ?? '—'}
                                            </p>
                                        </TableCell>

                                        <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap">
                                            {log.staff_name}
                                        </TableCell>
                                    </TableRow>
                                ))}
                            </TableBody>
                        </Table>
                    )}
                </div>

                {logs.total > 0 && (
                    <DataTablePagination
                        pagination={logs}
                        itemLabel="aktivitas"
                        onPageChange={handlePageChange}
                        onPerPageChange={handlePerPageChange}
                    />
                )}
            </div>
        </>
    );
}

InventoryLogsIndex.layout = {
    breadcrumbs: [
        {
            title: 'Inventaris',
        },
        {
            title: 'Log Inventaris',
            href: inventoryLogsIndex(),
        },
    ],
};
