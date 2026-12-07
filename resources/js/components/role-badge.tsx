import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import type { UserRole } from '@/types';

const roleBadgeClasses: Record<UserRole, string> = {
    admin: 'bg-rose-100 text-rose-900 dark:bg-rose-900/75 dark:text-rose-100',
    owner_manager:
        'bg-amber-100 text-amber-900 dark:bg-yellow-900/75 dark:text-amber-100',
    cashier:
        'bg-orange-100 text-orange-900 dark:bg-orange-900/75 dark:text-orange-100',
    warehouse_staff:
        'bg-stone-200/80 text-stone-800 dark:bg-stone-700/80 dark:text-stone-100',
    customer: 'bg-zinc-100 text-zinc-700 dark:bg-zinc-800 dark:text-zinc-200',
};

type RoleBadgeProps = {
    role: UserRole;
    label: string;
    className?: string;
};

export function RoleBadge({ role, label, className }: RoleBadgeProps) {
    return (
        <Badge className={cn('px-2.5', roleBadgeClasses[role], className)}>
            {label}
        </Badge>
    );
}
