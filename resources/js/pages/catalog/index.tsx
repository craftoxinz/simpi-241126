import { Head, router } from '@inertiajs/react';
import {
    ArrowUpDownIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    RotateCcwIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import {
    CatalogBreadcrumb,
    type CatalogBreadcrumbItem,
} from '@/components/catalog/catalog-breadcrumb';
import { CatalogEquipmentCard } from '@/components/catalog/catalog-equipment-card';
import { DateRangePicker } from '@/components/catalog/date-range-picker';
import type {
    CatalogCategoryOption,
    CatalogEquipmentCardItem,
    CatalogFilters,
} from '@/components/catalog/types';
import { useRentalBag } from '@/components/catalog/use-rental-bag';
import type { PaginatedData } from '@/components/data-table-pagination';
import { Alert, AlertDescription } from '@/components/ui/alert';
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
import { Switch } from '@/components/ui/switch';
import { isPlainLeftClick } from '@/lib/scroll';
import { cn } from '@/lib/utils';
import { home } from '@/routes';

interface CatalogIndexProps {
    equipment: PaginatedData<CatalogEquipmentCardItem>;
    categories: CatalogCategoryOption[];
    filters: CatalogFilters;
    rentalDurationDays: number | null;
    dateError: string | null;
    today: string;
}

const sortItems = [
    { value: 'latest', label: 'Terbaru' },
    { value: 'name', label: 'Nama A–Z' },
    { value: 'name_desc', label: 'Nama Z–A' },
    { value: 'price_asc', label: 'Harga Terendah' },
    { value: 'price_desc', label: 'Harga Tertinggi' },
] as const;

export default function CatalogIndex({
    equipment,
    categories,
    filters,
    rentalDurationDays,
    dateError,
    today,
}: CatalogIndexProps) {
    const {
        startDate: bagStartDate,
        endDate: bagEndDate,
        setDates: setBagDates,
        syncMetadata,
    } = useRentalBag();

    const [search, setSearch] = useState(filters.search);
    const [startDate, setStartDate] = useState(filters.start_date);
    const [endDate, setEndDate] = useState(filters.end_date);
    const isInitialRender = useRef(true);

    useEffect(() => {
        setSearch(filters.search);
    }, [filters.search]);

    useEffect(() => {
        setStartDate(filters.start_date);
        setEndDate(filters.end_date);
    }, [filters.start_date, filters.end_date]);

    useEffect(() => {
        const hasSyncedDateRange =
            rentalDurationDays !== null &&
            Boolean(bagStartDate && bagEndDate) &&
            filters.start_date === bagStartDate &&
            filters.end_date === bagEndDate;
        const hasNoDateRange =
            !bagStartDate &&
            !bagEndDate &&
            !filters.start_date &&
            !filters.end_date;

        if (!hasSyncedDateRange && !hasNoDateRange) {
            return;
        }

        const updates: Record<
            number,
            { pricePerDay: number; maxAvailable: number }
        > = {};

        for (const item of equipment.data) {
            updates[item.id] = {
                pricePerDay: item.price_per_day,
                maxAvailable: item.available_units,
            };
        }

        syncMetadata(updates);
    }, [
        bagEndDate,
        bagStartDate,
        equipment.data,
        filters.end_date,
        filters.start_date,
        rentalDurationDays,
        syncMetadata,
    ]);

    function buildQuery(overrides: Partial<CatalogFilters>) {
        const merged: CatalogFilters = {
            search,
            category: filters.category,
            availability: filters.availability,
            sort: filters.sort,
            start_date: startDate,
            end_date: endDate,
            ...overrides,
        };

        const query: Record<string, string> = {};

        if (merged.search.trim() !== '') {
            query.search = merged.search.trim();
        }

        if (merged.category && merged.category !== 'all') {
            query.category = merged.category;
        }

        if (merged.availability === 'available') {
            query.availability = 'available';
        }

        if (merged.sort) {
            query.sort = merged.sort;
        }

        if (merged.start_date && merged.end_date) {
            query.start_date = merged.start_date;
            query.end_date = merged.end_date;
        }

        return query;
    }

    function applyFilters(overrides: Partial<CatalogFilters>) {
        router.get(catalogIndex.url(), buildQuery(overrides), {
            only: ['equipment', 'filters', 'rentalDurationDays', 'dateError'],
            preserveState: true,
            preserveScroll: true,
            replace: true,
        });
    }

    useEffect(() => {
        if (isInitialRender.current) {
            isInitialRender.current = false;

            return;
        }

        if (search.trim() === filters.search.trim()) {
            return;
        }

        const timeout = window.setTimeout(() => {
            applyFilters({ search });
        }, 320);

        return () => window.clearTimeout(timeout);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    function handleDateRangeChange(nextStart: string, nextEnd: string) {
        setStartDate(nextStart);
        setEndDate(nextEnd);
        setBagDates(nextStart, nextEnd);
        applyFilters({ start_date: nextStart, end_date: nextEnd });
    }

    function handleClearDates() {
        setStartDate('');
        setEndDate('');
        setBagDates('', '');
        applyFilters({ start_date: '', end_date: '' });
    }

    function handleResetAll() {
        setSearch('');
        setStartDate('');
        setEndDate('');
        setBagDates('', '');

        router.get(
            catalogIndex.url(),
            {},
            {
                only: [
                    'equipment',
                    'filters',
                    'rentalDurationDays',
                    'dateError',
                ],
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    function handlePageChange(url: string | null) {
        if (!url) {
            return;
        }

        router.get(
            url,
            {},
            {
                only: [
                    'equipment',
                    'filters',
                    'rentalDurationDays',
                    'dateError',
                ],
                preserveState: true,
            },
        );
    }

    const isAvailableOnly = filters.availability === 'available';
    const hasActiveFilters =
        filters.search !== '' ||
        filters.category !== 'all' ||
        isAvailableOnly ||
        filters.sort !== null ||
        filters.start_date !== '' ||
        filters.end_date !== '';

    const activeCategory =
        filters.category !== 'all'
            ? categories.find((category) => category.slug === filters.category)
            : undefined;

    const breadcrumbItems: CatalogBreadcrumbItem[] = [
        { label: 'Beranda', href: home() },
        activeCategory
            ? {
                  label: 'Katalog',
                  href: catalogIndex.url({
                      query: buildQuery({ category: 'all' }),
                  }),
                  onClick: (event) => {
                      if (!isPlainLeftClick(event)) {
                          return;
                      }

                      event.preventDefault();
                      applyFilters({ category: 'all' });
                  },
              }
            : { label: 'Katalog' },
        ...(activeCategory ? [{ label: activeCategory.name }] : []),
    ];

    return (
        <>
            <Head title="Katalog Alat Outdoor" />

            <div className="mx-auto flex max-w-7xl flex-col gap-8 px-6 py-8 sm:py-10 lg:px-10">
                <section className="flex flex-col gap-3">
                    <CatalogBreadcrumb items={breadcrumbItems} />
                    <div className="flex flex-col gap-2">
                        <h1 className="text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl">
                            Semua Alat Sewa
                        </h1>
                        <p className="max-w-2xl text-sm text-muted-foreground">
                            Pilih tanggal sewa untuk melihat ketersediaan unit.
                        </p>
                    </div>
                </section>

                <section
                    aria-label="Filter dan pencarian katalog"
                    className="flex flex-col gap-4"
                >
                    <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
                        <div className="flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center">
                            <div className="relative w-full sm:w-72 lg:w-88">
                                <SearchIcon
                                    aria-hidden="true"
                                    className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
                                />
                                <Input
                                    id="catalog-search"
                                    type="search"
                                    aria-label="Cari perlengkapan"
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder="Cari tenda, carrier, kompor..."
                                    className="pr-9 pl-9"
                                />
                                {search !== '' && (
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        size="icon-xs"
                                        aria-label="Hapus kata kunci"
                                        onClick={() => {
                                            setSearch('');
                                            applyFilters({ search: '' });
                                        }}
                                        className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                                    >
                                        <XIcon />
                                    </Button>
                                )}
                            </div>

                            <DateRangePicker
                                startDate={startDate}
                                endDate={endDate}
                                minDate={today}
                                onChange={handleDateRangeChange}
                                onClear={handleClearDates}
                                className="w-full sm:w-auto"
                            />

                            <Select
                                items={[...sortItems]}
                                value={filters.sort}
                                onValueChange={(value) => {
                                    if (
                                        value === 'latest' ||
                                        value === 'name' ||
                                        value === 'name_desc' ||
                                        value === 'price_asc' ||
                                        value === 'price_desc'
                                    ) {
                                        applyFilters({ sort: value });
                                    }
                                }}
                            >
                                <SelectTrigger
                                    id="catalog-sort"
                                    aria-label="Urutkan perlengkapan"
                                    className="w-full sm:w-44"
                                >
                                    <span className="flex min-w-0 items-center gap-2">
                                        <ArrowUpDownIcon
                                            aria-hidden="true"
                                            className="size-3.5 shrink-0 text-muted-foreground"
                                        />
                                        <SelectValue placeholder="Urutkan" />
                                    </span>
                                </SelectTrigger>
                                <SelectContent alignItemWithTrigger={false}>
                                    <SelectGroup>
                                        {sortItems.map((item) => (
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
                        </div>

                        <div className="flex h-9 shrink-0 items-center gap-2.5 lg:justify-end">
                            <Switch
                                id="catalog-available-only"
                                checked={isAvailableOnly}
                                onCheckedChange={(checked) =>
                                    applyFilters({
                                        availability: checked
                                            ? 'available'
                                            : 'all',
                                    })
                                }
                            />
                            <label
                                htmlFor="catalog-available-only"
                                className="cursor-pointer text-sm font-medium whitespace-nowrap text-foreground select-none"
                            >
                                Hanya Tersedia
                            </label>
                        </div>
                    </div>

                    {dateError && (
                        <Alert variant="destructive" className="py-2.5">
                            <AlertDescription className="text-xs">
                                {dateError}
                            </AlertDescription>
                        </Alert>
                    )}

                    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                        {categories.length > 0 ? (
                            <div
                                role="group"
                                aria-label="Filter kategori"
                                className="-mx-6 flex items-center gap-2 overflow-x-auto px-6 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0 sm:pb-0"
                            >
                                <Badge
                                    render={
                                        <button
                                            type="button"
                                            aria-pressed={
                                                filters.category === 'all'
                                            }
                                            onClick={() =>
                                                applyFilters({
                                                    category: 'all',
                                                })
                                            }
                                        />
                                    }
                                    variant={
                                        filters.category === 'all'
                                            ? 'default'
                                            : 'outline'
                                    }
                                    className={cn(
                                        'h-8 cursor-pointer px-3.5 text-xs',
                                        filters.category !== 'all' &&
                                            'text-muted-foreground hover:border-foreground/40 hover:text-foreground',
                                    )}
                                >
                                    Semua Kategori
                                </Badge>

                                {categories.map((category) => {
                                    const isActive =
                                        filters.category === category.slug;

                                    return (
                                        <Badge
                                            key={category.id}
                                            render={
                                                <button
                                                    type="button"
                                                    aria-pressed={isActive}
                                                    onClick={() =>
                                                        applyFilters({
                                                            category:
                                                                category.slug,
                                                        })
                                                    }
                                                />
                                            }
                                            variant={
                                                isActive ? 'default' : 'outline'
                                            }
                                            className={cn(
                                                'h-8 cursor-pointer gap-1.5 px-3.5 text-xs',
                                                !isActive &&
                                                    'text-muted-foreground hover:border-foreground/40 hover:text-foreground',
                                            )}
                                        >
                                            <span>{category.name}</span>
                                            {typeof category.equipment_count ===
                                                'number' && (
                                                <span
                                                    className={cn(
                                                        'text-[11px] tabular-nums',
                                                        isActive
                                                            ? 'text-primary-foreground/75'
                                                            : 'text-muted-foreground/75',
                                                    )}
                                                >
                                                    {category.equipment_count}
                                                </span>
                                            )}
                                        </Badge>
                                    );
                                })}
                            </div>
                        ) : (
                            <div />
                        )}

                        <div className="flex shrink-0 items-center justify-between gap-3 text-xs text-muted-foreground tabular-nums sm:justify-end">
                            <span>
                                Menampilkan{' '}
                                <strong className="font-semibold text-foreground">
                                    {equipment.total}
                                </strong>{' '}
                                alat
                            </span>

                            {hasActiveFilters && (
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    onClick={handleResetAll}
                                    className="h-7 px-2.5 text-xs text-muted-foreground hover:text-foreground"
                                >
                                    <RotateCcwIcon data-icon="inline-start" />
                                    Reset
                                </Button>
                            )}
                        </div>
                    </div>
                </section>

                {equipment.data.length === 0 ? (
                    <Empty className="border border-border py-16">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <SearchIcon />
                            </EmptyMedia>
                            <EmptyTitle>Alat tidak ditemukan</EmptyTitle>
                            <EmptyDescription>
                                Tidak ada perlengkapan yang cocok dengan filter
                                atau rentang tanggal pilihan Anda. Coba ubah
                                kata kunci atau reset filter.
                            </EmptyDescription>
                        </EmptyHeader>
                        {hasActiveFilters && (
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={handleResetAll}
                                >
                                    <RotateCcwIcon data-icon="inline-start" />
                                    Reset Filter
                                </Button>
                            </EmptyContent>
                        )}
                    </Empty>
                ) : (
                    <section aria-label="Daftar perlengkapan">
                        <div className="grid grid-cols-1 gap-x-6 gap-y-10 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
                            {equipment.data.map((item) => (
                                <CatalogEquipmentCard
                                    key={item.id}
                                    equipment={item}
                                    startDate={
                                        rentalDurationDays !== null
                                            ? filters.start_date
                                            : undefined
                                    }
                                    endDate={
                                        rentalDurationDays !== null
                                            ? filters.end_date
                                            : undefined
                                    }
                                />
                            ))}
                        </div>

                        {equipment.last_page > 1 && (
                            <div className="mt-12 flex flex-col items-center justify-between gap-4 border-t border-border pt-6 sm:flex-row">
                                <p className="text-xs text-muted-foreground tabular-nums">
                                    Halaman {equipment.current_page} dari{' '}
                                    {equipment.last_page} · Total{' '}
                                    {equipment.total} alat
                                </p>

                                <div className="flex items-center gap-2">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={!equipment.prev_page_url}
                                        onClick={() =>
                                            handlePageChange(
                                                equipment.prev_page_url,
                                            )
                                        }
                                    >
                                        <ChevronLeftIcon data-icon="inline-start" />
                                        Sebelumnya
                                    </Button>
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        disabled={!equipment.next_page_url}
                                        onClick={() =>
                                            handlePageChange(
                                                equipment.next_page_url,
                                            )
                                        }
                                    >
                                        Berikutnya
                                        <ChevronRightIcon data-icon="inline-end" />
                                    </Button>
                                </div>
                            </div>
                        )}
                    </section>
                )}
            </div>
        </>
    );
}
