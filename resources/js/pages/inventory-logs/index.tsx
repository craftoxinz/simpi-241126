import { Head, Link, router } from '@inertiajs/react';
import { ArrowLeftRight, RotateCcw, Search, X } from 'lucide-react';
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
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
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
    total: number;
    in: number;
    out: number;
    status: number;
    audit: number;
};

type Props = {
    logs: PaginatedData<InventoryLogItem>;
    filters: Filters;
    stats: LogStats;
    equipmentOptions: SelectOption[];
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
        includeStats?: boolean;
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
                only: next.includeStats
                    ? ['logs', 'filters', 'stats']
                    : ['logs', 'filters'],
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

        if (nextEquipment === equipmentFilter) {
            return;
        }

        setEquipmentFilter(nextEquipment);
        applyFilters({
            search,
            equipmentId: nextEquipment,
            direction,
            type,
            period,
            includeStats: true,
        });
    };

    const handleDirectionChange = (value: string) => {
        debouncedSearch.cancel();
        const nextDirection = value || 'all';

        if (nextDirection === direction) {
            return;
        }

        const isCurrentTypeCompatible =
            nextDirection === 'all' ||
            type === 'all' ||
            typeOptions.some(
                (option) =>
                    option.value === type && option.direction === nextDirection,
            );
        const nextType = isCurrentTypeCompatible ? type : 'all';

        setDirection(nextDirection);

        if (nextType !== type) {
            setType(nextType);
        }

        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction: nextDirection,
            type: nextType,
            period,
        });
    };

    const handleTypeChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextType = value ?? 'all';

        if (nextType === type) {
            return;
        }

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

        if (nextPeriod === period) {
            return;
        }

        setPeriod(nextPeriod);
        applyFilters({
            search,
            equipmentId: equipmentFilter,
            direction,
            type,
            period: nextPeriod,
            includeStats: true,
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

    const hasAppliedFilters =
        filters.search !== '' ||
        filters.equipment_id !== '' ||
        filters.direction !== '' ||
        filters.type !== '' ||
        filters.period !== '';

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setEquipmentFilter('all');
        setDirection('all');
        setType('all');
        setPeriod('all');

        if (hasAppliedFilters) {
            applyFilters({
                search: '',
                equipmentId: 'all',
                direction: 'all',
                type: 'all',
                period: 'all',
                includeStats:
                    filters.equipment_id !== '' || filters.period !== '',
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
                only: ['logs', 'filters'],
                preserveState: true,
                preserveScroll: true,
            },
        );
    };

    const directionTabs = [
        { value: 'all', label: 'Semua', count: stats.total },
        { value: 'in', label: 'Masuk', count: stats.in },
        { value: 'out', label: 'Keluar', count: stats.out },
        { value: 'status', label: 'Status', count: stats.status },
        { value: 'audit', label: 'Audit', count: stats.audit },
    ];

    const equipmentFilterItems = [
        { label: 'Semua Alat', value: 'all' },
        ...equipmentOptions,
    ];

    const scopedTypeOptions =
        direction === 'all'
            ? typeOptions
            : typeOptions.filter((option) => option.direction === direction);

    const typeFilterItems = [
        { label: 'Semua Aktivitas', value: 'all' },
        ...scopedTypeOptions.map((option) => ({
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

                <div className="flex flex-col gap-4">
                    <Tabs
                        value={direction}
                        onValueChange={handleDirectionChange}
                    >
                        <TabsList className="max-w-full **:data-[slot=badge]:h-5 **:data-[slot=badge]:min-w-5 **:data-[slot=badge]:rounded-full **:data-[slot=badge]:bg-muted-foreground/30 **:data-[slot=badge]:px-1.5 **:data-[slot=badge]:tabular-nums max-sm:h-auto max-sm:flex-wrap">
                            {directionTabs.map((tab) => (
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

                                            <TableCell className="max-w-md px-4 py-3.5 text-sm text-muted-foreground">
                                                <p
                                                    className="truncate"
                                                    title={
                                                        log.notes ?? undefined
                                                    }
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
