import { Head, Link, router } from '@inertiajs/react';
import {
    Minus,
    Plus,
    Printer,
    QrCode,
    RotateCcw,
    Search,
    X,
} from 'lucide-react';
import { useState } from 'react';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import EquipmentUnitQrController from '@/actions/App/Http/Controllers/EquipmentUnitQrController';
import type {
    SelectOption,
    UnitQrLabelItem,
} from '@/components/equipment/types';
import {
    type QrLabelSize,
    UnitQrLabelCard,
} from '@/components/equipment/unit-qr-label-card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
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
import { useDebouncedCallback } from '@/hooks/use-debounced-callback';
import { cn } from '@/lib/utils';
import { print as equipmentUnitsQrPrint } from '@/routes/equipment-units/qr';

type Filters = {
    units: string;
    search: string;
    category_id: string;
    equipment_id: string;
};

type Props = {
    units: UnitQrLabelItem[];
    totalMatching: number;
    maxPrintable: number;
    filters: Filters;
    categoryOptions: SelectOption[];
    equipmentOptions: SelectOption[];
};

const MIN_COPIES = 1;
const MAX_COPIES = 10;

const labelSizeItems: Array<{ value: QrLabelSize; label: string }> = [
    { value: 'lg', label: '2 Kolom' },
    { value: 'md', label: '3 Kolom' },
    { value: 'sm', label: '4 Kolom' },
];

const gridSizeClasses: Record<QrLabelSize, string> = {
    sm: 'grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4 print:grid-cols-4 print:gap-2.5',
    md: 'grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3 print:grid-cols-3 print:gap-3',
    lg: 'grid-cols-1 gap-5 sm:grid-cols-2 print:grid-cols-2 print:gap-4',
};

