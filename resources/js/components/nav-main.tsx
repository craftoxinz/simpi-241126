import { Link } from '@inertiajs/react';
import {
    SidebarGroup,
    SidebarGroupLabel,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { toUrl } from '@/lib/utils';
import type { NavItem } from '@/types';

export function NavMain({
    label = '',
    items,
}: {
    label?: string;
    items: readonly NavItem[];
}) {
    const { currentUrl, isCurrentUrl } = useCurrentUrl();

    const isItemActive = (href: NavItem['href']): boolean => {
        if (isCurrentUrl(href)) {
            return true;
        }

        const targetPath = toUrl(href).replace(/\/+$/, '');

        return targetPath !== '' && currentUrl.startsWith(`${targetPath}/`);
    };

    return (
        <SidebarGroup className="px-2 py-0">
            {label && <SidebarGroupLabel>{label}</SidebarGroupLabel>}
            <SidebarMenu>
                {items.map((item) => (
                    <SidebarMenuItem key={item.title}>
                        <SidebarMenuButton
                            isActive={isItemActive(item.href)}
                            tooltip={{ children: item.title }}
                            render={
                                <Link href={item.href} prefetch>
                                    {item.icon && <item.icon />}
                                    <span>{item.title}</span>
                                </Link>
                            }
                        ></SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    );
}
