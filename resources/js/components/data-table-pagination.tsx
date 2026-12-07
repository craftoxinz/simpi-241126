import {
    ChevronLeft,
    ChevronRight,
    ChevronsLeft,
    ChevronsRight,
} from 'lucide-react';
import { useId } from 'react';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import {
    Pagination,
    PaginationContent,
    PaginationItem,
} from '@/components/ui/pagination';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';

export type PaginatedData<T> = {
    data: T[];
    current_page: number;
    last_page: number;
    per_page: number;
    total: number;
    from: number | null;
    to: number | null;
    first_page_url: string | null;
    last_page_url: string | null;
    prev_page_url: string | null;
    next_page_url: string | null;
};

type Props<T> = {
    pagination: PaginatedData<T>;
    itemLabel?: string;
    pageSizeOptions?: readonly number[];
    onPageChange: (url: string | null) => void;
    onPerPageChange?: (perPage: number) => void;
};

const defaultPageSizeOptions = [10, 20, 30, 50] as const;

export function DataTablePagination<T>({
    pagination,
    itemLabel = 'data',
    pageSizeOptions = defaultPageSizeOptions,
    onPageChange,
    onPerPageChange,
}: Props<T>) {
    const perPageSelectId = useId();

    const perPageItems = pageSizeOptions.map((size) => ({
        label: String(size),
        value: String(size),
    }));

    const isFirstPage = pagination.current_page <= 1;
    const isLastPage = pagination.current_page >= pagination.last_page;

    return (
        <div className="flex flex-col gap-3 px-1 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-muted-foreground tabular-nums">
                {pagination.total > 0 &&
                pagination.from !== null &&
                pagination.to !== null ? (
                    <>
                        Menampilkan {pagination.from.toLocaleString('id-ID')}–
                        {pagination.to.toLocaleString('id-ID')} dari{' '}
                        {pagination.total.toLocaleString('id-ID')} {itemLabel}.
                    </>
                ) : (
                    <>0 {itemLabel}.</>
                )}
            </p>

            <div className="flex flex-wrap items-center justify-between gap-4 sm:justify-end lg:gap-8">
                {onPerPageChange && (
                    <div className="flex items-center gap-2">
                        <Label
                            htmlFor={perPageSelectId}
                            className="text-sm font-medium whitespace-nowrap"
                        >
                            Baris per halaman
                        </Label>
                        <Select
                            items={perPageItems}
                            value={String(pagination.per_page)}
                            onValueChange={(value) => {
                                if (
                                    value &&
                                    Number(value) !== pagination.per_page
                                ) {
                                    onPerPageChange(Number(value));
                                }
                            }}
                        >
                            <SelectTrigger
                                id={perPageSelectId}
                                size="sm"
                                className="w-20"
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent
                                side="top"
                                alignItemWithTrigger={false}
                            >
                                <SelectGroup>
                                    {perPageItems.map((item) => (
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
                )}

                <div className="flex items-center justify-center text-sm font-medium whitespace-nowrap tabular-nums">
                    Halaman {pagination.current_page.toLocaleString('id-ID')}{' '}
                    dari {pagination.last_page.toLocaleString('id-ID')}
                </div>

                <Pagination
                    aria-label="Navigasi halaman"
                    className="mx-0 w-auto"
                >
                    <PaginationContent className="gap-2">
                        <PaginationItem>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                disabled={
                                    isFirstPage || !pagination.first_page_url
                                }
                                onClick={() =>
                                    onPageChange(pagination.first_page_url)
                                }
                            >
                                <span className="sr-only">Halaman pertama</span>
                                <ChevronsLeft />
                            </Button>
                        </PaginationItem>
                        <PaginationItem>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                disabled={
                                    isFirstPage || !pagination.prev_page_url
                                }
                                onClick={() =>
                                    onPageChange(pagination.prev_page_url)
                                }
                            >
                                <span className="sr-only">
                                    Halaman sebelumnya
                                </span>
                                <ChevronLeft />
                            </Button>
                        </PaginationItem>
                        <PaginationItem>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                disabled={
                                    isLastPage || !pagination.next_page_url
                                }
                                onClick={() =>
                                    onPageChange(pagination.next_page_url)
                                }
                            >
                                <span className="sr-only">
                                    Halaman berikutnya
                                </span>
                                <ChevronRight />
                            </Button>
                        </PaginationItem>
                        <PaginationItem>
                            <Button
                                type="button"
                                variant="outline"
                                size="icon-sm"
                                disabled={
                                    isLastPage || !pagination.last_page_url
                                }
                                onClick={() =>
                                    onPageChange(pagination.last_page_url)
                                }
                            >
                                <span className="sr-only">
                                    Halaman terakhir
                                </span>
                                <ChevronsRight />
                            </Button>
                        </PaginationItem>
                    </PaginationContent>
                </Pagination>
            </div>
        </div>
    );
}
