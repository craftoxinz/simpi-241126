import { usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';
import AppLayout from '@/layouts/app-layout';
import PublicLayout from '@/layouts/public-layout';
import type { BreadcrumbItem } from '@/types';

export default function SettingsShellLayout({
    breadcrumbs = [],
    children,
}: {
    breadcrumbs?: BreadcrumbItem[];
    children: ReactNode;
}) {
    const { auth } = usePage().props;

    if (auth.user?.role === 'customer') {
        return (
            <PublicLayout>
                <div className="mx-auto w-full max-w-7xl px-6 pt-6 lg:px-10">
                    {children}
                </div>
            </PublicLayout>
        );
    }

    return <AppLayout breadcrumbs={breadcrumbs}>{children}</AppLayout>;
}
