import { cn } from 'cn';
import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Badge } from '@/components/ui/badge';
import {
    Card,
    CardAction,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';

type StatCardGridProps = {
    children: ReactNode;
    className?: string;
};

export function StatCardGrid({ children, className }: StatCardGridProps) {
    return (
        <div className={cn('@container/stats', className)}>
            <div className="grid grid-cols-1 gap-4 *:data-[slot=card]:bg-linear-to-t *:data-[slot=card]:from-primary/5 *:data-[slot=card]:to-card *:data-[slot=card]:shadow-xs @xl/stats:grid-cols-2 @4xl/stats:grid-cols-4 dark:*:data-[slot=card]:bg-card">
                {children}
            </div>
        </div>
    );
}

type StatCardBadge = {
    label: string;
    icon?: LucideIcon;
};

type StatCardProps = {
    label: string;
    value: string | number;
    badge?: StatCardBadge;
    highlight: string;
    highlightIcon?: LucideIcon;
    description: string;
    className?: string;
};

export function StatCard({
    label,
    value,
    badge,
    highlight,
    highlightIcon: HighlightIcon,
    description,
    className,
}: StatCardProps) {
    const BadgeIcon = badge?.icon;

    return (
        <Card className={cn('@container/card', className)}>
            <CardHeader>
                <CardDescription>{label}</CardDescription>
                <CardTitle className="text-2xl font-semibold tabular-nums @[250px]/card:text-3xl">
                    {value}
                </CardTitle>
                {badge && (
                    <CardAction>
                        <Badge variant="outline" className="tabular-nums">
                            {BadgeIcon && (
                                <BadgeIcon data-icon="inline-start" />
                            )}
                            {badge.label}
                        </Badge>
                    </CardAction>
                )}
            </CardHeader>
            <CardFooter className="mt-auto flex-col items-start gap-1.5 text-sm">
                <div className="line-clamp-2 flex items-center gap-2 font-medium">
                    <span>{highlight}</span>
                    {HighlightIcon && (
                        <HighlightIcon
                            aria-hidden="true"
                            className="size-4 shrink-0"
                        />
                    )}
                </div>
                <div className="text-muted-foreground">{description}</div>
            </CardFooter>
        </Card>
    );
}
