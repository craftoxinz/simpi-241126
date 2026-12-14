import { Head, Link, router } from '@inertiajs/react';
import {
    CheckCircle2Icon,
    EyeIcon,
    EyeOffIcon,
    MessageSquareTextIcon,
    RotateCcwIcon,
    SearchIcon,
    XIcon,
} from 'lucide-react';
import { useRef, useState } from 'react';
import {
    DataTablePagination,
    type PaginatedData,
} from '@/components/data-table-pagination';
import { StarRatingDisplay } from '@/components/reviews/star-rating';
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
import { cn } from '@/lib/utils';
import { show as staffBookingShow } from '@/routes/staff/bookings';
import {
    index as staffReviewsIndex,
    toggleVisibility as toggleReviewVisibility,
} from '@/routes/staff/reviews';

type VisibilityKey = 'all' | 'visible' | 'hidden';

interface StaffReviewRow {
    id: number;
    rating: number;
    comment: string | null;
    is_hidden: boolean;
    created_at: string | null;
    customer_name: string;
    equipment_name: string;
    equipment_slug: string | null;
    invoice_no: string | null;
}

interface Props {
    reviews: PaginatedData<StaffReviewRow>;
    counts: Record<VisibilityKey, number>;
    filters: {
        visibility: VisibilityKey;
        rating: string;
        search: string;
    };
}

const VISIBILITY_TABS: ReadonlyArray<{ key: VisibilityKey; label: string }> = [
    { key: 'all', label: 'Semua' },
    { key: 'visible', label: 'Tampil' },
    { key: 'hidden', label: 'Disembunyikan' },
];

const RATING_OPTIONS: ReadonlyArray<{ value: string; label: string }> = [
    { value: 'all', label: 'Semua Rating' },
    { value: '5', label: '5 Bintang' },
    { value: '4', label: '4 Bintang' },
    { value: '3', label: '3 Bintang' },
    { value: '2', label: '2 Bintang' },
    { value: '1', label: '1 Bintang' },
];