export default function EquipmentUnitsPrintQr({
    units,
    totalMatching,
    maxPrintable,
    filters,
    categoryOptions,
    equipmentOptions,
}: Props) {
    const normalizedCategory = filters.category_id || 'all';
    const normalizedEquipment = filters.equipment_id || 'all';
    const isManualSelection = filters.units !== '';
    const hasPreselectedContext =
        filters.units !== '' || filters.equipment_id !== '';

    const [search, setSearch] = useState(filters.search);
    const [previousSearch, setPreviousSearch] = useState(filters.search);
    const [lastRequestedSearch, setLastRequestedSearch] = useState<
        string | null
    >(null);
    const [categoryFilter, setCategoryFilter] = useState(normalizedCategory);
    const [previousCategory, setPreviousCategory] =
        useState(normalizedCategory);
    const [equipmentFilter, setEquipmentFilter] = useState(normalizedEquipment);
    const [previousEquipment, setPreviousEquipment] =
        useState(normalizedEquipment);
    const [previousUnitsFilter, setPreviousUnitsFilter] = useState(
        filters.units,
    );

    const [labelSize, setLabelSize] = useState<QrLabelSize>('md');
    const [copiesPerUnit, setCopiesPerUnit] = useState<number>(1);
    const [copiesInput, setCopiesInput] = useState<string>('1');
    const [selectedUnitIds, setSelectedUnitIds] = useState<number[]>(() =>
        hasPreselectedContext ? units.map((unit) => unit.id) : [],
    );

    if (previousSearch !== filters.search) {
        setPreviousSearch(filters.search);

        if (filters.search === lastRequestedSearch) {
            setLastRequestedSearch(null);
        } else {
            setLastRequestedSearch(null);
            setSearch(filters.search);
        }
    }

    if (previousCategory !== normalizedCategory) {
        setPreviousCategory(normalizedCategory);
        setCategoryFilter(normalizedCategory);
    }

    if (previousUnitsFilter !== filters.units) {
        setPreviousUnitsFilter(filters.units);
        setSelectedUnitIds(
            filters.units !== '' ? units.map((unit) => unit.id) : [],
        );
    }

    if (previousEquipment !== normalizedEquipment) {
        const isExternalNavigation = equipmentFilter !== normalizedEquipment;

        setPreviousEquipment(normalizedEquipment);
        setEquipmentFilter(normalizedEquipment);

        if (isExternalNavigation) {
            setSelectedUnitIds(
                normalizedEquipment !== 'all'
                    ? units.map((unit) => unit.id)
                    : [],
            );
        }
    }

    const applyFilters = (next: {
        search: string;
        categoryId: string;
        equipmentId: string;
        includeEquipmentOptions?: boolean;
    }) => {
        const trimmedSearch = next.search.trim();
        const query: Record<string, string> = {};

        if (trimmedSearch !== '') {
            query.search = trimmedSearch;
        }

        if (next.categoryId !== 'all') {
            query.category_id = next.categoryId;
        }

        if (next.equipmentId !== 'all') {
            query.equipment_id = next.equipmentId;
        }

        if (trimmedSearch !== filters.search) {
            setLastRequestedSearch(trimmedSearch);
        }

        setSelectedUnitIds([]);

        router.get(
            EquipmentUnitQrController.print.url({ query }),
            {},
            {
                only: next.includeEquipmentOptions
                    ? ['units', 'totalMatching', 'filters', 'equipmentOptions']
                    : ['units', 'totalMatching', 'filters'],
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
            equipmentId: equipmentFilter,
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
                equipmentId: equipmentFilter,
            });
        }
    };

    const handleCategoryChange = (value: string | null) => {
        debouncedSearch.cancel();
        const nextCategory = value ?? 'all';

        if (nextCategory === categoryFilter) {
            return;
        }

        setCategoryFilter(nextCategory);
        setEquipmentFilter('all');
        applyFilters({
            search,
            categoryId: nextCategory,
            equipmentId: 'all',
            includeEquipmentOptions: true,
        });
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
            categoryId: categoryFilter,
            equipmentId: nextEquipment,
        });
    };

    const handleResetFilters = () => {
        debouncedSearch.cancel();
        setSearch('');
        setCategoryFilter('all');
        setEquipmentFilter('all');

        applyFilters({
            search: '',
            categoryId: 'all',
            equipmentId: 'all',
            includeEquipmentOptions: filters.category_id !== '',
        });
    };

    const categoryFilterItems = [
        { label: 'Semua Kategori', value: 'all' },
        ...categoryOptions,
    ];

    const equipmentFilterItems = [
        { label: 'Semua Alat', value: 'all' },
        ...equipmentOptions,
    ];

    const hasActiveFilters =
        isManualSelection ||
        search.trim() !== '' ||
        categoryFilter !== 'all' ||
        equipmentFilter !== 'all';

    const selectedUnitIdSet = new Set(selectedUnitIds);
    const selectedUnitCount = units.filter((unit) =>
        selectedUnitIdSet.has(unit.id),
    ).length;
    const hasSelection = selectedUnitCount > 0;
    const allUnitsSelected =
        units.length > 0 && selectedUnitCount === units.length;
    const someUnitsSelected =
        selectedUnitCount > 0 && selectedUnitCount < units.length;
    const printableLabelCount = selectedUnitCount * copiesPerUnit;

    const handleToggleUnitIncluded = (unitId: number, included: boolean) => {
        setSelectedUnitIds((current) => {
            if (included) {
                return current.includes(unitId)
                    ? current
                    : [...current, unitId];
            }

            return current.filter((id) => id !== unitId);
        });
    };

    const handleToggleAllUnits = (checked: boolean) => {
        if (checked) {
            setSelectedUnitIds(units.map((unit) => unit.id));
        } else {
            setSelectedUnitIds([]);
        }
    };

    const previewCards = units.flatMap((unit) => {
        const isIncluded = selectedUnitIdSet.has(unit.id);

        if (!isIncluded) {
            return [
                { key: `${unit.id}-0`, unit, isIncluded: false, copyIndex: 0 },
            ];
        }

        return Array.from({ length: copiesPerUnit }, (_, copyIndex) => ({
            key: `${unit.id}-${copyIndex}`,
            unit,
            isIncluded: true,
            copyIndex,
        }));
    });

    const handleCopiesStep = (delta: number) => {
        const nextCopies = Math.min(
            MAX_COPIES,
            Math.max(MIN_COPIES, copiesPerUnit + delta),
        );
        setCopiesPerUnit(nextCopies);
        setCopiesInput(String(nextCopies));
    };

    const handleCopiesInputChange = (rawValue: string) => {
        const digitsOnly = rawValue.replace(/\D/g, '');

        if (digitsOnly === '') {
            setCopiesInput('');

            return;
        }

        const parsed = Number.parseInt(digitsOnly, 10);
        const clamped = Math.min(MAX_COPIES, Math.max(MIN_COPIES, parsed));
        setCopiesPerUnit(clamped);
        setCopiesInput(String(clamped));
    };

    const handleCopiesBlur = () => {
        setCopiesInput(String(copiesPerUnit));
    };

    const handlePrint = () => {
        window.print();
    };

    return (
        <>
            <Head title="Cetak Label QR" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 print:gap-0 print:p-0">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between print:hidden">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Cetak Label QR
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Pilih unit, atur ukuran stiker QR-Code, lalu cetak
                            di kertas A4 untuk ditempelkan pada unit fisik.
                        </p>
                    </div>

                    <Button
                        onClick={handlePrint}
                        disabled={printableLabelCount === 0}
                    >
                        <Printer data-icon="inline-start" />
                        Cetak Label
                    </Button>
                </div>

                <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between print:hidden">
                    {isManualSelection ? (
                        <div className="flex flex-wrap items-center gap-2">
                            {units.slice(0, 3).map((unit) => (
                                <Badge
                                    key={unit.id}
                                    variant="secondary"
                                    className="h-8 px-3 font-mono"
                                >
                                    {unit.unit_code}
                                </Badge>
                            ))}
                            {units.length > 3 && (
                                <Badge variant="secondary" className="h-8 px-3">
                                    +{units.length - 3} lainnya
                                </Badge>
                            )}
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={handleResetFilters}
                            >
                                <RotateCcw data-icon="inline-start" />
                                Tampilkan Semua Unit
                            </Button>
                        </div>
                    ) : (
                        <div className="flex flex-1 flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center">
                            <div className="relative flex-1 sm:max-w-xs">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    value={search}
                                    onChange={(event) =>
                                        handleSearchChange(event.target.value)
                                    }
                                    placeholder="Cari kode unit atau nama alat..."
                                    className="pr-9 pl-9"
                                    aria-label="Cari unit untuk dicetak"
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
                                onValueChange={handleCategoryChange}
                            >
                                <SelectTrigger
                                    className="w-full sm:w-44"
                                    aria-label="Filter kategori alat"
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
                    )}

                    <div className="flex flex-wrap items-center gap-2">
                        <Select
                            items={labelSizeItems}
                            value={labelSize}
                            onValueChange={(value) => {
                                if (
                                    value === 'sm' ||
                                    value === 'md' ||
                                    value === 'lg'
                                ) {
                                    setLabelSize(value);
                                }
                            }}
                        >
                            <SelectTrigger
                                className="w-full sm:w-32"
                                aria-label="Pilih jumlah kolom label"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {labelSizeItems.map((item) => (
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

                        <div className="inline-flex h-9 items-center rounded-md border border-input bg-transparent shadow-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/50 dark:bg-input/30">
                            <span className="pr-1.5 pl-2.5 text-xs text-muted-foreground select-none">
                                Salinan
                            </span>
                            <button
                                type="button"
                                onClick={() => handleCopiesStep(-1)}
                                disabled={copiesPerUnit <= MIN_COPIES}
                                className="inline-flex size-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                                aria-label="Kurangi jumlah salinan"
                            >
                                <Minus className="size-3.5" />
                            </button>
                            <input
                                type="text"
                                inputMode="numeric"
                                pattern="[0-9]*"
                                value={copiesInput}
                                onChange={(event) =>
                                    handleCopiesInputChange(event.target.value)
                                }
                                onBlur={handleCopiesBlur}
                                aria-label="Jumlah salinan per unit"
                                className="h-full w-8 bg-transparent text-center text-sm font-medium tabular-nums outline-none"
                            />
                            <button
                                type="button"
                                onClick={() => handleCopiesStep(1)}
                                disabled={copiesPerUnit >= MAX_COPIES}
                                className="inline-flex size-8 items-center justify-center text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40"
                                aria-label="Tambah jumlah salinan"
                            >
                                <Plus className="size-3.5" />
                            </button>
                        </div>
                    </div>
                </div>

                {totalMatching > maxPrintable && (
                    <p className="rounded-lg border bg-muted/50 px-3.5 py-2.5 text-sm text-muted-foreground print:hidden">
                        Menampilkan {maxPrintable} unit pertama dari{' '}
                        {totalMatching.toLocaleString('id-ID')} unit yang cocok.
                        Gunakan filter jenis alat untuk mencetak secara
                        bertahap.
                    </p>
                )}

                {units.length === 0 ? (
                    <div className="overflow-hidden rounded-lg border print:hidden">
                        <Empty className="border-0 py-14">
                            <EmptyHeader>
                                <EmptyMedia variant="icon">
                                    <QrCode />
                                </EmptyMedia>
                                <EmptyTitle>
                                    {hasActiveFilters
                                        ? 'Tidak ada unit yang cocok'
                                        : 'Belum ada unit untuk dicetak'}
                                </EmptyTitle>
                                <EmptyDescription>
                                    {hasActiveFilters
                                        ? 'Ubah filter atau tampilkan semua unit untuk melihat label QR-Code.'
                                        : 'Tambahkan unit fisik terlebih dahulu untuk menghasilkan label QR-Code.'}
                                </EmptyDescription>
                            </EmptyHeader>
                            <EmptyContent>
                                {hasActiveFilters ? (
                                    <Button
                                        variant="outline"
                                        onClick={handleResetFilters}
                                    >
                                        <RotateCcw data-icon="inline-start" />
                                        Tampilkan Semua Unit
                                    </Button>
                                ) : (
                                    <Button
                                        nativeButton={false}
                                        render={
                                            <Link
                                                href={EquipmentUnitController.index()}
                                                prefetch
                                            />
                                        }
                                    >
                                        Ke Unit Fisik
                                    </Button>
                                )}
                            </EmptyContent>
                        </Empty>
                    </div>
                ) : (
                    <div className="flex flex-col gap-3 print:gap-0">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-muted-foreground print:hidden">
                            <label className="inline-flex cursor-pointer items-center gap-2 font-medium text-foreground">
                                <Checkbox
                                    checked={allUnitsSelected}
                                    indeterminate={someUnitsSelected}
                                    onCheckedChange={handleToggleAllUnits}
                                    aria-label="Pilih semua unit untuk dicetak"
                                />
                                <span>
                                    {selectedUnitCount.toLocaleString('id-ID')}{' '}
                                    dari {units.length.toLocaleString('id-ID')}{' '}
                                    unit dipilih
                                    {copiesPerUnit > 1 &&
                                        selectedUnitCount > 0 && (
                                            <span className="font-normal text-muted-foreground">
                                                {' '}
                                                ·{' '}
                                                {printableLabelCount.toLocaleString(
                                                    'id-ID',
                                                )}{' '}
                                                label
                                            </span>
                                        )}
                                </span>
                            </label>
                            <span className="text-xs">
                                Centang atau hapus centang kartu untuk memilih
                                label yang akan dicetak
                            </span>
                        </div>

                        <div className="rounded-xl border bg-muted/30 p-4 sm:p-6 print:rounded-none print:border-0 print:bg-white print:p-0 print:text-neutral-950 print:shadow-none">
                            <div
                                className={cn(
                                    'grid',
                                    gridSizeClasses[labelSize],
                                )}
                            >
                                {previewCards.map(
                                    ({ key, unit, isIncluded, copyIndex }) => {
                                        const card = (
                                            <UnitQrLabelCard
                                                unitCode={unit.unit_code}
                                                equipmentName={
                                                    unit.equipment_name
                                                }
                                                categoryName={
                                                    unit.category_name
                                                }
                                                qrSvg={unit.qr_svg}
                                                size={labelSize}
                                                className={cn(
                                                    isIncluded
                                                        ? 'border-primary/60 ring-1 ring-primary/20 hover:border-primary/80 print:border-neutral-300 print:ring-0'
                                                        : 'border-border hover:border-foreground/30',
                                                )}
                                            />
                                        );

                                        if (copyIndex === 0) {
                                            return (
                                                <label
                                                    key={key}
                                                    className={cn(
                                                        'relative block cursor-pointer break-inside-avoid transition-opacity print:cursor-default',
                                                        !isIncluded &&
                                                            'print:hidden',
                                                        !isIncluded &&
                                                            hasSelection &&
                                                            'opacity-55 hover:opacity-85',
                                                    )}
                                                >
                                                    <div className="absolute top-2.5 right-2.5 z-10 print:hidden">
                                                        <Checkbox
                                                            checked={isIncluded}
                                                            onCheckedChange={(
                                                                checked,
                                                            ) =>
                                                                handleToggleUnitIncluded(
                                                                    unit.id,
                                                                    checked,
                                                                )
                                                            }
                                                            aria-label={`Sertakan unit ${unit.unit_code} saat cetak`}
                                                        />
                                                    </div>
                                                    {card}
                                                </label>
                                            );
                                        }

                                        return (
                                            <div
                                                key={key}
                                                className="relative break-inside-avoid"
                                            >
                                                {card}
                                            </div>
                                        );
                                    },
                                )}
                            </div>
                        </div>
                    </div>
                )}
            </div>
        </>
    );
}

EquipmentUnitsPrintQr.layout = {
    breadcrumbs: [
        {
            title: 'Inventaris',
        },
        {
            title: 'Cetak Label QR',
            href: equipmentUnitsQrPrint(),
        },
    ],
};
