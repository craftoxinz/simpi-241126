import {
    AlertCircleIcon,
    CircleCheckIcon,
    CircleDotIcon,
    CircleXIcon,
    ClockIcon,
    LoaderIcon,
    RotateCcwIcon,
    type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import type {
    BookingPaymentStatusValue,
    BookingStatusValue,
    CancellationRequestStatusValue,
    DownPaymentStatusValue,
} from './types';

interface StatusIconConfig {
    icon: LucideIcon;
    iconClassName: string;
}

const bookingStatusConfig: Record<BookingStatusValue, StatusIconConfig> = {
    pending: {
        icon: LoaderIcon,
        iconClassName: 'text-amber-500',
    },
    accepted: {
        icon: CircleCheckIcon,
        iconClassName: 'text-emerald-500',
    },
    active: {
        icon: CircleDotIcon,
        iconClassName: 'text-sky-500',
    },
    returned: {
        icon: CircleCheckIcon,
        iconClassName: 'text-emerald-500',
    },
    cancel_requested: {
        icon: AlertCircleIcon,
        iconClassName: 'text-orange-500',
    },
    cancelled: {
        icon: CircleXIcon,
        iconClassName: 'text-muted-foreground',
    },
    rejected: {
        icon: CircleXIcon,
        iconClassName: 'text-destructive',
    },
    expired: {
        icon: ClockIcon,
        iconClassName: 'text-muted-foreground',
    },
};

const downPaymentStatusConfig: Record<
    DownPaymentStatusValue,
    StatusIconConfig
> = {
    unpaid: {
        icon: ClockIcon,
        iconClassName: 'text-amber-500',
    },
    pending_verification: {
        icon: LoaderIcon,
        iconClassName: 'text-sky-500',
    },
    confirmed: {
        icon: CircleCheckIcon,
        iconClassName: 'text-emerald-500',
    },
    refunded: {
        icon: RotateCcwIcon,
        iconClassName: 'text-muted-foreground',
    },
    forfeited: {
        icon: CircleXIcon,
        iconClassName: 'text-destructive',
    },
};

const cancellationRequestStatusConfig: Record<
    CancellationRequestStatusValue,
    StatusIconConfig
> = {
    pending: {
        icon: LoaderIcon,
        iconClassName: 'text-orange-500',
    },
    approved: {
        icon: CircleCheckIcon,
        iconClassName: 'text-emerald-500',
    },
    rejected: {
        icon: CircleXIcon,
        iconClassName: 'text-destructive',
    },
};

export function BookingStatusBadge({
    status,
    label,
    className,
}: {
    status: BookingStatusValue;
    label: string;
    className?: string;
}) {
    const { icon: Icon, iconClassName } = bookingStatusConfig[status];

    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 px-2 py-0.5 text-muted-foreground',
                className,
            )}
        >
            <Icon className={cn('size-3.5 shrink-0', iconClassName)} />
            <span>{label}</span>
        </Badge>
    );
}

export function DownPaymentStatusBadge({
    status,
    label,
    className,
}: {
    status: DownPaymentStatusValue;
    label: string;
    className?: string;
}) {
    const { icon: Icon, iconClassName } = downPaymentStatusConfig[status];

    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 px-2 py-0.5 text-muted-foreground',
                className,
            )}
        >
            <Icon className={cn('size-3.5 shrink-0', iconClassName)} />
            <span>{label}</span>
        </Badge>
    );
}

export function PaymentStatusBadge({
    status,
    label,
    className,
}: {
    status: BookingPaymentStatusValue;
    label: string;
    className?: string;
}) {
    const isSettled = status === 'settled';
    const Icon = isSettled ? CircleCheckIcon : ClockIcon;

    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 px-2 py-0.5 text-muted-foreground',
                className,
            )}
        >
            <Icon
                className={cn(
                    'size-3.5 shrink-0',
                    isSettled ? 'text-emerald-500' : 'text-amber-500',
                )}
            />
            <span>{label}</span>
        </Badge>
    );
}

export function CancellationRequestStatusBadge({
    status,
    label,
    className,
}: {
    status: CancellationRequestStatusValue;
    label: string;
    className?: string;
}) {
    const { icon: Icon, iconClassName } =
        cancellationRequestStatusConfig[status];

    return (
        <Badge
            variant="outline"
            className={cn(
                'gap-1.5 px-2 py-0.5 text-muted-foreground',
                className,
            )}
        >
            <Icon className={cn('size-3.5 shrink-0', iconClassName)} />
            <span>{label}</span>
        </Badge>
    );
}
