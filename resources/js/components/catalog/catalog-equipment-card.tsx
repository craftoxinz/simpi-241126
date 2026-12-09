import { Link } from '@inertiajs/react';
import { show as catalogShow } from '@/actions/App/Http/Controllers/CatalogController';
import ProgressiveImage from '@/components/progressive-image';
import { formatRupiah } from '@/lib/format';
import { cn } from '@/lib/utils';
import equipmentPlaceholder from '../../../images/equipment-placeholder.svg';
import type { CatalogEquipmentCardItem } from './types';

interface CatalogEquipmentCardProps {
    equipment: CatalogEquipmentCardItem;
    startDate?: string;
    endDate?: string;
    className?: string;
}

export function CatalogEquipmentCard({
    equipment,
    startDate,
    endDate,
    className,
}: CatalogEquipmentCardProps) {
    const isSoldOut = equipment.available_units <= 0;
    const hasDates = Boolean(startDate && endDate);

    const query: Record<string, string> = {};
    if (startDate && endDate) {
        query.start_date = startDate;
        query.end_date = endDate;
    }

    const href = catalogShow.url(equipment.slug, {
        query: Object.keys(query).length > 0 ? query : undefined,
    });

    const subtitle = equipment.capacity
        ? `${equipment.category.name} · ${equipment.capacity}`
        : equipment.category.name;

    return (
        <Link
            href={href}
            prefetch
            className={cn('group flex flex-col gap-3 outline-none', className)}
        >
            <div className="relative aspect-4/5 w-full overflow-hidden rounded-xl bg-muted">
                <ProgressiveImage
                    src={equipment.primary_photo_url ?? equipmentPlaceholder}
                    placeholder={equipment.primary_photo_placeholder}
                    alt={equipment.name}
                    loading="lazy"
                    containerClassName={cn(
                        'transition-transform duration-700 ease-out will-change-transform group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100',
                        isSoldOut && 'opacity-75',
                    )}
                />

                {isSoldOut && (
                    <span className="absolute top-3 left-3 inline-flex items-center rounded-full bg-neutral-900/85 px-3 py-1 text-xs font-medium text-white backdrop-blur-xs">
                        Habis
                    </span>
                )}
            </div>

            <div className="flex flex-col gap-1">
                <h3 className="truncate text-[15px] font-semibold tracking-tight text-foreground underline-offset-4 group-hover:underline">
                    {equipment.name}
                </h3>

                <p className="truncate text-sm text-muted-foreground">
                    {subtitle}
                </p>

                <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                    <span
                        aria-hidden="true"
                        className={cn(
                            'size-1.5 shrink-0 rounded-full',
                            isSoldOut
                                ? 'bg-muted-foreground/50'
                                : 'bg-emerald-500',
                        )}
                    />
                    <span className="truncate">
                        {isSoldOut
                            ? hasDates
                                ? 'Habis untuk tanggal ini'
                                : 'Stok sementara habis'
                            : `Tersedia ${equipment.available_units} unit · ${equipment.condition_summary}`}
                    </span>
                </div>

                <p className="pt-1 text-[15px] font-semibold text-foreground tabular-nums">
                    {formatRupiah(equipment.price_per_day)}
                    <span className="text-xs font-normal text-muted-foreground">
                        /hari
                    </span>
                </p>
            </div>
        </Link>
    );
}
