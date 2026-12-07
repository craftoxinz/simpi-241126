import { Link } from '@inertiajs/react';
import EquipmentUnitController from '@/actions/App/Http/Controllers/EquipmentUnitController';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    percentageOf,
    type UnitSummary,
} from '@/components/warehouse-dashboard/types';

type Props = {
    unitSummary: UnitSummary;
};

export function UnitDistributionCards({ unitSummary }: Props) {
    const statusSegments = [
        {
            key: 'available',
            label: 'Tersedia',
            count: unitSummary.available,
            barClass: 'bg-emerald-500',
            dotClass: 'bg-emerald-500',
            href: EquipmentUnitController.index({
                query: { status: 'available' },
            }),
        },
        {
            key: 'rented',
            label: 'Disewa',
            count: unitSummary.rented,
            barClass: 'bg-sky-500',
            dotClass: 'bg-sky-500',
            href: EquipmentUnitController.index({
                query: { status: 'rented' },
            }),
        },
        {
            key: 'maintenance',
            label: 'Perawatan',
            count: unitSummary.maintenance,
            barClass: 'bg-amber-500',
            dotClass: 'bg-amber-500',
            href: EquipmentUnitController.index({
                query: { status: 'maintenance' },
            }),
        },
        {
            key: 'inactive',
            label: 'Nonaktif',
            count: unitSummary.inactive,
            barClass: 'bg-zinc-400 dark:bg-zinc-600',
            dotClass: 'bg-zinc-400 dark:bg-zinc-600',
            href: EquipmentUnitController.index({
                query: { status: 'inactive' },
            }),
        },
    ];

    const conditionSegments = [
        {
            key: 'good',
            label: 'Baik',
            count: unitSummary.good_condition,
            barClass: 'bg-emerald-500',
            dotClass: 'bg-emerald-500',
            href: EquipmentUnitController.index({
                query: { condition: 'good' },
            }),
        },
        {
            key: 'minor_damage',
            label: 'Rusak Ringan',
            count: unitSummary.minor_damage,
            barClass: 'bg-amber-500',
            dotClass: 'bg-amber-500',
            href: EquipmentUnitController.index({
                query: { condition: 'minor_damage' },
            }),
        },
        {
            key: 'major_damage',
            label: 'Rusak Berat',
            count: unitSummary.major_damage,
            barClass: 'bg-red-500',
            dotClass: 'bg-red-500',
            href: EquipmentUnitController.index({
                query: { condition: 'major_damage' },
            }),
        },
    ];

    return (
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                        Distribusi Status Unit
                    </CardTitle>
                    <CardDescription>
                        Komposisi seluruh {unitSummary.total} unit fisik
                        berdasarkan status operasional.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    <div
                        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                        role="img"
                        aria-label="Distribusi status unit fisik"
                    >
                        {unitSummary.total > 0 &&
                            statusSegments.map((segment) => {
                                if (segment.count === 0) {
                                    return null;
                                }

                                return (
                                    <div
                                        key={segment.key}
                                        className={segment.barClass}
                                        style={{
                                            width: `${(segment.count / unitSummary.total) * 100}%`,
                                        }}
                                        title={`${segment.label}: ${segment.count}`}
                                    />
                                );
                            })}
                    </div>

                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                        {statusSegments.map((segment) => (
                            <Link
                                key={segment.key}
                                href={segment.href}
                                prefetch
                                className="flex flex-col gap-1 rounded-lg border bg-card px-3 py-2 transition-colors hover:bg-muted/50"
                            >
                                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <span
                                        aria-hidden
                                        className={`size-2 rounded-full ${segment.dotClass}`}
                                    />
                                    {segment.label}
                                </span>
                                <span className="text-base font-semibold tabular-nums">
                                    {segment.count}
                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                        (
                                        {percentageOf(
                                            segment.count,
                                            unitSummary.total,
                                        )}
                                        %)
                                    </span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </CardContent>
            </Card>

            <Card>
                <CardHeader className="pb-3">
                    <CardTitle className="text-base">
                        Kondisi Fisik Unit
                    </CardTitle>
                    <CardDescription>
                        Pemetaan kesehatan fisik seluruh {unitSummary.total}{' '}
                        unit fisik terdaftar.
                    </CardDescription>
                </CardHeader>
                <CardContent className="flex flex-col gap-4">
                    <div
                        className="flex h-2.5 w-full overflow-hidden rounded-full bg-muted"
                        role="img"
                        aria-label="Distribusi kondisi fisik unit"
                    >
                        {unitSummary.total > 0 &&
                            conditionSegments.map((segment) => {
                                if (segment.count === 0) {
                                    return null;
                                }

                                return (
                                    <div
                                        key={segment.key}
                                        className={segment.barClass}
                                        style={{
                                            width: `${(segment.count / unitSummary.total) * 100}%`,
                                        }}
                                        title={`${segment.label}: ${segment.count}`}
                                    />
                                );
                            })}
                    </div>

                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                        {conditionSegments.map((segment) => (
                            <Link
                                key={segment.key}
                                href={segment.href}
                                prefetch
                                className="flex flex-col gap-1 rounded-lg border bg-card px-3 py-2 transition-colors hover:bg-muted/50"
                            >
                                <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                    <span
                                        aria-hidden
                                        className={`size-2 rounded-full ${segment.dotClass}`}
                                    />
                                    {segment.label}
                                </span>
                                <span className="text-base font-semibold tabular-nums">
                                    {segment.count}
                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                        (
                                        {percentageOf(
                                            segment.count,
                                            unitSummary.total,
                                        )}
                                        %)
                                    </span>
                                </span>
                            </Link>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
