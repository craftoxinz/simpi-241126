import { Link } from '@inertiajs/react';
import { AlertTriangle, ArrowUpRight, CheckCircle2 } from 'lucide-react';
import EquipmentController from '@/actions/App/Http/Controllers/EquipmentController';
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
    Empty,
    EmptyDescription,
    EmptyHeader,
    EmptyMedia,
    EmptyTitle,
} from '@/components/ui/empty';
import type { LowStockEquipmentItem } from '@/components/warehouse-dashboard/types';
import { resolveCategoryIcon } from '@/lib/category-icons';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';

type Props = {
    lowStockEquipment: LowStockEquipmentItem[];
    totalLowOrOutCount: number;
};

export function LowStockWatchlistCard({
    lowStockEquipment,
    totalLowOrOutCount,
}: Props) {
    return (
        <Card className="lg:col-span-5">
            <CardHeader>
                <CardTitle className="text-base">
                    Pantauan Stok Menipis
                </CardTitle>
                <CardDescription>
                    Alat katalog aktif di bawah ambang aman (Hybrid Buffer 25%
                    armada &amp; ROP 30 hari).
                </CardDescription>
                <CardAction>
                    <Button
                        variant="ghost"
                        size="sm"
                        nativeButton={false}
                        render={
                            <Link
                                href={EquipmentController.index({
                                    query: { status: 'active' },
                                })}
                                prefetch
                            />
                        }
                    >
                        Lihat Katalog
                        <ArrowUpRight data-icon="inline-end" />
                    </Button>
                </CardAction>
            </CardHeader>

            <CardContent>
                {lowStockEquipment.length === 0 ? (
                    <Empty className="border bg-muted/20 py-8">
                        <EmptyHeader>
                            <EmptyMedia variant="icon">
                                <CheckCircle2 />
                            </EmptyMedia>
                            <EmptyTitle className="text-sm">
                                Stok katalog aman
                            </EmptyTitle>
                            <EmptyDescription>
                                Semua alat yang tampil di katalog memiliki unit
                                siap sewa di atas ambang aman.
                            </EmptyDescription>
                        </EmptyHeader>
                    </Empty>
                ) : (
                    <div className="divide-y rounded-lg border">
                        {lowStockEquipment.map((item) => {
                            const CategoryIcon = resolveCategoryIcon(
                                item.category.icon,
                            );
                            const isOut = item.stock_status === 'out_of_stock';
                            const thresholdBasis =
                                item.threshold_source === 'demand'
                                    ? `ROP 30 hari (${item.outflow_30d} keluar)`
                                    : 'Buffer 25% armada';

                            return (
                                <Link
                                    key={item.id}
                                    href={EquipmentController.show(item.slug)}
                                    prefetch
                                    className="flex items-center justify-between gap-3 p-3 transition-colors hover:bg-muted/40"
                                >
                                    <div className="flex min-w-0 items-center gap-3">
                                        <div className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-md border bg-muted/50">
                                            <img
                                                src={
                                                    item.primary_photo_url ??
                                                    equipmentPlaceholder
                                                }
                                                alt={item.name}
                                                className="size-full object-cover"
                                                loading="lazy"
                                                decoding="async"
                                                onError={(event) => {
                                                    if (
                                                        event.currentTarget.getAttribute(
                                                            'src',
                                                        ) !==
                                                        equipmentPlaceholder
                                                    ) {
                                                        event.currentTarget.src =
                                                            equipmentPlaceholder;
                                                    }
                                                }}
                                            />
                                        </div>

                                        <div className="flex min-w-0 flex-col gap-0.5">
                                            <span className="truncate text-sm font-medium text-foreground">
                                                {item.name}
                                            </span>
                                            <span className="flex items-center gap-1 truncate text-xs text-muted-foreground">
                                                {CategoryIcon && (
                                                    <CategoryIcon className="size-3 shrink-0" />
                                                )}
                                                <span className="truncate">
                                                    {item.category.name}
                                                </span>
                                                <span>·</span>
                                                <span className="truncate">
                                                    Batas: {item.threshold} (
                                                    {thresholdBasis})
                                                </span>
                                            </span>
                                        </div>
                                    </div>

                                    <div className="flex shrink-0 flex-col items-end gap-1">
                                        {isOut ? (
                                            <Badge className="bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300">
                                                <AlertTriangle data-icon="inline-start" />
                                                Habis
                                            </Badge>
                                        ) : (
                                            <Badge className="bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                                                <AlertTriangle data-icon="inline-start" />
                                                Menipis
                                            </Badge>
                                        )}
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {item.available_units_count}/
                                            {item.operational_units_count}{' '}
                                            tersedia
                                        </span>
                                    </div>
                                </Link>
                            );
                        })}
                    </div>
                )}

                {totalLowOrOutCount > lowStockEquipment.length && (
                    <div className="mt-3 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span>
                            Menampilkan {lowStockEquipment.length} dari{' '}
                            {totalLowOrOutCount} alat di bawah ambang aman.
                        </span>
                        <Link
                            href={EquipmentController.index({
                                query: { status: 'active' },
                            })}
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
