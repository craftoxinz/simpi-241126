import { BrandLogoIcon } from '@/components/brand-logo';
import { cn } from '@/lib/utils';

export type QrLabelSize = 'sm' | 'md' | 'lg';

type Props = {
    unitCode: string;
    equipmentName: string;
    categoryName?: string | null;
    qrSvg: string;
    size?: QrLabelSize;
    className?: string;
};

const cardSizeClasses: Record<QrLabelSize, string> = {
    sm: 'gap-2 rounded-md p-2.5',
    md: 'gap-2.5 rounded-lg p-3.5',
    lg: 'gap-3 rounded-xl p-5',
};

const qrBoxSizeClasses: Record<QrLabelSize, string> = {
    sm: 'size-28',
    md: 'size-36',
    lg: 'size-48',
};

const codeSizeClasses: Record<QrLabelSize, string> = {
    sm: 'text-xs',
    md: 'text-sm',
    lg: 'text-base',
};

const nameSizeClasses: Record<QrLabelSize, string> = {
    sm: 'text-[11px] leading-tight',
    md: 'text-xs leading-snug',
    lg: 'text-sm leading-snug',
};

export function UnitQrLabelCard({
    unitCode,
    equipmentName,
    categoryName,
    qrSvg,
    size = 'md',
    className,
}: Props) {
    return (
        <div
            className={cn(
                'flex break-inside-avoid flex-col items-center border border-dashed border-border bg-card text-center text-card-foreground transition-colors print:border-neutral-300 print:bg-white print:text-neutral-950',
                cardSizeClasses[size],
                className,
            )}
        >
            <div className="flex items-center gap-1.5 text-[10px] font-semibold tracking-wider text-muted-foreground uppercase print:text-neutral-500">
                <BrandLogoIcon className="size-3.5 text-foreground print:text-neutral-900" />
                <span>Buver Adventure</span>
            </div>

            <div
                className={cn(
                    'flex shrink-0 items-center justify-center rounded-lg bg-white p-2 ring-1 ring-border/60 dark:ring-white/10 print:rounded-none print:p-0 print:ring-0 [&>svg]:size-full',
                    qrBoxSizeClasses[size],
                )}
                role="img"
                aria-label={`QR-Code untuk unit ${unitCode}`}
                dangerouslySetInnerHTML={{ __html: qrSvg }}
            />

            <div className="flex w-full min-w-0 flex-col items-center gap-0.5">
                <p
                    className={cn(
                        'w-full truncate font-mono font-bold tracking-wide text-foreground print:text-neutral-950',
                        codeSizeClasses[size],
                    )}
                >
                    {unitCode}
                </p>
                <p
                    className={cn(
                        'line-clamp-2 w-full font-medium text-muted-foreground print:text-neutral-700',
                        nameSizeClasses[size],
                    )}
                >
                    {equipmentName}
                </p>
                {size !== 'sm' && categoryName && (
                    <p className="w-full truncate text-[11px] text-muted-foreground/80 print:text-neutral-500">
                        {categoryName}
                    </p>
                )}
            </div>
        </div>
    );
}
