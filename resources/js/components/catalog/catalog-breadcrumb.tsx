import { type InertiaLinkProps, Link } from '@inertiajs/react';
import { Fragment } from 'react';
import {
    Breadcrumb,
    BreadcrumbItem,
    BreadcrumbLink,
    BreadcrumbList,
    BreadcrumbPage,
    BreadcrumbSeparator,
} from '@/components/ui/breadcrumb';
import { cn } from '@/lib/utils';

export interface CatalogBreadcrumbItem {
    label: string;
    href?: NonNullable<InertiaLinkProps['href']>;
    onClick?: InertiaLinkProps['onClick'];
}

interface CatalogBreadcrumbProps {
    items: CatalogBreadcrumbItem[];
    className?: string;
}

export function CatalogBreadcrumb({
    items,
    className,
}: CatalogBreadcrumbProps) {
    if (items.length === 0) {
        return null;
    }

    return (
        <Breadcrumb className={className}>
            <BreadcrumbList className="text-xs sm:gap-2">
                {items.map((item, index) => {
                    const isLast = index === items.length - 1;

                    return (
                        <Fragment key={`${item.label}-${index}`}>
                            <BreadcrumbItem>
                                {isLast ? (
                                    <BreadcrumbPage
                                        className={cn(
                                            'font-medium text-foreground',
                                            items.length > 2 &&
                                                'max-w-[200px] truncate sm:max-w-[320px] md:max-w-none',
                                        )}
                                        title={item.label}
                                    >
                                        {item.label}
                                    </BreadcrumbPage>
                                ) : item.href ? (
                                    <BreadcrumbLink
                                        render={
                                            <Link
                                                href={item.href}
                                                prefetch
                                                onClick={item.onClick}
                                            >
                                                {item.label}
                                            </Link>
                                        }
                                    />
                                ) : (
                                    <span>{item.label}</span>
                                )}
                            </BreadcrumbItem>
                            {!isLast && (
                                <BreadcrumbSeparator className="[&>svg]:size-3" />
                            )}
                        </Fragment>
                    );
                })}
            </BreadcrumbList>
        </Breadcrumb>
    );
}
