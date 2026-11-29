import { cva, type VariantProps } from 'class-variance-authority';
import type { HTMLAttributes, SVGAttributes } from 'react';
import { cn } from '@/lib/utils';

const brandLogoVariants = cva('inline-flex items-center', {
    variants: {
        size: {
            sm: 'gap-2',
            md: 'gap-2.5',
            lg: 'gap-3',
        },
    },
    defaultVariants: {
        size: 'md',
    },
});

const brandLogoBadgeVariants = cva(
    'flex shrink-0 items-center justify-center',
    {
        variants: {
            variant: {
                default: 'bg-foreground text-background',
                light: 'bg-white text-neutral-950',
                ghost: 'bg-transparent text-foreground',
            },
            size: {
                sm: 'size-8 rounded-lg',
                md: 'size-9 rounded-[10px]',
                lg: 'size-11 rounded-xl',
            },
        },
        defaultVariants: {
            variant: 'default',
            size: 'md',
        },
    },
);

const brandLogoIconVariants = cva('', {
    variants: {
        size: {
            sm: 'size-4',
            md: 'size-5',
            lg: 'size-6',
        },
    },
    defaultVariants: {
        size: 'md',
    },
});

const brandLogoWordmarkVariants = cva('tracking-tight', {
    variants: {
        size: {
            sm: 'text-sm',
            md: 'text-lg',
            lg: 'text-xl',
        },
    },
    defaultVariants: {
        size: 'md',
    },
});

const brandLogoPrimaryTextVariants = cva('font-bold', {
    variants: {
        variant: {
            default: 'text-foreground',
            light: 'text-white',
            ghost: 'text-foreground',
        },
    },
    defaultVariants: {
        variant: 'default',
    },
});

const brandLogoSecondaryTextVariants = cva('font-normal', {
    variants: {
        variant: {
            default: 'text-muted-foreground',
            light: 'text-white/75',
            ghost: 'text-muted-foreground',
        },
    },
    defaultVariants: {
        variant: 'default',
    },
});

export function BrandLogoIcon({
    className,
    ...props
}: SVGAttributes<SVGSVGElement>) {
    return (
        <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.9"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
            className={cn('size-5', className)}
            {...props}
        >
            <path d="M4 18.5 9.2 7.5l2.8 4.5 2.8-4.5L20 18.5Z" />
        </svg>
    );
}

export type BrandLogoProps = HTMLAttributes<HTMLSpanElement> &
    VariantProps<typeof brandLogoBadgeVariants> & {
        showWordmark?: boolean;
        iconContainerClassName?: string;
        iconClassName?: string;
        wordmarkClassName?: string;
    };

export default function BrandLogo({
    variant = 'default',
    size = 'md',
    showWordmark = true,
    className,
    iconContainerClassName,
    iconClassName,
    wordmarkClassName,
    ...props
}: BrandLogoProps) {
    return (
        <span
            data-slot="brand-logo"
            className={cn(brandLogoVariants({ size }), className)}
            {...props}
        >
            <span
                className={cn(
                    brandLogoBadgeVariants({ variant, size }),
                    iconContainerClassName,
                )}
            >
                <BrandLogoIcon
                    className={cn(
                        brandLogoIconVariants({ size }),
                        iconClassName,
                    )}
                />
            </span>

            {showWordmark && (
                <span
                    className={cn(
                        brandLogoWordmarkVariants({ size }),
                        wordmarkClassName,
                    )}
                >
                    <span className={brandLogoPrimaryTextVariants({ variant })}>
                        Buver
                    </span>{' '}
                    <span
                        className={brandLogoSecondaryTextVariants({ variant })}
                    >
                        Adventure
                    </span>
                </span>
            )}
        </span>
    );
}
