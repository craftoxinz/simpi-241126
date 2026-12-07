import { Link } from '@inertiajs/react';
import { ArrowLeftRight, ArrowUpRight } from 'lucide-react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import InventoryLogController from '@/actions/App/Http/Controllers/InventoryLogController';
import {
    UnitConditionBadge,
    UnitEventBadge,
} from '@/components/equipment/equipment-status-badges';
import type { InventoryLogItem } from '@/components/equipment/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import {
    Table,
    TableBody,
    TableCell,
    TableHead,
    TableHeader,
    TableRow,
} from '@/components/ui/table';
import type { RecentActivitySummary } from '@/components/warehouse-dashboard/types';
import { formatDateTime } from '@/lib/format';

type Props = {
    recentLogs: InventoryLogItem[];
    recentActivitySummary: RecentActivitySummary;
};

export function RecentInventoryLogsSection({
    recentLogs,
    recentActivitySummary,
}: Props) {
    return (
        <div className="flex flex-col gap-4">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-col gap-0.5">
                    <h2 className="text-base font-semibold tracking-tight">
                        Aktivitas Log Inventaris Terbaru
                    </h2>
                    <p className="text-sm text-muted-foreground">
                        {recentActivitySummary.total > 0
                            ? `${recentActivitySummary.total} mutasi dalam 7 hari terakhir (${recentActivitySummary.in} masuk · ${recentActivitySummary.out} keluar · ${recentActivitySummary.status} status · ${recentActivitySummary.audit} audit).`
                            : 'Belum ada mutasi inventaris yang tercatat dalam 7 hari terakhir.'}
                    </p>
                </div>

                <Button
                    variant="ghost"
                    size="sm"
                    nativeButton={false}
                    render={
                        <Link href={InventoryLogController.index()} prefetch />
                    }
                >
                    Lihat Semua Log
                    <ArrowUpRight data-icon="inline-end" />
                </Button>
            </div>

            <div className="overflow-hidden rounded-lg border">
                {recentLogs.length === 0 ? (
                    <Empty className="border-0 py-12">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <ArrowLeftRight />
                            </EmptyMedia>
                            <EmptyTitle>Belum ada riwayat aktivitas</EmptyTitle>
                            <EmptyDescription>
                                Setiap penambahan unit, perawatan, dan pembaruan
                                kondisi akan tampil otomatis di sini.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <Table>
                        <TableHeader className="bg-muted">
                            <TableRow className="hover:bg-muted">
                                <TableHead className="px-4 py-3">
                                    Waktu
                                </TableHead>
                                <TableHead className="px-4 py-3">
                                    Alat &amp; Unit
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
                            {recentLogs.map((log) => (
                                <TableRow key={log.id}>
                                    <TableCell className="px-4 py-3.5 text-sm whitespace-nowrap text-muted-foreground tabular-nums">
                                        {formatDateTime(log.created_at)}
                                    </TableCell>

                                    <TableCell className="px-4 py-3.5">
                                        <div className="flex flex-col gap-1">
                                            {log.equipment_archived ? (
                                                <span className="font-medium">
                                                    {log.equipment_name}
                                                    <span className="ml-1.5 text-xs font-normal text-muted-foreground">
                                                        (Diarsipkan)
                                                    </span>
                                                </span>
                                            ) : (
                                                <Link
                                                    href={EquipmentController.show(
                                                        log.equipment_slug,
                                                    )}
                                                    prefetch
                                                    className="w-fit rounded-sm font-medium underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                                                >
                                                    {log.equipment_name}
                                                </Link>
                                            )}
                                            <div className="flex items-center gap-1.5">
                                                {log.unit_archived ? (
                                                    <>
                                                        <Badge
                                                            variant="secondary"
                                                            className="font-mono text-xs font-medium"
                                                        >
                                                            {log.unit_code}
                                                        </Badge>
                                                        <span className="text-xs text-muted-foreground">
                                                            Diarsipkan
                                                        </span>
                                                    </>
                                                ) : (
                                                    <Badge
                                                        variant="secondary"
                                                        render={
                                                            <Link
                                                                href={EquipmentUnitController.index(
                                                                    {
                                                                        query: {
                                                                            search: log.unit_code,
                                                                        },
                                                                    },
                                                                )}
                                                                prefetch
                                                            />
                                                        }
                                                        className="border-border/70 font-mono text-xs font-medium [a]:hover:border-primary [a]:hover:bg-primary [a]:hover:text-primary-foreground"
                                                    >
                                                        {log.unit_code}
                                                        <ArrowUpRight
                                                            data-icon="inline-end"
                                                            className="opacity-60 transition-opacity group-hover/badge:opacity-100"
                                                        />
                                                    </Badge>
                                                )}
                                            </div>
                                        </div>
                                    </TableCell>

                                    <TableCell className="px-4 py-3.5">
                                        <UnitEventBadge
                                            direction={log.direction}
                                            directionLabel={log.direction_label}
                                            label={log.type_label}
                                        />
                                    </TableCell>

                                    <TableCell className="px-4 py-3.5">
                                        {log.unit_condition &&
                                        log.unit_condition_label ? (
                                            <UnitConditionBadge
                                                condition={log.unit_condition}
                                                label={log.unit_condition_label}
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
        </div>
    );
}
