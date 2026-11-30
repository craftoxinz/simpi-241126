import { cn } from 'cn';
import { Badge } from '@/components/ui/badge';
import type { UserRole } from '@/types';

const roleBadgeClasses: Record<UserRole, string> = {
    admin: 'border-role-admin-border bg-role-admin text-role-admin-foreground',
    owner_manager:
        'border-role-owner-border bg-role-owner text-role-owner-foreground',
    cashier:
        'border-role-cashier-border bg-role-cashier text-role-cashier-foreground',
    warehouse_staff:
        'border-role-warehouse-border bg-role-warehouse text-role-warehouse-foreground',
    customer:
        'border-role-customer-border bg-role-customer text-role-customer-foreground',
};

type RoleBadgeProps = {
    role: UserRole;
    label: string;
    className?: string;
};

export function RoleBadge({ role, label, className }: RoleBadgeProps) {
    return (
        <Badge
            variant="outline"
            className={cn('px-2.5', roleBadgeClasses[role], className)}
        >
            {label}
        </Badge>
    );
}
