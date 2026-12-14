import type { InertiaLinkProps } from '@inertiajs/react';
import {
    ArrowLeftRight,
    BarChart3,
    Boxes,
    ClipboardList,
    LayoutGrid,
    MessageSquareText,
    Package,
    QrCode,
    ScanLine,
    Store,
    Tags,
    Users,
    Wallet,
} from 'lucide-react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import { home } from '@/routes';
import { dashboard as adminDashboard } from '@/routes/admin';
import { index as categoriesIndex } from '@/routes/categories';
import { index as equipmentIndex } from '@/routes/equipment';
import { index as equipmentUnitsIndex } from '@/routes/equipment-units';
import { print as equipmentUnitsQrPrint } from '@/routes/equipment-units/qr';
import { index as inventoryLogsIndex } from '@/routes/inventory-logs';
import { index as staffIndex } from '@/routes/staff';
import { index as staffBookingsIndex } from '@/routes/staff/bookings';
import { dashboard as cashierDashboard } from '@/routes/staff/cashier';
import { index as staffCustomersIndex } from '@/routes/staff/customers';
import {
    index as staffFinancesIndex,
    report as staffFinancesReport,
} from '@/routes/staff/finances';
import { dashboard as ownerDashboard } from '@/routes/staff/owner';
import { index as staffReviewsIndex } from '@/routes/staff/reviews';
import { index as staffScannerIndex } from '@/routes/staff/scanner';
import { edit as staffStoreSettingsEdit } from '@/routes/staff/store-settings';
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
    customer: catalogIndex(),
};

const navigationGroups: readonly NavGroup[] = [
    {
        label: '',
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
        ],
    },
    {
        label: 'Operasional',
        items: [
            {
                title: 'Pesanan',
                href: staffBookingsIndex(),
                icon: ClipboardList,
                roles: ['admin', 'owner_manager', 'cashier'],
            },
            {
                title: 'Scan QR',
                href: staffScannerIndex(),
                icon: ScanLine,
                roles: ['admin', 'owner_manager', 'cashier'],
            },
            {
                title: 'Pelanggan',
                href: staffCustomersIndex(),
                icon: Users,
                roles: ['admin', 'owner_manager', 'cashier'],
            },
            {
                title: 'Ulasan',
                href: staffReviewsIndex(),
                icon: MessageSquareText,
                roles: ['admin', 'owner_manager'],
            },
        ],
    },
    {
        label: 'Inventaris',
        items: [
            {
                title: 'Daftar Alat',
                href: equipmentIndex(),
                icon: Package,
                roles: ['admin', 'owner_manager', 'warehouse_staff'],
            },
            {
                title: 'Unit Fisik',
                href: equipmentUnitsIndex(),
                icon: Boxes,
                roles: ['admin', 'owner_manager', 'warehouse_staff'],
            },
            {
                title: 'Cetak Label QR',
                href: equipmentUnitsQrPrint(),
                icon: QrCode,
                roles: ['admin', 'owner_manager', 'warehouse_staff'],
            },
            {
                title: 'Kategori Alat',
                href: categoriesIndex(),
                icon: Tags,
                roles: ['admin', 'owner_manager', 'warehouse_staff'],
            },
            {
                title: 'Log Inventaris',
                href: inventoryLogsIndex(),
                icon: ArrowLeftRight,
                roles: ['admin', 'owner_manager', 'warehouse_staff', 'cashier'],
            },
        ],
    },
    {
        label: 'Keuangan',
        items: [
            {
                title: 'Buku Kas',
                href: staffFinancesIndex(),
                icon: Wallet,
                roles: ['admin', 'owner_manager'],
            },
            {
                title: 'Laporan Keuangan',
                href: staffFinancesReport(),
                icon: BarChart3,
                roles: ['admin', 'owner_manager'],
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
            {
                title: 'Pengaturan Toko',
                href: staffStoreSettingsEdit(),
                icon: Store,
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
