import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    BarChart3Icon,
    BoxesIcon,
    CheckCircle2Icon,
    ClipboardListIcon,
    MessageSquareTextIcon,
    UsersIcon,
    WalletIcon,
    WrenchIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import { dashboard as adminDashboard } from '@/routes/admin';
import { index as equipmentUnitsIndex } from '@/routes/equipment-units';
import { index as staffIndex } from '@/routes/staff';
import { index as staffBookingsIndex } from '@/routes/staff/bookings';
import {
    index as staffFinancesIndex,
    report as staffFinancesReport,
} from '@/routes/staff/finances';
import { index as staffReviewsIndex } from '@/routes/staff/reviews';

interface AdminAlertItem {
    id: string;
    tone: 'destructive' | 'warning' | 'info';
    category: string;
    title: string;
    description: string;
    href: string;
    action_label: string;
}

interface UserBreakdownItem {
    role: string;
    label: string;
    active: number;
    inactive: number;
    total: number;
}

interface Props {
    metrics: {
        pending_actions_count: number;
        overdue_count: number;
        fleet_issues_count: number;
        maintenance_units_count: number;
        out_of_stock_equipment_count: number;
        monthly_income: number;
        monthly_net_cashflow: number;
        active_staff_count: number;
        inactive_staff_count: number;
        customers_count: number;
    };
    alerts: AdminAlertItem[];
    userBreakdown: UserBreakdownItem[];
}

const toneDotClass: Record<AdminAlertItem['tone'], string> = {
    destructive: 'bg-destructive',
    warning: 'bg-amber-500',
    info: 'bg-sky-500',
};

