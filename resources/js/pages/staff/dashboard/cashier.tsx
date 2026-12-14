import { Head, Link } from '@inertiajs/react';
import {
    AlertTriangleIcon,
    CalendarCheckIcon,
    CheckCircle2Icon,
    ClipboardListIcon,
    ClockIcon,
    ScanLineIcon,
    TentIcon,
    XCircleIcon,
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
import { cn } from '@/lib/utils';
import {
    index as staffBookingsIndex,
    show as staffBookingShow,
} from '@/routes/staff/bookings';
import { dashboard } from '@/routes/staff/cashier';
import { index as staffScannerIndex } from '@/routes/staff/scanner';

interface ActionQueueItem {
    id: number;
    invoice_no: string;
    customer_name: string;
    reason_label: string;
    action_label: string;
    action_type: 'detail' | 'return_scan';
    tone: 'destructive' | 'warning' | 'info';
}

interface TodayPickupItem {
    id: number;
    invoice_no: string;
    customer_name: string;
    total_units: number;
    has_collateral: boolean;
}

interface TodayReturnItem {
    id: number;
    invoice_no: string;
    customer_name: string;
    total_units: number;
}

interface Props {
    metrics: {
        pending_count: number;
        cancel_requested_count: number;
        accepted_count: number;
        active_count: number;
        overdue_count: number;
        pickups_today_count: number;
        returns_today_count: number;
        rented_units_count: number;
    };
    actionQueue: ActionQueueItem[];
    todaySchedule: {
        pickups: TodayPickupItem[];
        returns: TodayReturnItem[];
    };
}

const toneDotClass: Record<ActionQueueItem['tone'], string> = {
    destructive: 'bg-destructive',
    warning: 'bg-amber-500',
    info: 'bg-sky-500',
};

export default function CashierDashboard({
    metrics,
    actionQueue,
    todaySchedule,
}: Props) {
    const hasTodaySchedule =
        todaySchedule.pickups.length > 0 || todaySchedule.returns.length > 0;

    return (
        <>
            <Head title="Dasbor Kasir" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-col gap-1">
                        <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                            Dasbor Kasir
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            Antrean tindakan prioritas dan jadwal konter hari
                            ini.
                        </p>
                    </div>

                    <div className="flex items-center gap-2">
                        <Button
                            variant="outline"
                            size="sm"
                            nativeButton={false}
                            render={
                                <Link href={staffBookingsIndex()} prefetch />
                            }
                        >
                            <ClipboardListIcon data-icon="inline-start" />
                            Semua Pesanan
                        </Button>
                        <Button
                            size="sm"
                            nativeButton={false}
                            render={
                                <Link href={staffScannerIndex()} prefetch />
                            }
                        >
                            <ScanLineIcon data-icon="inline-start" />
                            Scan QR
                        </Button>
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4 *:data-[slot=card]:bg-gradient-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs lg:grid-cols-4 dark:*:data-[slot=card]:bg-card">
                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Menunggu Verifikasi DP
                                </span>
                                <ClockIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {metrics.pending_count}
                            </span>
                            <Link
                                href={staffBookingsIndex.url({
                                    query: { status: 'pending' },
                                })}
                                className="w-fit text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
                            >
                                Lihat pesanan
                            </Link>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Pengajuan Pembatalan
                                </span>
                                <XCircleIcon className="size-4 shrink-0" />
                            </div>
                            <span className="text-2xl font-semibold text-foreground tabular-nums">
                                {metrics.cancel_requested_count}
                            </span>
                            <Link
                                href={staffBookingsIndex.url({
                                    query: { status: 'cancel_requested' },
                                })}
                                className="w-fit text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
                            >
                                Tinjau pengajuan
                            </Link>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Sewa Aktif
                                </span>
                                <TentIcon className="size-4 shrink-0" />
                            </div>
                            <div className="flex items-baseline gap-2">
                                <span className="text-2xl font-semibold text-foreground tabular-nums">
                                    {metrics.active_count}
                                </span>
                                <span className="text-xs text-muted-foreground tabular-nums">
                                    {metrics.rented_units_count} unit keluar
                                </span>
                            </div>
                            <Link
                                href={staffBookingsIndex.url({
                                    query: { status: 'active' },
                                })}
                                className="w-fit text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
                            >
                                Lihat sewa aktif
                            </Link>
                        </CardContent>
                    </Card>

                    <Card size="sm">
                        <CardContent className="flex flex-col gap-2">
                            <div className="flex items-center justify-between text-muted-foreground">
                                <span className="text-xs font-medium">
                                    Sewa Terlambat
                                </span>
                                <AlertTriangleIcon className="size-4 shrink-0" />
                            </div>
                            <span
                                className={
                                    metrics.overdue_count > 0
                                        ? 'text-2xl font-semibold text-destructive tabular-nums'
                                        : 'text-2xl font-semibold text-foreground tabular-nums'
                                }
                            >
                                {metrics.overdue_count}
                            </span>
                            <Link
                                href={staffBookingsIndex.url({
                                    query: { status: 'overdue' },
                                })}
                                className="w-fit text-xs font-medium text-muted-foreground transition-colors hover:text-foreground hover:underline"
                            >
                                Cek keterlambatan
                            </Link>
                        </CardContent>
                    </Card>
                </div>

                <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-2">
                    {/* Panel Kiri: Perlu Tindakan Segera */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                                <CardTitle className="text-base">
                                    Perlu Tindakan Segera
                                </CardTitle>
                                <CardDescription>
                                    Pesanan yang menunggu verifikasi, keputusan,
                                    atau penyelesaian kasir.
                                </CardDescription>
                            </div>
                            {actionQueue.length > 0 && (
                                <Badge
                                    variant="secondary"
                                    className="tabular-nums"
                                >
                                    {actionQueue.length}
                                </Badge>
                            )}
                        </CardHeader>

                        <CardContent>
                            {actionQueue.length === 0 ? (
                                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
                                    <CheckCircle2Icon className="size-6 text-emerald-500" />
                                    <p className="text-sm font-medium text-foreground">
                                        Semua antrean sudah beres
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Tidak ada verifikasi DP, pembatalan,
                                        atau keterlambatan yang tertunda.
                                    </p>
                                </div>
                            ) : (
                                <div className="flex flex-col divide-y divide-border">
                                    {actionQueue.map((item) => {
                                        const href =
                                            item.action_type === 'return_scan'
                                                ? staffScannerIndex.url({
                                                      query: { mode: 'return' },
                                                  })
                                                : staffBookingShow(
                                                      item.invoice_no,
                                                  );

                                        return (
                                            <div
                                                key={`${item.id}-${item.action_label}`}
                                                className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                                            >
                                                <div className="flex min-w-0 items-start gap-2.5">
                                                    <span
                                                        className={cn(
                                                            'mt-1.5 size-2 shrink-0 rounded-full',
                                                            toneDotClass[
                                                                item.tone
                                                            ],
                                                        )}
                                                    />
                                                    <div className="flex min-w-0 flex-col">
                                                        <span className="truncate text-sm font-medium text-foreground">
                                                            <span className="font-mono">
                                                                {
                                                                    item.invoice_no
                                                                }
                                                            </span>{' '}
                                                            ·{' '}
                                                            {item.customer_name}
                                                        </span>
                                                        <span className="text-xs text-muted-foreground">
                                                            {item.reason_label}
                                                        </span>
                                                    </div>
                                                </div>

                                                <Button
                                                    variant="outline"
                                                    size="sm"
                                                    nativeButton={false}
                                                    className="shrink-0"
                                                    render={
                                                        <Link
                                                            href={href}
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    {item.action_label}
                                                </Button>
                                            </div>
                                        );
                                    })}
                                </div>
                            )}
                        </CardContent>
                    </Card>

                    {/* Panel Kanan: Jadwal Konter Hari Ini */}
                    <Card>
                        <CardHeader className="flex flex-row items-center justify-between gap-2">
                            <div className="flex flex-col gap-0.5">
                                <CardTitle className="text-base">
                                    Jadwal Konter Hari Ini
                                </CardTitle>
                                <CardDescription>
                                    Pengambilan dan pengembalian yang terjadwal
                                    hari ini.
                                </CardDescription>
                            </div>
                            <Badge variant="outline" className="tabular-nums">
                                {todaySchedule.pickups.length} ambil ·{' '}
                                {todaySchedule.returns.length} kembali
                            </Badge>
                        </CardHeader>

                        <CardContent className="flex flex-col gap-5">
                            {!hasTodaySchedule ? (
                                <div className="flex flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-border py-10 text-center">
                                    <CalendarCheckIcon className="size-6 text-muted-foreground" />
                                    <p className="text-sm font-medium text-foreground">
                                        Belum ada jadwal hari ini
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        Pengambilan dan pengembalian hari ini
                                        akan muncul di sini.
                                    </p>
                                </div>
                            ) : (
                                <>
                                    {todaySchedule.pickups.length > 0 && (
                                        <div className="flex flex-col gap-2">
                                            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                                Pengambilan Hari Ini
                                            </span>
                                            <div className="flex flex-col divide-y divide-border rounded-lg border border-border px-3">
                                                {todaySchedule.pickups.map(
                                                    (pickup) => (
                                                        <div
                                                            key={pickup.id}
                                                            className="flex items-center justify-between gap-3 py-2.5"
                                                        >
                                                            <div className="flex min-w-0 flex-col">
                                                                <span className="truncate text-sm font-medium text-foreground">
                                                                    <span className="font-mono">
                                                                        {
                                                                            pickup.invoice_no
                                                                        }
                                                                    </span>{' '}
                                                                    ·{' '}
                                                                    {
                                                                        pickup.customer_name
                                                                    }
                                                                </span>
                                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                                    {
                                                                        pickup.total_units
                                                                    }{' '}
                                                                    unit ·{' '}
                                                                    {pickup.has_collateral
                                                                        ? 'KTP diterima'
                                                                        : 'Belum serah KTP'}
                                                                </span>
                                                            </div>

                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                nativeButton={
                                                                    false
                                                                }
                                                                className="shrink-0"
                                                                render={
                                                                    <Link
                                                                        href={
                                                                            pickup.has_collateral
                                                                                ? staffScannerIndex.url(
                                                                                      {
                                                                                          query: {
                                                                                              mode: 'handover',
                                                                                              booking:
                                                                                                  pickup.invoice_no,
                                                                                          },
                                                                                      },
                                                                                  )
                                                                                : staffBookingShow(
                                                                                      pickup.invoice_no,
                                                                                  )
                                                                        }
                                                                        prefetch
                                                                    />
                                                                }
                                                            >
                                                                {pickup.has_collateral
                                                                    ? 'Scan Keluar'
                                                                    : 'Catat KTP'}
                                                            </Button>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    )}

                                    {todaySchedule.returns.length > 0 && (
                                        <div className="flex flex-col gap-2">
                                            <span className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                                                Pengembalian Hari Ini
                                            </span>
                                            <div className="flex flex-col divide-y divide-border rounded-lg border border-border px-3">
                                                {todaySchedule.returns.map(
                                                    (item) => (
                                                        <div
                                                            key={item.id}
                                                            className="flex items-center justify-between gap-3 py-2.5"
                                                        >
                                                            <div className="flex min-w-0 flex-col">
                                                                <span className="truncate text-sm font-medium text-foreground">
                                                                    <span className="font-mono">
                                                                        {
                                                                            item.invoice_no
                                                                        }
                                                                    </span>{' '}
                                                                    ·{' '}
                                                                    {
                                                                        item.customer_name
                                                                    }
                                                                </span>
                                                                <span className="text-xs text-muted-foreground tabular-nums">
                                                                    {
                                                                        item.total_units
                                                                    }{' '}
                                                                    unit sedang
                                                                    disewa
                                                                </span>
                                                            </div>

                                                            <Button
                                                                variant="outline"
                                                                size="sm"
                                                                nativeButton={
                                                                    false
                                                                }
                                                                className="shrink-0"
                                                                render={
                                                                    <Link
                                                                        href={staffScannerIndex.url(
                                                                            {
                                                                                query: {
                                                                                    mode: 'return',
                                                                                },
                                                                            },
                                                                        )}
                                                                        prefetch
                                                                    />
                                                                }
                                                            >
                                                                Scan Kembali
                                                            </Button>
                                                        </div>
                                                    ),
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </>
                            )}
                        </CardContent>
                    </Card>
                </div>
            </div>
        </>
    );
}

CashierDashboard.layout = {
    breadcrumbs: [
        {
            title: 'Dasbor Kasir',
            href: dashboard(),
        },
    ],
};
