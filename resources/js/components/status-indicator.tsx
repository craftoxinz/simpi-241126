import { cn } from 'cn';
import type { ComponentProps } from 'react';

export type StatusIndicatorTone =
    | 'success'
    | 'warning'
    | 'info'
    | 'danger'
    | 'neutral';

const toneClasses: Record<StatusIndicatorTone, { dot: string; halo: string }> =
    {
        success: {
            dot: 'bg-emerald-500 dark:bg-emerald-400',
            halo: 'bg-emerald-500/15 dark:bg-emerald-400/15',
        },
        warning: {
            dot: 'bg-amber-500 dark:bg-amber-400',
            halo: 'bg-amber-500/15 dark:bg-amber-400/15',
        },
        info: {
            dot: 'bg-sky-500 dark:bg-sky-400',
            halo: 'bg-sky-500/15 dark:bg-sky-400/15',
        },
        danger: {
            dot: 'bg-red-500 dark:bg-red-400',
            halo: 'bg-red-500/15 dark:bg-red-400/15',
        },
        neutral: {
            dot: 'bg-zinc-400 dark:bg-zinc-400',
            halo: 'bg-zinc-500/15 dark:bg-zinc-400/15',
        },
    };

type StatusIndicatorProps = ComponentProps<'span'> & {
    tone?: StatusIndicatorTone;
    halo?: boolean;
    ping?: boolean;
};

export function StatusIndicator({
    tone = 'neutral',
    halo = false,
    ping = false,
    className,
    children,
    ...props
}: StatusIndicatorProps) {
    const { dot, halo: haloClass } = toneClasses[tone];

    return (
        <span
            data-slot="status-indicator"
            className={cn(
                'inline-flex items-center gap-2 text-sm whitespace-nowrap text-foreground',
                className,
            )}
            {...props}
        >
            <span
                aria-hidden="true"
                className={cn(
                    'relative inline-flex size-5 shrink-0 items-center justify-center rounded-full',
                    halo && haloClass,
                )}
            >
                {ping && (
                    <span
                        className={cn(
                            'absolute inline-flex size-2.5 rounded-full opacity-75 motion-safe:animate-ping',
                            dot,
                        )}
                    />
                )}
                <span className={cn('relative size-2 rounded-full', dot)} />
            </span>
            {children}
        </span>
    );
}