export default function AdminDashboard({
    metrics,
    alerts,
    userBreakdown,
}: Props) {
    return (
        <>
            <Head title="Dasbor Admin" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                        <h1 className="text-2xl font-semibold tracking-tight">
                            Dasbor Admin
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Supervisi operasional lintas-modul, kesehatan
                            armada, dan ringkasan pengguna sistem.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <Button
                            variant="outline"
                            render={<Link href={staffIndex.url()} />}
                            className="gap-1.5"
                        >
                            <UsersIcon className="size-4" />
                            Akun Staf
                        </Button>
                        <Button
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
                                <span>Perlu Tindak Lanjut</span>
                                <ClipboardListIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {metrics.pending_actions_count}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>{metrics.overdue_count} terlambat</span>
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
                                <span>Armada Bermasalah</span>
                                <WrenchIcon className="size-4 text-amber-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {metrics.fleet_issues_count}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    {metrics.maintenance_units_count} servis ·{' '}
                                    {metrics.out_of_stock_equipment_count} habis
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

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Omzet Bulan Ini</span>
                                <WalletIcon className="size-4 text-emerald-500" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {formatRupiah(metrics.monthly_income)}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>
                                    Bersih{' '}
                                    {formatRupiah(metrics.monthly_net_cashflow)}
                                </span>
                                <Link
                                    href={staffFinancesIndex.url()}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Buku Kas →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardContent className="p-4">
                            <div className="flex items-center justify-between text-xs text-muted-foreground">
                                <span>Akun Aktif</span>
                                <UsersIcon className="size-4 text-muted-foreground" />
                            </div>
                            <div className="mt-2 text-2xl font-semibold tabular-nums">
                                {metrics.active_staff_count}{' '}
                                <span className="text-sm font-normal text-muted-foreground">
                                    staf
                                </span>
                            </div>
                            <div className="mt-2 flex items-center justify-between text-xs text-muted-foreground">
                                <span>{metrics.customers_count} penyewa</span>
                                <Link
                                    href={staffIndex.url()}
                                    className="hover:text-foreground hover:underline"
                                >
                                    Kelola →
                                </Link>
                            </div>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid gap-4 lg:grid-cols-2">
                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="flex items-center gap-2 text-base">
                                <AlertTriangleIcon className="size-4 text-amber-500" />
                                Pusat Peringatan Lintas-Modul
                            </CardTitle>
                            <CardDescription>
                                Item prioritas dari Pesanan, Inventaris, dan
                                Ulasan yang perlu perhatian.
                            </CardDescription>
                        </CardHeader>
                        <CardContent>
                            {alerts.length === 0 ? (
                                <div className="flex items-center gap-3 rounded-lg border bg-muted/30 px-4 py-5 text-sm text-muted-foreground">
                                    <CheckCircle2Icon className="size-5 shrink-0 text-emerald-500" />
                                    <span>
                                        Semua operasional lintas-modul berjalan
                                        normal. Tidak ada peringatan aktif.
                                    </span>
                                </div>
                            ) : (
                                <div className="divide-y">
                                    {alerts.map((alert) => (
                                        <div
                                            key={alert.id}
                                            className="flex items-start justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                        >
                                            <div className="flex min-w-0 items-start gap-2.5">
                                                <span
                                                    className={cn(
                                                        'mt-1.5 size-2 shrink-0 rounded-full',
                                                        toneDotClass[
                                                            alert.tone
                                                        ],
                                                    )}
                                                />
                                                <div className="min-w-0">
                                                    <div className="flex flex-wrap items-center gap-1.5">
                                                        <span className="text-sm font-medium">
                                                            {alert.title}
                                                        </span>
                                                        <Badge
                                                            variant="outline"
                                                            className="h-5 px-1.5 text-[10px] font-normal text-muted-foreground"
                                                        >
                                                            {alert.category}
                                                        </Badge>
                                                    </div>
                                                    <p className="mt-0.5 text-xs text-muted-foreground">
                                                        {alert.description}
                                                    </p>
                                                </div>
                                            </div>
                                            <Button
                                                variant="outline"
                                                size="sm"
                                                render={
                                                    <Link href={alert.href} />
                                                }
                                                className="shrink-0"
                                            >
                                                {alert.action_label}
                                            </Button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-3">
                            <CardTitle className="text-base">
                                Ringkasan Pengguna &amp; Akses Cepat
                            </CardTitle>
                            <CardDescription>
                                Distribusi akun berdasarkan peran pada sistem.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex flex-col gap-5">
                            <div className="divide-y">
                                {userBreakdown.map((item) => (
                                    <div
                                        key={item.role}
                                        className="flex items-center justify-between py-2 text-sm first:pt-0 last:pb-0"
                                    >
                                        <span className="text-muted-foreground">
                                            {item.label}
                                        </span>
                                        <div className="flex items-center gap-2 tabular-nums">
                                            <span className="font-medium">
                                                {item.active} aktif
                                            </span>
                                            {item.inactive > 0 && (
                                                <Badge
                                                    variant="outline"
                                                    className="h-5 px-1.5 text-[11px] font-normal text-muted-foreground"
                                                >
                                                    {item.inactive} nonaktif
                                                </Badge>
                                            )}
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    render={<Link href={staffIndex.url()} />}
                                    className="justify-start gap-2"
                                >
                                    <UsersIcon className="size-3.5" />
                                    Akun Staf
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    render={
                                        <Link href={staffReviewsIndex.url()} />
                                    }
                                    className="justify-start gap-2"
                                >
                                    <MessageSquareTextIcon className="size-3.5" />
                                    Moderasi Ulasan
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    render={
                                        <Link href={staffFinancesIndex.url()} />
                                    }
                                    className="justify-start gap-2"
                                >
                                    <WalletIcon className="size-3.5" />
                                    Buku Kas
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    render={
                                        <Link
                                            href={equipmentUnitsIndex.url()}
                                        />
                                    }
                                    className="justify-start gap-2"
                                >
                                    <BoxesIcon className="size-3.5" />
                                    Unit Fisik
                                </Button>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

AdminDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dasbor Admin',
            href: adminDashboard.url(),
        },
    ],
};
