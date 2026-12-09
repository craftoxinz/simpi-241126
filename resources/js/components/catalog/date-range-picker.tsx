import {
    CalendarIcon,
    ChevronLeftIcon,
    ChevronRightIcon,
    XIcon,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import {
    Popover,
    PopoverContent,
    PopoverTrigger,
} from '@/components/ui/popover';
import { Separator } from '@/components/ui/separator';
import { cn } from '@/lib/utils';
import { calculateRentalDays } from './use-rental-bag';

interface DateRangePickerProps {
    startDate: string;
    endDate: string;
    minDate: string;
    onChange: (startDate: string, endDate: string) => void;
    onClear: () => void;
    months?: 1 | 2;
    align?: 'start' | 'center' | 'end';
    className?: string;
}

const MONTH_NAMES = [
    'Januari',
    'Februari',
    'Maret',
    'April',
    'Mei',
    'Juni',
    'Juli',
    'Agustus',
    'September',
    'Oktober',
    'November',
    'Desember',
] as const;

const SHORT_MONTH_NAMES = [
    'Jan',
    'Feb',
    'Mar',
    'Apr',
    'Mei',
    'Jun',
    'Jul',
    'Agu',
    'Sep',
    'Okt',
    'Nov',
    'Des',
] as const;

const WEEKDAY_LABELS = [
    'Sen',
    'Sel',
    'Rab',
    'Kam',
    'Jum',
    'Sab',
    'Min',
] as const;

interface YearMonth {
    year: number;
    month: number; // 0-indexed (0..11)
}

function parseIsoDate(isoDate: string): {
    year: number;
    month: number;
    day: number;
} | null {
    const parts = isoDate.split('-').map(Number);

    if (parts.length !== 3 || parts.some(Number.isNaN)) {
        return null;
    }

    return { year: parts[0], month: parts[1] - 1, day: parts[2] };
}

function toIsoDate(year: number, month: number, day: number): string {
    const m = String(month + 1).padStart(2, '0');
    const d = String(day).padStart(2, '0');

    return `${year}-${m}-${d}`;
}

function addMonths(ym: YearMonth, delta: number): YearMonth {
    const date = new Date(Date.UTC(ym.year, ym.month + delta, 1));

    return {
        year: date.getUTCFullYear(),
        month: date.getUTCMonth(),
    };
}

function compareYearMonth(a: YearMonth, b: YearMonth): number {
    if (a.year !== b.year) {
        return a.year - b.year;
    }

    return a.month - b.month;
}

function formatShortDate(isoDate: string, includeYear = false): string {
    const parsed = parseIsoDate(isoDate);

    if (!parsed) {
        return isoDate;
    }

    const base = `${parsed.day} ${SHORT_MONTH_NAMES[parsed.month]}`;

    return includeYear ? `${base} ${parsed.year}` : base;
}

function buildMonthGrid(ym: YearMonth): Array<string | null> {
    const firstDayUtc = new Date(Date.UTC(ym.year, ym.month, 1)).getUTCDay();
    // Convert Sunday=0..Saturday=6 into Monday-first offset 0..6
    const leadingBlanks = (firstDayUtc + 6) % 7;
    const daysInMonth = new Date(
        Date.UTC(ym.year, ym.month + 1, 0),
    ).getUTCDate();

    const cells: Array<string | null> = [];

    for (let i = 0; i < leadingBlanks; i++) {
        cells.push(null);
    }

    for (let day = 1; day <= daysInMonth; day++) {
        cells.push(toIsoDate(ym.year, ym.month, day));
    }

    return cells;
}

export function DateRangePicker({
    startDate,
    endDate,
    minDate,
    onChange,
    onClear,
    months = 2,
    align = 'start',
    className,
}: DateRangePickerProps) {
    const minYearMonth = useMemo<YearMonth>(() => {
        const parsed = parseIsoDate(minDate);

        if (parsed) {
            return { year: parsed.year, month: parsed.month };
        }

        const now = new Date();

        return { year: now.getFullYear(), month: now.getMonth() };
    }, [minDate]);

    const [open, setOpen] = useState(false);
    const [draftStart, setDraftStart] = useState(startDate);
    const [draftEnd, setDraftEnd] = useState(endDate);
    const [hoverDate, setHoverDate] = useState<string | null>(null);
    const [viewMonth, setViewMonth] = useState<YearMonth>(minYearMonth);

    const handleOpenChange = (nextOpen: boolean): void => {
        if (nextOpen) {
            setDraftStart(startDate);
            setDraftEnd(endDate);
            setHoverDate(null);

            const anchor = parseIsoDate(startDate);
            const nextView = anchor
                ? { year: anchor.year, month: anchor.month }
                : minYearMonth;

            setViewMonth(
                compareYearMonth(nextView, minYearMonth) < 0
                    ? minYearMonth
                    : nextView,
            );
        }

        setOpen(nextOpen);
    };

    const secondMonth = useMemo(() => addMonths(viewMonth, 1), [viewMonth]);
    const canGoPrev = compareYearMonth(viewMonth, minYearMonth) > 0;

    const handleDayClick = (dateStr: string): void => {
        if (dateStr < minDate) {
            return;
        }

        if (!draftStart || (draftStart && draftEnd)) {
            setDraftStart(dateStr);
            setDraftEnd('');
            setHoverDate(null);

            return;
        }

        if (dateStr > draftStart) {
            setDraftEnd(dateStr);
            setHoverDate(null);
            onChange(draftStart, dateStr);
            setOpen(false);

            return;
        }

        setDraftStart(dateStr);
        setDraftEnd('');
    };

    const handleClearClick = (): void => {
        setDraftStart('');
        setDraftEnd('');
        setHoverDate(null);
        onClear();
        setOpen(false);
    };

    const hasCommittedRange = Boolean(startDate && endDate);

    const triggerLabel = useMemo(() => {
        if (!hasCommittedRange) {
            return 'Pilih tanggal sewa';
        }

        const startParsed = parseIsoDate(startDate);
        const endParsed = parseIsoDate(endDate);
        const spansYears =
            startParsed && endParsed && startParsed.year !== endParsed.year;

        return `${formatShortDate(startDate, Boolean(spansYears))} – ${formatShortDate(endDate, Boolean(spansYears))}`;
    }, [endDate, hasCommittedRange, startDate]);

    const previewEnd =
        draftStart && !draftEnd && hoverDate && hoverDate > draftStart
            ? hoverDate
            : draftEnd;

    const draftDuration = calculateRentalDays(draftStart, draftEnd);

    const footerStatus = useMemo(() => {
        if (draftStart && draftEnd && draftDuration !== null) {
            return `${formatShortDate(draftStart)} – ${formatShortDate(draftEnd)} (${draftDuration} hari)`;
        }

        if (draftStart && !draftEnd) {
            return `Mulai ${formatShortDate(draftStart)} · pilih tanggal kembali`;
        }

        return 'Pilih tanggal mulai & kembali (min. 1 hari)';
    }, [draftDuration, draftEnd, draftStart]);

    const renderMonth = (ym: YearMonth, extraClassName?: string) => {
        const cells = buildMonthGrid(ym);

        return (
            <div className={cn('flex flex-col gap-2.5', extraClassName)}>
                <p className="text-center text-sm font-semibold tracking-tight text-foreground">
                    {MONTH_NAMES[ym.month]} {ym.year}
                </p>

                <div className="grid grid-cols-7 text-center">
                    {WEEKDAY_LABELS.map((label) => (
                        <span
                            key={label}
                            className="flex h-7 items-center justify-center text-[11px] font-medium text-muted-foreground"
                        >
                            {label}
                        </span>
                    ))}
                </div>

                <div
                    className="grid grid-cols-7 gap-y-1"
                    onMouseLeave={() => setHoverDate(null)}
                >
                    {cells.map((dateStr, index) => {
                        if (!dateStr) {
                            return <span key={`blank-${index}`} />;
                        }

                        const dayNumber = Number(dateStr.slice(8, 10));
                        const isDisabled = dateStr < minDate;
                        const isToday = dateStr === minDate;
                        const isStart = dateStr === draftStart;
                        const isEnd =
                            Boolean(previewEnd) && dateStr === previewEnd;
                        const isInRange =
                            Boolean(draftStart) &&
                            Boolean(previewEnd) &&
                            dateStr > draftStart &&
                            dateStr < previewEnd;
                        const isRangeBand =
                            Boolean(draftStart) &&
                            Boolean(previewEnd) &&
                            draftStart !== previewEnd;

                        return (
                            <div
                                key={dateStr}
                                className={cn(
                                    'relative flex items-center justify-center',
                                    isInRange && 'bg-accent',
                                    isRangeBand &&
                                        isStart &&
                                        'rounded-l-md bg-accent',
                                    isRangeBand &&
                                        isEnd &&
                                        'rounded-r-md bg-accent',
                                )}
                            >
                                <button
                                    type="button"
                                    disabled={isDisabled}
                                    onClick={() => handleDayClick(dateStr)}
                                    onMouseEnter={() => {
                                        if (
                                            !isDisabled &&
                                            draftStart &&
                                            !draftEnd
                                        ) {
                                            setHoverDate(dateStr);
                                        }
                                    }}
                                    aria-label={formatShortDate(dateStr, true)}
                                    aria-pressed={isStart || isEnd}
                                    className={cn(
                                        'flex size-8 items-center justify-center rounded-md text-xs font-medium tabular-nums transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                                        isDisabled
                                            ? 'cursor-not-allowed text-muted-foreground/35'
                                            : 'cursor-pointer',
                                        isStart || isEnd
                                            ? 'bg-primary text-primary-foreground hover:bg-primary/90'
                                            : isInRange
                                              ? 'text-accent-foreground hover:bg-primary/15'
                                              : !isDisabled &&
                                                'text-foreground hover:bg-accent hover:text-accent-foreground',
                                        isToday &&
                                            !isStart &&
                                            !isEnd &&
                                            'ring-1 ring-border ring-inset',
                                    )}
                                >
                                    {dayNumber}
                                </button>
                            </div>
                        );
                    })}
                </div>
            </div>
        );
    };

    return (
        <div className={cn('relative flex items-center', className)}>
            <Popover open={open} onOpenChange={handleOpenChange}>
                <PopoverTrigger
                    render={
                        <button
                            type="button"
                            aria-label="Pilih rentang tanggal sewa"
                            className={cn(
                                'flex h-9 w-full min-w-[215px] cursor-pointer items-center gap-2 rounded-md border border-input bg-transparent px-3 text-sm whitespace-nowrap shadow-xs transition-[color,box-shadow] outline-none focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-input/30 dark:hover:bg-input/50',
                                hasCommittedRange
                                    ? 'pr-8 text-foreground'
                                    : 'text-muted-foreground',
                            )}
                        />
                    }
                >
                    <CalendarIcon
                        aria-hidden="true"
                        className="size-4 shrink-0 text-muted-foreground"
                    />
                    <span className="truncate tabular-nums">
                        {triggerLabel}
                    </span>
                </PopoverTrigger>

                <PopoverContent align={align} className="w-auto gap-0 p-0">
                    <div className="relative p-4">
                        <div className="pointer-events-none absolute inset-x-4 top-3.5 z-10 flex items-center justify-between">
                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                disabled={!canGoPrev}
                                aria-label="Bulan sebelumnya"
                                onClick={() =>
                                    setViewMonth((current) =>
                                        addMonths(current, -1),
                                    )
                                }
                                className="pointer-events-auto"
                            >
                                <ChevronLeftIcon />
                            </Button>

                            <Button
                                type="button"
                                variant="ghost"
                                size="icon-sm"
                                aria-label="Bulan berikutnya"
                                onClick={() =>
                                    setViewMonth((current) =>
                                        addMonths(current, 1),
                                    )
                                }
                                className="pointer-events-auto"
                            >
                                <ChevronRightIcon />
                            </Button>
                        </div>

                        <div
                            className={cn(
                                'grid grid-cols-1 gap-6',
                                months === 2 && 'sm:grid-cols-2',
                            )}
                        >
                            {renderMonth(viewMonth)}
                            {months === 2 &&
                                renderMonth(secondMonth, 'hidden sm:flex')}
                        </div>
                    </div>

                    <Separator />

                    <div className="flex items-center justify-between gap-4 px-4 py-3">
                        <p className="text-xs text-muted-foreground tabular-nums">
                            {footerStatus}
                        </p>

                        {(draftStart || hasCommittedRange) && (
                            <Button
                                type="button"
                                variant="ghost"
                                size="xs"
                                onClick={handleClearClick}
                                className="shrink-0 text-muted-foreground hover:text-foreground"
                            >
                                Hapus
                            </Button>
                        )}
                    </div>
                </PopoverContent>
            </Popover>

            {hasCommittedRange && (
                <Button
                    type="button"
                    variant="ghost"
                    size="icon-xs"
                    aria-label="Hapus tanggal sewa"
                    onClick={handleClearClick}
                    className="absolute top-1/2 right-1.5 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                >
                    <XIcon />
                </Button>
            )}
        </div>
    );
}
