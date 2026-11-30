import type { InertiaLinkProps } from '@inertiajs/react';
import { LayoutGrid, Users } from 'lucide-react';
import { home } from '@/routes';
import { dashboard as adminDashboard } from '@/routes/admin';
import { dashboard as customerDashboard } from '@/routes/customer';
import { index as staffIndex } from '@/routes/staff';
import { dashboard as cashierDashboard } from '@/routes/staff/cashier';
import { dashboard as ownerDashboard } from '@/routes/staff/owner';
import { dashboard as warehouseDashboard } from '@/routes/staff/warehouse';
import type { NavGroup, NavItem, UserRole } from '@/types';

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

const navigationGroups: readonly NavGroup[] = [
    {
        label: 'Menu Utama',
        items: [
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
        ],
    },
    {
        label: 'Kelola Akun',
        items: [
            {
                title: 'Akun Staf',
                href: staffIndex(),
                icon: Users,
                roles: ['admin', 'owner_manager'],
            },
        ],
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

export function getNavGroups(role?: UserRole | null): NavGroup[] {
    if (!role) {
        return [];
    }

    return navigationGroups
        .map((group) => ({
            ...group,
            items: group.items.filter(
                (item) => !item.roles || item.roles.includes(role),
            ),
        }))
        .filter((group) => group.items.length > 0);
}

export function getMainNavItems(role?: UserRole | null): NavItem[] {
    return getNavGroups(role).flatMap((group) => [...group.items]);
}
