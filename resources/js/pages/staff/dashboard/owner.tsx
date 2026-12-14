import { Head, Link, router } from '@inertiajs/react';
import {
    ArrowDownLeftIcon,
    BarChart3Icon,
    ClipboardListIcon,
    GaugeIcon,
    StarIcon,
    WalletIcon,
} from 'lucide-react';
import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from 'recharts';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    type ChartConfig,
    ChartContainer,
    ChartTooltip,
    ChartTooltipContent,
} from '@/components/ui/chart';
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { show as equipmentShow } from '@/routes/equipment';
import { index as equipmentUnitsIndex } from '@/routes/equipment-units';
import { index as staffBookingsIndex } from '@/routes/staff/bookings';
import { report as staffFinancesReport } from '@/routes/staff/finances';
import { dashboard as ownerDashboard } from '@/routes/staff/owner';
import { index as staffReviewsIndex } from '@/routes/staff/reviews';

type PeriodKey = 'this_month' | 'this_quarter' | 'this_year';

interface Props {
    period: {
        key: PeriodKey;
        label: string;
        start_date: string;
        end_date: string;
    };
    metrics: {
        total_income: number;
        total_expense: number;
        net_profit: number;
        profit_margin_percent: number | null;
        bookings_count: number;
        active_bookings_count: number;
        utilization_percent: number;
        rented_units_count: number;
        operational_units_count: number;
    };
    cashflowTrend: Array<{
        month_key: string;
        label: string;
        income: number;
        expense: number;
    }>;
    topEquipment: Array<{
        equipment_id: number;
        name: string;
        slug: string | null;
        times_rented: number;
        revenue_estimate: number;
    }>;
    fleetHealth: {
        available: number;
        rented: number;
        maintenance: number;
        inactive: number;
        total: number;
    };
    reputation: {
        average_rating: number | null;
        total_reviews: number;
    };
}

const PERIOD_TABS: ReadonlyArray<{ key: PeriodKey; label: string }> = [
    { key: 'this_month', label: 'Bulan Ini' },
    { key: 'this_quarter', label: 'Kuartal Ini' },
    { key: 'this_year', label: 'Tahun Ini' },
];

const cashflowChartConfig = {
    income: {
        label: 'Pemasukan',
        color: '#10b981',
    },
    expense: {
        label: 'Pengeluaran',
        color: '#f43f5e',
    },
} satisfies ChartConfig;

function formatCompactRupiah(value: number): string {
    if (value >= 1_000_000) {
        return `${(value / 1_000_000).toFixed(1).replace(/\.0$/, '')} jt`;
    }

    if (value >= 1_000) {
        return `${Math.round(value / 1_000)} rb`;
    }

    return String(value);
}

