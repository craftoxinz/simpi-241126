import { Link } from '@inertiajs/react';
import {
    AlertTriangle,
    ArrowUpRight,
    Boxes,
    CheckCircle2,
    Clock,
    Package,
    PackageCheck,
    ShieldCheck,
    Wrench,
} from 'lucide-react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardAction,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    percentageOf,
    type CatalogSummary,
    type RecentActivitySummary,
    type UnitSummary,
} from '@/components/warehouse-dashboard/types';

type Props = {
    unitSummary: UnitSummary;
    catalogSummary: CatalogSummary;
    recentActivitySummary: RecentActivitySummary;
    attentionManageHref: ReturnType<typeof EquipmentUnitController.index>;
};

export function WarehouseKpiCards({
    unitSummary,
    catalogSummary,
    recentActivitySummary,
    attentionManageHref,
}: Props) {
    const hasOperationalUnits = unitSummary.operational > 0;
    const hasActiveCatalog = catalogSummary.active_equipment > 0;
    const readyPercentage = percentageOf(
        unitSummary.available,
        unitSummary.operational,
    );
    const rentedPercentage = percentageOf(
        unitSummary.rented,
        unitSummary.operational,
    );
    const operationalDamagedCount =
        unitSummary.operational_minor_damage +
        unitSummary.operational_major_damage;
    const totalLowOrOutCount =
        catalogSummary.out_of_stock_equipment +
        catalogSummary.low_stock_equipment;
    const healthyCatalogCount = Math.max(
        0,
        catalogSummary.active_equipment - totalLowOrOutCount,
    );
    const healthyCatalogPercentage = percentageOf(
        healthyCatalogCount,
        catalogSummary.active_equipment,
    );

    return (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Link
                href={EquipmentUnitController.index({
                    query: { status: 'available' },
                })}
                prefetch
                className="group block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
                <Card className="@container/card h-full justify-between bg-linear-to-t from-primary/5 to-card shadow-xs transition-shadow group-hover:ring-foreground/25 dark:bg-card">
                    <CardHeader>
                        <CardDescription>Unit Siap Sewa</CardDescription>
                        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                            {unitSummary.available}
                        </CardTitle>
                        <CardAction>
                            <Badge variant="outline">
                                {!hasOperationalUnits ? (
                                    <Boxes data-icon="inline-start" />
                                ) : readyPercentage >= 50 ? (
                                    <CheckCircle2 data-icon="inline-start" />
                                ) : (
                                    <AlertTriangle data-icon="inline-start" />
                                )}
                                {readyPercentage}%
                            </Badge>
                        </CardAction>
                    </CardHeader>
                    <CardFooter className="flex-col items-start gap-1.5 text-sm">
                        <div className="line-clamp-1 flex items-center gap-2 font-medium">
                            {!hasOperationalUnits
                                ? 'Belum ada unit operasional'
                                : readyPercentage >= 50
                                  ? 'Kesiapan armada terjaga'
                                  : 'Ketersediaan perlu dipantau'}
                            {!hasOperationalUnits ? (
                                <Boxes className="size-4 shrink-0" />
                            ) : readyPercentage >= 50 ? (
                                <CheckCircle2 className="size-4 shrink-0" />
                            ) : (
                                <AlertTriangle className="size-4 shrink-0" />
                            )}
                        </div>
                        <div className="text-muted-foreground">
                            Dari {unitSummary.operational} unit operasional
                            {unitSummary.inactive > 0
                                ? ` (${unitSummary.inactive} nonaktif)`
                                : ''}
                        </div>
                    </CardFooter>
                </Card>
            </Link>

            <Link
                href={EquipmentUnitController.index({
                    query: { status: 'rented' },
                })}
                prefetch
                className="group block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
                <Card className="@container/card h-full justify-between bg-linear-to-t from-primary/5 to-card shadow-xs transition-shadow group-hover:ring-foreground/25 dark:bg-card">
                    <CardHeader>
                        <CardDescription>Sedang Disewa</CardDescription>
                        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                            {unitSummary.rented}
                        </CardTitle>
                        <CardAction>
                            <Badge variant="outline">
                                <Clock data-icon="inline-start" />
                                {rentedPercentage}%
                            </Badge>
                        </CardAction>
                    </CardHeader>
                    <CardFooter className="flex-col items-start gap-1.5 text-sm">
                        <div className="line-clamp-1 flex items-center gap-2 font-medium">
                            {unitSummary.rented > 0
                                ? 'Unit aktif di penyewa'
                                : 'Belum ada unit keluar'}
                            <ArrowUpRight className="size-4 shrink-0" />
                        </div>
                        <div className="text-muted-foreground">
                            {recentActivitySummary.out > 0
                                ? `${recentActivitySummary.out} mutasi keluar 7 hari terakhir`
                                : 'Belum ada mutasi keluar 7 hari terakhir'}
                        </div>
                    </CardFooter>
                </Card>
            </Link>

            <Link
                href={attentionManageHref}
                prefetch
                className="group block rounded-xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
            >
                <Card className="@container/card h-full justify-between bg-linear-to-t from-primary/5 to-card shadow-xs transition-shadow group-hover:ring-foreground/25 dark:bg-card">
                    <CardHeader>
                        <CardDescription>Dalam Perawatan</CardDescription>
                        <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                            {unitSummary.maintenance}
                        </CardTitle>
                        <CardAction>
                            <Badge variant="outline">
                                <Wrench data-icon="inline-start" />
                                {unitSummary.needs_attention} atensi
                            </Badge>
                        </CardAction>
                    </CardHeader>
                    <CardFooter className="flex-col items-start gap-1.5 text-sm">
                        <div className="line-clamp-1 flex items-center gap-2 font-medium">
                            {unitSummary.needs_attention > 0
                                ? 'Perlu tindak lanjut gudang'
                                : 'Seluruh armada aktif prima'}
                            {unitSummary.needs_attention > 0 ? (
                                <AlertTriangle className="size-4 shrink-0" />
                            ) : (
                                <ShieldCheck className="size-4 shrink-0" />
                            )}
                        </div>
                        <div className="text-muted-foreground">
                            {operationalDamagedCount > 0
                                ? `${unitSummary.operational_minor_damage} rusak ringan · ${unitSummary.operational_major_damage} rusak berat`
                                : 'Tidak ada catatan kerusakan aktif'}
                        </div>
                    </CardFooter>
                </Card>
            </Link>

            <Card className="@container/card relative h-full justify-between bg-linear-to-t from-primary/5 to-card shadow-xs transition-shadow hover:ring-foreground/25 has-[a:focus-visible]:ring-3 has-[a:focus-visible]:ring-ring/50 dark:bg-card">
                <Link
                    href={EquipmentController.index()}
                    prefetch
                    aria-label="Kelola daftar alat katalog"
                    className="absolute inset-0 rounded-xl focus-visible:outline-none"
                />
                <CardHeader>
                    <CardDescription>Kesiapan Katalog</CardDescription>
                    <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                        {catalogSummary.active_equipment}
                    </CardTitle>
                    <CardAction>
                        <Badge variant="outline">
                            {!hasActiveCatalog ? (
                                <Package data-icon="inline-start" />
                            ) : totalLowOrOutCount > 0 ? (
                                <AlertTriangle data-icon="inline-start" />
                            ) : (
                                <PackageCheck data-icon="inline-start" />
                            )}
                            {healthyCatalogPercentage}%
                        </Badge>
                    </CardAction>
                </CardHeader>
                <CardFooter className="flex-col items-start gap-1.5 text-sm">
                    <div className="line-clamp-1 flex items-center gap-2 font-medium">
                        {!hasActiveCatalog
                            ? 'Belum ada alat aktif di katalog'
                            : totalLowOrOutCount > 0
                              ? `${totalLowOrOutCount} alat perlu perhatian stok`
                              : 'Seluruh stok katalog aman'}
                        {!hasActiveCatalog ? (
                            <Package className="size-4 shrink-0" />
                        ) : totalLowOrOutCount > 0 ? (
                            <AlertTriangle className="size-4 shrink-0" />
                        ) : (
                            <PackageCheck className="size-4 shrink-0" />
                        )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-1.5 text-muted-foreground">
                        <span>
                            {totalLowOrOutCount > 0
                                ? `${catalogSummary.out_of_stock_equipment} habis · ${catalogSummary.low_stock_equipment} menipis`
                                : `Dari ${catalogSummary.total_equipment} alat di katalog`}
                        </span>
                        {catalogSummary.equipment_without_photos > 0 && (
                            <>
                                <span aria-hidden>·</span>
                                <Link
                                    href={EquipmentController.index({
                                        query: {
                                            status: 'active',
                                            photo: 'without_photo',
                                        },
                                    })}
                                    prefetch
                                    className="relative z-10 font-medium text-foreground underline-offset-4 hover:underline"
                                >
                                    {catalogSummary.equipment_without_photos}{' '}
                                    tanpa foto
                                </Link>
                            </>
                        )}
                    </div>
                </CardFooter>
            </Card>
        </div>
    );
}