export default function StaffReviewsIndex({ reviews, counts, filters }: Props) {
    const [activeVisibility, setActiveVisibility] = useState<VisibilityKey>(
        filters.visibility,
    );
    const [selectedRating, setSelectedRating] = useState<string>(
        filters.rating,
    );
    const [searchQuery, setSearchQuery] = useState(filters.search);
    const [togglingId, setTogglingId] = useState<number | null>(null);
    const [isLoading, setIsLoading] = useState(false);

    const requestIdRef = useRef(0);

    function buildQueryParams(
        nextVisibility: VisibilityKey,
        nextRating: string,
        nextSearch: string,
    ): Record<string, string> {
        const params: Record<string, string> = {};

        if (nextVisibility !== 'all') {
            params.visibility = nextVisibility;
        }

        if (nextRating !== 'all') {
            params.rating = nextRating;
        }

        if (nextSearch.trim() !== '') {
            params.search = nextSearch.trim();
        }

        return params;
    }

    function navigateWithFilters(
        nextVisibility: VisibilityKey,
        nextRating: string,
        nextSearch: string,
    ): void {
        const currentRequestId = ++requestIdRef.current;

        router.get(
            staffReviewsIndex.url({
                query: buildQueryParams(nextVisibility, nextRating, nextSearch),
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
                only: ['reviews', 'counts', 'filters'],
                onStart: () => {
                    if (requestIdRef.current === currentRequestId) {
                        setIsLoading(true);
                    }
                },
                onFinish: () => {
                    if (requestIdRef.current === currentRequestId) {
                        setIsLoading(false);
                    }
                },
            },
        );
    }

    const debouncedSearch = useDebouncedCallback((value: string) => {
        navigateWithFilters(activeVisibility, selectedRating, value);
    }, 300);

    function handleVisibilityChange(value: string): void {
        const nextVisibility = value as VisibilityKey;
        setActiveVisibility(nextVisibility);
        navigateWithFilters(nextVisibility, selectedRating, searchQuery);
    }

    function handleRatingChange(value: string | null): void {
        const nextRating = value ?? 'all';
        setSelectedRating(nextRating);
        navigateWithFilters(activeVisibility, nextRating, searchQuery);
    }

    function handleSearchChange(value: string): void {
        setSearchQuery(value);
        debouncedSearch.call(value);
    }

    function handleResetFilters(): void {
        setActiveVisibility('all');
        setSelectedRating('all');
        setSearchQuery('');
        navigateWithFilters('all', 'all', '');
    }

    function handleToggleVisibility(review: StaffReviewRow): void {
        setTogglingId(review.id);

        router.patch(
            toggleReviewVisibility.url(review.id),
            {},
            {
                preserveScroll: true,
                onFinish: () => setTogglingId(null),
            },
        );
    }

    const hasActiveFilters =
        activeVisibility !== 'all' ||
        selectedRating !== 'all' ||
        searchQuery.trim() !== '';

    return (
        <>
            <Head title="Moderasi Ulasan" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Ulasan
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Pantau ulasan penyewa dan sembunyikan ulasan yang tidak
                        pantas dari halaman publik.
                    </p>
                </div>

                <div className="flex flex-col gap-3">
                    <Tabs
                        value={activeVisibility}
                        onValueChange={handleVisibilityChange}
                    >
                        <TabsList>
                            {VISIBILITY_TABS.map((tab) => (
                                <TabsTrigger key={tab.key} value={tab.key}>
                                    <span>{tab.label}</span>
                                    <Badge
                                        variant="secondary"
                                        className="ml-1.5 h-5 min-w-5 rounded-full px-1.5 text-[11px] tabular-nums"
                                    >
                                        {counts[tab.key]}
                                    </Badge>
                                </TabsTrigger>
                            ))}
                        </TabsList>
                    </Tabs>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="relative w-full sm:w-72">
                            <SearchIcon className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                            <Input
                                type="text"
                                value={searchQuery}
                                onChange={(event) =>
                                    handleSearchChange(event.target.value)
                                }
                                placeholder="Cari alat, penyewa, invoice..."
                                className="pr-8 pl-8"
                            />
                            {searchQuery && (
                                <button
                                    type="button"
                                    onClick={() => handleSearchChange('')}
                                    className="absolute top-1/2 right-2 -translate-y-1/2 rounded-sm p-0.5 text-muted-foreground hover:text-foreground"
                                    aria-label="Hapus pencarian"
                                >
                                    <XIcon className="size-3.5" />
                                </button>
                            )}
                        </div>

                        <Select
                            value={selectedRating}
                            onValueChange={handleRatingChange}
                            items={RATING_OPTIONS}
                        >
                            <SelectTrigger className="w-40">
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectGroup>
                                    {RATING_OPTIONS.map((option) => (
                                        <SelectItem
                                            key={option.value}
                                            value={option.value}
                                        >
                                            {option.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>

                        {hasActiveFilters && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="sm"
                                onClick={handleResetFilters}
                                className="gap-1.5 text-muted-foreground"
                            >
                                <RotateCcwIcon className="size-3.5" />
                                Reset
                            </Button>
                        )}
                    </div>
                </div>

                {reviews.data.length === 0 ? (
                    <Empty className="border">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <MessageSquareTextIcon />
                            </EmptyMedia>
                            <EmptyTitle>Belum ada ulasan</EmptyTitle>
                            <EmptyDescription>
                                {hasActiveFilters
                                    ? 'Tidak ada ulasan yang cocok dengan filter saat ini.'
                                    : 'Ulasan dari penyewa yang telah menyelesaikan sewa akan tampil di sini.'}
                            </EmptyDescription>
                        </EmptyHeader>
                        {hasActiveFilters && (
                            <EmptyContent>
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={handleResetFilters}
                                >
                                    Reset Filter
                                </Button>
                            </EmptyContent>
                        )}
                    </Empty>
                ) : (
                    <div
                        className={cn(
                            'flex flex-col gap-4 transition-opacity',
                            isLoading && 'opacity-60',
                        )}
                    >
                        <div className="overflow-hidden rounded-lg border">
                            <Table>
                                <TableHeader className="bg-muted">
                                    <TableRow className="hover:bg-muted">
                                        <TableHead className="px-4 py-3">
                                            Alat
                                        </TableHead>
                                        <TableHead className="px-4 py-3">
                                            Penyewa
                                        </TableHead>
                                        <TableHead className="px-4 py-3">
                                            Ulasan
                                        </TableHead>
                                        <TableHead className="px-4 py-3">
                                            Status
                                        </TableHead>
                                        <TableHead className="w-16 px-4 py-3 text-right">
                                            <span className="sr-only">
                                                Aksi
                                            </span>
                                        </TableHead>
                                    </TableRow>
                                </TableHeader>
                                <TableBody>
                                    {reviews.data.map((review) => (
                                        <TableRow key={review.id}>
                                            <TableCell className="px-4 py-3.5 align-top">
                                                <div className="font-medium">
                                                    {review.equipment_name}
                                                </div>
                                                {review.invoice_no && (
                                                    <Link
                                                        href={staffBookingShow.url(
                                                            review.invoice_no,
                                                        )}
                                                        className="font-mono text-xs text-muted-foreground hover:text-foreground hover:underline"
                                                    >
                                                        {review.invoice_no}
                                                    </Link>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 align-top">
                                                <div className="font-medium">
                                                    {review.customer_name}
                                                </div>
                                                {review.created_at && (
                                                    <div className="text-xs text-muted-foreground">
                                                        {formatDateTime(
                                                            review.created_at,
                                                        )}
                                                    </div>
                                                )}
                                            </TableCell>
                                            <TableCell className="max-w-md px-4 py-3.5 align-top whitespace-normal">
                                                <StarRatingDisplay
                                                    rating={review.rating}
                                                    size="sm"
                                                />
                                                {review.comment ? (
                                                    <p className="mt-1.5 text-sm leading-relaxed text-foreground">
                                                        {review.comment}
                                                    </p>
                                                ) : (
                                                    <p className="mt-1 text-xs text-muted-foreground italic">
                                                        Tanpa komentar.
                                                    </p>
                                                )}
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 align-top">
                                                <Badge
                                                    variant="outline"
                                                    className="gap-1.5 font-normal text-muted-foreground"
                                                >
                                                    {review.is_hidden ? (
                                                        <>
                                                            <EyeOffIcon className="size-3.5 text-muted-foreground" />
                                                            Disembunyikan
                                                        </>
                                                    ) : (
                                                        <>
                                                            <CheckCircle2Icon className="size-3.5 text-emerald-500" />
                                                            Tampil
                                                        </>
                                                    )}
                                                </Badge>
                                            </TableCell>
                                            <TableCell className="px-4 py-3.5 text-right align-top">
                                                <Button
                                                    type="button"
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    disabled={
                                                        togglingId === review.id
                                                    }
                                                    onClick={() =>
                                                        handleToggleVisibility(
                                                            review,
                                                        )
                                                    }
                                                    title={
                                                        review.is_hidden
                                                            ? 'Tampilkan ulasan'
                                                            : 'Sembunyikan ulasan'
                                                    }
                                                    aria-label={
                                                        review.is_hidden
                                                            ? 'Tampilkan ulasan'
                                                            : 'Sembunyikan ulasan'
                                                    }
                                                >
                                                    {review.is_hidden ? (
                                                        <EyeIcon className="size-4" />
                                                    ) : (
                                                        <EyeOffIcon className="size-4" />
                                                    )}
                                                </Button>
                                            </TableCell>
                                        </TableRow>
                                    ))}
                                </TableBody>
                            </Table>
                        </div>

                        <DataTablePagination
                            pagination={reviews}
                            onPageChange={(url) => {
                                if (!url) {
                                    return;
                                }

                                router.visit(url, {
                                    preserveState: true,
                                    preserveScroll: true,
                                    only: ['reviews', 'counts', 'filters'],
                                });
                            }}
                        />
                    </div>
                )}
            </div>
        </>
    );
}

StaffReviewsIndex.layout = {
    breadcrumbs: [
        { title: 'Operasional', href: '#' },
        { title: 'Ulasan', href: staffReviewsIndex.url() },
    ],
};