export default function OwnerDashboard({
    period,
    metrics,
    cashflowTrend,
    topEquipment,
    fleetHealth,
    reputation,
}: Props) {
    function handlePeriodChange(value: string): void {
        const nextPeriod = value as PeriodKey;
        router.get(
            ownerDashboard.url({
                query:
                    nextPeriod === 'this_month' ? {} : { period: nextPeriod },
            }),
            {},
            {
                preserveState: true,
                preserveScroll: true,
                replace: true,
            },
        );
    }

    const fleetBreakdown = [
        {
            label: 'Tersedia',
            count: fleetHealth.available,
            color: 'bg-emerald-500',
        },
        {
            label: 'Sedang Disewa',
            count: fleetHealth.rented,
            color: 'bg-sky-500',
        },
        {
            label: 'Perawatan',
            count: fleetHealth.maintenance,
            color: 'bg-amber-500',
        },
        {
            label: 'Nonaktif',
            count: fleetHealth.inactive,
            color: 'bg-muted-foreground/40',
        },
    ];

    return (
        <>
            <Head title="Dasbor Pemilik" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dasbor Pemilik
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Ringkasan performa bisnis &amp; utilisasi armada —{' '}
                            {period.label}.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Tabs
                            value={period.key}
                            onValueChange={handlePeriodChange}
                        >
                            <TabsList>
                                {PERIOD_TABS.map((tab) => (
                                    <TabsTrigger key={tab.key} value={tab.key}>
                                        {tab.label}
                                    </TabsTrigger>
                                ))}
                            </TabsList>
                        </Tabs>

                        <Button
                            variant="outline"
                            render={<Link href={staffFinancesReport.url()} />}
                            className="gap-1.5"
                        >
                            <BarChart3Icon className="size-4" />
                            Laporan Keuangan
                        </Button>
                    </div>
                </div>

                <div className="grid gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs sm:grid-cols-2 lg:grid-cols-4 dark:*:data-[slot=card]:bg-card">
                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Pendapatan</span>
                                <ArrowDownLeftIcon className="size-4 text-emerald-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {formatRupiah(metrics.total_income)}
                            </div>
                            <div className="mt-2">
                                <Link
                                    href={staffFinancesReport.url()}
                                    className="text-xs text-muted-foreground hover:text-foreground hover:underline"
                                >
                                    Lihat laporan keuangan →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Laba Bersih</span>
                                <WalletIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div
                                className={cn(
                                    'mt-2 text-2xl font-semibold tabular-nums',
                                    metrics.net_profit < 0 && 'text-rose-600',
                                )}
                            >
                                {formatRupiah(metrics.net_profit)}
                            </div>
                            <div className="mt-2 text-xs text-muted-foreground">
                                {metrics.profit_margin_percent !== null
                                    ? `Margin bersih ${metrics.profit_margin_percent.toFixed(1)}%`
                                    : 'Belum ada pemasukan'}
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Pesanan</span>
                                <ClipboardListIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {metrics.bookings_count}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    {metrics.active_bookings_count} sedang
                                    berjalan
                                </span>
                                <Link
                                    href={staffBookingsIndex.url()}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Pesanan →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Utilisasi Armada</span>
                                <GaugeIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {metrics.utilization_percent.toFixed(1)}%
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    {metrics.rented_units_count} /{' '}
                                    {metrics.operational_units_count} unit
                                </span>
                                <Link
                                    href={equipmentUnitsIndex.url()}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Unit →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <Card>
                    <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-2 pb-2">
                        <div>
                            <CardTitle className="text-base">
                                Tren Pemasukan vs Pengeluaran
                            </CardTitle>
                            <CardDescription>
                                Perbandingan arus kas 6 bulan terakhir.
                            </CardDescription>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground">
                            <span className="flex items-center gap-1.5">
                                <span className="size-2.5 rounded-xs bg-emerald-500" />
                                Pemasukan
                            </span>
                            <span className="flex items-center gap-1.5">
                                <span className="size-2.5 rounded-xs bg-rose-500" />
                                Pengeluaran
                            </span>
                        </div>
                    </CardHeader>
                    <CardContent>
                        <ChartContainer
                            config={cashflowChartConfig}
                            className="h-64 w-full"
                        >
                            <BarChart data={cashflowTrend} barGap={6}>
                                <CartesianGrid
                                    vertical={false}
                                    strokeDasharray="3 3"
                                />
                                <XAxis
                                    dataKey="label"
                                    tickLine={false}
                                    axisLine={false}
                                    tickMargin={8}
                                />
                                <YAxis
                                    tickLine={false}
                                    axisLine={false}
                                    width={56}
                                    tickFormatter={formatCompactRupiah}
                                />
                                <ChartTooltip
                                    content={
                                        <ChartTooltipContent
                                            valueFormatter={(v) =>
                                                formatRupiah(v)
                                            }
                                        />
                                    }
                                />
                                <Bar
                                    dataKey="income"
                                    fill="var(--color-income)"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={32}
                                />
                                <Bar
                                    dataKey="expense"
                                    fill="var(--color-expense)"
                                    radius={[4, 4, 0, 0]}
                                    maxBarSize={32}
                                />
                            </BarChart>
                        </ChartContainer>
                    </CardContent>
                </Card>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Alat Terlaris ({period.label})
                            </CardTitle>
                            <CardDescription>
                                5 alat dengan frekuensi penyewaan tertinggi.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {topEquipment.length === 0 ? (
                                <p className="text-sm text-muted-foreground">
                                    Belum ada data penyewaan pada periode ini.
                                </p>
                            ) : (
                                <div className="divide-y">
                                    {topEquipment.map((item, idx) => (
                                        <div
                                            key={item.equipment_id}
                                            className="flex items-center justify-between gap-3 py-2.5 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex min-w-0 items-center gap-3">
                                                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-medium text-muted-foreground tabular-nums">
                                                    {idx + 1}
                                                </span>
                                                <div className="min-w-0">
                                                    {item.slug ? (
                                                        <Link
                                                            href={equipmentShow.url(
                                                                item.slug,
                                                            )}
                                                            className="block truncate text-sm font-medium hover:underline"
                                                        >
                                                            {item.name}
                                                        </Link>
                                                    ) : (
                                                        <span className="block truncate text-sm font-medium">
                                                            {item.name}
                                                        </span>
                                                    )}
                                                    <span className="text-xs text-muted-foreground">
                                                        {item.times_rented} unit
                                                        disewa
                                                    </span>
                                                </div>
                                            </div>
                                            <span className="shrink-0 text-sm font-medium tabular-nums">
                                                {formatRupiah(
                                                    item.revenue_estimate,
                                                )}
                                            </span>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Kesehatan Armada &amp; Reputasi
                            </CardTitle>
                            <CardDescription>
                                Komposisi unit fisik saat ini dan rating
                                penyewa.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-5">
                            <div className="flex flex-col gap-2.5">
                                {fleetBreakdown.map((item) => {
                                    const pct =
                                        fleetHealth.total > 0
                                            ? Math.round(
                                                  (item.count /
                                                      fleetHealth.total) *
                                                      100,
                                              )
                                            : 0;

                                    return (
                                        <div
                                            key={item.label}
                                            className="flex flex-col gap-1"
                                        >
                                            <div className="flex items-center justify-between text-xs">
                                                <span className="text-muted-foreground">
                                                    {item.label}
                                                </span>
                                                <span className="font-medium tabular-nums">
                                                    {item.count} unit ({pct}%)
                                                </span>
                                            </div>
                                            <div className="h-2 w-full overflow-hidden rounded-full bg-muted">
                                                <div
                                                    className={cn(
                                                        'h-full rounded-full',
                                                        item.color,
                                                    )}
                                                    style={{ width: `${pct}%` }}
                                                />
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>

                            <div className="flex items-center justify-between rounded-lg border bg-muted/30 px-4 py-3">
                                <div className="flex items-center gap-2.5">
                                    <StarIcon className="size-5 fill-amber-400 text-amber-400" />
                                    <div>
                                        <div className="text-sm font-semibold tabular-nums">
                                            {reputation.average_rating !== null
                                                ? `${reputation.average_rating.toFixed(1)} / 5.0`
                                                : 'Belum ada ulasan'}
                                        </div>
                                        <div className="text-xs text-muted-foreground">
                                            {reputation.total_reviews} ulasan
                                            publik
                                        </div>
                                    </div>
                                </div>
                                <Link
                                    href={staffReviewsIndex.url()}
                                    className="text-xs font-medium text-muted-foreground hover:text-foreground hover:underline"
                                >
                                    Kelola ulasan →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

OwnerDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dasbor Pemilik',
            href: ownerDashboard.url(),
        },
    ],
};
