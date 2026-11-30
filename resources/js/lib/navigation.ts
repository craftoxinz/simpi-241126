import type { InertiaLinkProps } from '@inertiajs/react';
import { LayoutGrid } from 'lucide-react';
import { home } from '@/routes';
import { dashboard as adminDashboard } from '@/routes/admin';
import { dashboard as customerDashboard } from '@/routes/customer';
import { dashboard as cashierDashboard } from '@/routes/staff/cashier';
import { dashboard as ownerDashboard } from '@/routes/staff/owner';
import { dashboard as warehouseDashboard } from '@/routes/staff/warehouse';
import type { NavItem, UserRole } from '@/types';

const roleHomeRoutes: Record<
    UserRole,
    NonNullable<InertiaLinkProps['href']>
> = {
    admin: adminDashboard(),
    warehouse_staff: warehouseDashboard(),
    cashier: cashierDashboard(),
    owner_manager: ownerDashboard(),
    customer: customerDashboard(),
};

const navigationRegistry: readonly NavItem[] = [
    {
        title: 'Dasbor',
        href: adminDashboard(),
        icon: LayoutGrid,
        roles: ['admin'],
    },
    {
        title: 'Dasbor',
        href: warehouseDashboard(),
        icon: LayoutGrid,
        roles: ['warehouse_staff'],
    },
    {
        title: 'Dasbor',
        href: cashierDashboard(),
        icon: LayoutGrid,
        roles: ['cashier'],
    },
    {
        title: 'Dasbor',
        href: ownerDashboard(),
        icon: LayoutGrid,
        roles: ['owner_manager'],
    },
    {
        title: 'Dasbor',
        href: customerDashboard(),
        icon: LayoutGrid,
        roles: ['customer'],
    },
];

export function getHomeHref(
    role?: UserRole | null,
): NonNullable<InertiaLinkProps['href']> {
    if (!role) {
        return home();
    }

    return roleHomeRoutes[role] ?? home();
}

export function getMainNavItems(role?: UserRole | null): NavItem[] {
    if (!role) {
        return [];
    }

    return navigationRegistry.filter(
        (item) => !item.roles || item.roles.includes(role),
    );
}
