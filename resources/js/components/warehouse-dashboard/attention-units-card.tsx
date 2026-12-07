import { Link } from '@inertiajs/react';
import {
    ArrowUpRight,
    CheckCircle2,
    CircleOff,
    EllipsisVertical,
    Eye,
    History,
    ShieldCheck,
    Wrench,
} from 'lucide-react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import InventoryLogController from '@/actions/App/Http/Controllers/InventoryLogController';
import {
    UnitConditionBadge,
    UnitStatusIndicator,
} from '@/components/equipment/equipment-status-badges';
import type { ManualUnitMovementType } from '@/components/equipment/types';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import type { AttentionUnitItem } from '@/components/warehouse-dashboard/types';

type Props = {
    attentionUnits: AttentionUnitItem[];
    totalNeedsAttention: number;
    attentionManageHref: ReturnType<typeof EquipmentUnitController.index>;
    onSelectMovement: (
        unit: AttentionUnitItem,
        actionType: ManualUnitMovementType,
    ) => void;
};

export function AttentionUnitsCard({
    attentionUnits,
    totalNeedsAttention,
    attentionManageHref,
    onSelectMovement,
}: Props) {
    return (
        <Card className="lg:col-span-7">
            <CardHeader>
                <CardTitle className="text-base">
                    Unit Perlu Perhatian
                </CardTitle>
                <CardDescription>
                    Unit operasional dalam perawatan atau memiliki catatan
                    kerusakan yang perlu ditindaklanjuti.
                </CardDescription>
                <CardAction>
                    <Button
                        variant="ghost"
                        size="sm"
                        nativeButton={false}
                        render={<Link href={attentionManageHref} prefetch />}
                    >
                        Kelola Unit
                        <ArrowUpRight data-icon="inline-end" />
                    </Button>
                </CardAction>
            </CardHeader>

            <CardContent>
                {attentionUnits.length === 0 ? (
                    <Empty className="border bg-muted/20 py-8">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <ShieldCheck />
                            </EmptyMedia>
                            <EmptyTitle className="text-sm">
                                Tidak ada unit bermasalah
                            </EmptyTitle>
                            <EmptyDescription>
                                Seluruh unit operasional dalam kondisi baik dan
                                tidak ada antrean perawatan saat ini.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="divide-y rounded-lg border">
                        {attentionUnits.map((unit) => (
                            <div
                                key={unit.id}
                                className="flex flex-col gap-2.5 p-3.5 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between"
                            >
                                <div className="flex min-w-0 flex-col gap-1">
                                    <div className="flex flex-wrap items-center gap-2">
                                        <Badge
                                            variant="secondary"
                                            render={
                                                <Link
                                                    href={EquipmentUnitController.index(
                                                        {
                                                            query: {
                                                                search: unit.unit_code,
                                                            },
                                                        },
                                                    )}
                                                    prefetch
                                                />
                                            }
                                            className="border-border/70 font-mono text-xs font-medium [a]:hover:border-primary [a]:hover:bg-primary [a]:hover:text-primary-foreground"
                                        >
                                            {unit.unit_code}
                                            <ArrowUpRight
                                                data-icon="inline-end"
                                                className="opacity-60 transition-opacity group-hover/badge:opacity-100"
                                            />
                                        </Badge>
                                        <Link
                                            href={EquipmentController.show(
                                                unit.equipment_slug,
                                            )}
                                            prefetch
                                            className="truncate rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
                                        >
                                            {unit.equipment_name}
                                        </Link>
                                    </div>

                                    {unit.notes && (
                                        <p className="truncate text-xs text-muted-foreground">
                                            {unit.notes}
                                        </p>
                                    )}
                                </div>

                                <div className="flex shrink-0 flex-wrap items-center gap-2">
                                    <UnitStatusIndicator
                                        status={unit.status}
                                        label={unit.status_label}
                                    />
                                    <UnitConditionBadge
                                        condition={unit.unit_condition}
                                        label={unit.unit_condition_label}
                                    />
                                    <DropdownMenu>
                                        <DropdownMenuTrigger
                                            render={
                                                <Button
                                                    variant="ghost"
                                                    size="icon-sm"
                                                    className="text-muted-foreground data-open:bg-muted"
                                                />
                                            }
                                        >
                                            <EllipsisVertical />
                                            <span className="sr-only">
                                                Buka menu aksi untuk{' '}
                                                {unit.unit_code}
                                            </span>
                                        </DropdownMenuTrigger>
                                        <DropdownMenuContent
                                            align="end"
                                            className="w-auto"
                                        >
                                            {(unit.status === 'available' ||
                                                unit.status ===
                                                    'maintenance') && (
                                                <>
                                                    <DropdownMenuGroup>
                                                        {unit.status ===
                                                        'available' ? (
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    onSelectMovement(
                                                                        unit,
                                                                        'maintenance_out',
                                                                    )
                                                                }
                                                            >
                                                                <Wrench />
                                                                Kirim Servis
                                                            </DropdownMenuItem>
                                                        ) : (
                                                            <DropdownMenuItem
                                                                onClick={() =>
                                                                    onSelectMovement(
                                                                        unit,
                                                                        'maintenance_in',
                                                                    )
                                                                }
                                                            >
                                                                <CheckCircle2 />
                                                                Selesai Servis
                                                            </DropdownMenuItem>
                                                        )}
                                                        <DropdownMenuItem
                                                            onClick={() =>
                                                                onSelectMovement(
                                                                    unit,
                                                                    'deactivated',
                                                                )
                                                            }
                                                        >
                                                            <CircleOff />
                                                            Nonaktifkan
                                                        </DropdownMenuItem>
                                                    </DropdownMenuGroup>
                                                    <DropdownMenuSeparator />
                                                </>
                                            )}
                                            <DropdownMenuGroup>
                                                <DropdownMenuItem
                                                    render={
                                                        <Link
                                                            href={EquipmentController.show(
                                                                unit.equipment_slug,
                                                            )}
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    <Eye />
                                                    Lihat Alat
                                                </DropdownMenuItem>
                                                <DropdownMenuItem
                                                    render={
                                                        <Link
                                                            href={InventoryLogController.index(
                                                                {
                                                                    query: {
                                                                        equipment_id:
                                                                            unit.equipment_id,
                                                                        search: unit.unit_code,
                                                                    },
                                                                },
                                                            )}
                                                            prefetch
                                                        />
                                                    }
                                                >
                                                    <History />
                                                    Lihat Riwayat
                                                </DropdownMenuItem>
                                            </DropdownMenuGroup>
                                        </DropdownMenuContent>
                                    </DropdownMenu>
                                </div>
                            </div>
                        ))}
                    </div>
                )}

                {totalNeedsAttention > attentionUnits.length && (
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                            Menampilkan {attentionUnits.length} dari{' '}
                            {totalNeedsAttention} unit perlu perhatian.
                        </span>
                        <Link
                            href={attentionManageHref}
                            prefetch
                            className="font-medium text-foreground underline-offset-4 hover:underline"
                        >
                            Lihat semua
                        </Link>
                    </div>
                )}
            </CardContent>
        </Card>
    );
}
