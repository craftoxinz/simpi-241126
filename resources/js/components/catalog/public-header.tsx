import { Link, router, usePage } from '@inertiajs/react';
import { MenuIcon, ShoppingBagIcon } from 'lucide-react';
import { type MouseEvent, useState, useSyncExternalStore } from 'react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import BrandLogo from '@/components/brand-logo';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import { Separator } from '@/components/ui/separator';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
    SheetTrigger,
} from '@/components/ui/sheet';
import { getHomeHref } from '@/lib/navigation';
import {
    emitHashChange,
    getLocationHashSnapshot,
    getServerLocationHashSnapshot,
    isPlainLeftClick,
    scrollToSection,
    scrollToTop,
    subscribeToLocationHash,
} from '@/lib/scroll';
import { cn } from '@/lib/utils';
import { home, login } from '@/routes';
import { useRentalBag } from './use-rental-bag';

const SECTION_LINKS = [
    { label: 'Tentang', hash: '#tentang' },
    { label: 'Cara Sewa', hash: '#cara-sewa' },
    { label: 'Kontak', hash: '#kontak' },
] as const;

export function PublicHeader() {
    const { auth } = usePage().props;
    const { url } = usePage();
    const { totalUnits, setOpen } = useRentalBag();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const dashboardHref = getHomeHref(auth.user?.role);

    const locationHash = useSyncExternalStore(
        subscribeToLocationHash,
        getLocationHashSnapshot,
        getServerLocationHashSnapshot,
    );

    const pathname = url.split('?')[0].split('#')[0];
    const isHomePage = pathname === '/';
    const activeHash = isHomePage ? locationHash : '';
    const isHomeActive = isHomePage && activeHash === '';
    const isCatalogActive = pathname.startsWith('/katalog');

    const getNavLinkClassName = (isActive: boolean) =>
        cn(
            navigationMenuTriggerStyle(),
            'whitespace-nowrap focus:bg-transparent focus-visible:bg-muted',
            isActive
                ? 'text-foreground'
                : 'text-muted-foreground hover:text-foreground focus-visible:text-foreground',
        );

    const getMobileLinkClassName = (isActive: boolean) =>
        cn(
            'flex items-center rounded-lg px-3 py-2.5 text-sm font-medium transition-colors',
            isActive
                ? 'bg-muted text-foreground'
                : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground',
        );

    const runAfterMobileClose = (action: () => void): void => {
        if (!mobileMenuOpen) {
            action();

            return;
        }

        setMobileMenuOpen(false);
        window.requestAnimationFrame(() => {
            window.requestAnimationFrame(action);
        });
    };

    const handleHomeClick = (event: MouseEvent<Element>) => {
        if (!isHomePage) {
            setMobileMenuOpen(false);

            return;
        }

        if (!isPlainLeftClick(event)) {
            return;
        }

        event.preventDefault();

        if (window.location.hash) {
            window.history.replaceState(
                window.history.state,
                '',
                window.location.pathname + window.location.search,
            );
        }

        emitHashChange();
        runAfterMobileClose(scrollToTop);
    };

    const handleCatalogClick = (event: MouseEvent<Element>) => {
        if (pathname !== catalogIndex().url || window.location.search !== '') {
            setMobileMenuOpen(false);

            return;
        }

        if (!isPlainLeftClick(event)) {
            return;
        }

        event.preventDefault();
        runAfterMobileClose(scrollToTop);
    };

    const handleSectionClick = (
        event: MouseEvent<Element>,
        hash: string,
    ): void => {
        if (!isPlainLeftClick(event)) {
            return;
        }

        event.preventDefault();

        if (isHomePage) {
            if (window.location.hash !== hash) {
                window.history.pushState(window.history.state, '', hash);
            }

            emitHashChange();
            runAfterMobileClose(() => {
                scrollToSection(hash);
            });

            return;
        }

        setMobileMenuOpen(false);
        router.visit(home().url, {
            onSuccess: () => {
                window.history.replaceState(
                    window.history.state,
                    '',
                    `${home().url}${hash}`,
                );
                emitHashChange();
                window.requestAnimationFrame(() => {
                    scrollToSection(hash);
                });
            },
        });
    };

    const renderSectionItem = (label: string, hash: string) => {
        const isActive = isHomePage && activeHash === hash;

        return (
            <NavigationMenuItem key={hash}>
                <NavigationMenuLink
                    href={isHomePage ? hash : `/${hash}`}
                    aria-current={isActive ? 'location' : undefined}
                    onClick={(event) => handleSectionClick(event, hash)}
                    className={getNavLinkClassName(isActive)}
                >
                    {label}
                </NavigationMenuLink>
            </NavigationMenuItem>
        );
    };

    const renderMobileSectionItem = (label: string, hash: string) => {
        const isActive = isHomePage && activeHash === hash;

        return (
            <a
                key={hash}
                href={isHomePage ? hash : `/${hash}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={(event) => handleSectionClick(event, hash)}
                className={getMobileLinkClassName(isActive)}
            >
                {label}
            </a>
        );
    };

    return (
        <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-10">
                <Link
                    href={home()}
                    onClick={handleHomeClick}
                    className="inline-flex w-fit items-center"
                >
                    <BrandLogo />
                </Link>

                <NavigationMenu
                    aria-label="Navigasi utama"
                    className="hidden justify-self-center md:flex"
                >
                    <NavigationMenuList className="gap-1">
                        <NavigationMenuItem>
                            <NavigationMenuLink
                                render={
                                    <Link
                                        href={home()}
                                        onClick={handleHomeClick}
                                    />
                                }
                                aria-current={isHomeActive ? 'page' : undefined}
                                className={getNavLinkClassName(isHomeActive)}
                            >
                                Beranda
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        {renderSectionItem(
                            SECTION_LINKS[0].label,
                            SECTION_LINKS[0].hash,
                        )}

                        {isHomePage ? (
                            renderSectionItem('Katalog', '#katalog')
                        ) : (
                            <NavigationMenuItem>
                                <NavigationMenuLink
                                    render={
                                        <Link
                                            href={catalogIndex()}
                                            prefetch
                                            onClick={handleCatalogClick}
                                        />
                                    }
                                    aria-current={
                                        isCatalogActive ? 'page' : undefined
                                    }
                                    className={getNavLinkClassName(
                                        isCatalogActive,
                                    )}
                                >
                                    Katalog
                                </NavigationMenuLink>
                            </NavigationMenuItem>
                        )}

                        {renderSectionItem(
                            SECTION_LINKS[1].label,
                            SECTION_LINKS[1].hash,
                        )}

                        {renderSectionItem(
                            SECTION_LINKS[2].label,
                            SECTION_LINKS[2].hash,
                        )}
                    </NavigationMenuList>
                </NavigationMenu>

                <div className="flex items-center justify-end gap-2 sm:gap-3">
                    <Button
                        type="button"
                        variant="ghost"
                        size="icon"
                        aria-label={`Buka tas sewa (${totalUnits} unit)`}
                        onClick={() => setOpen(true)}
                        className="relative text-muted-foreground hover:text-foreground"
                    >
                        <ShoppingBagIcon />
                        {totalUnits > 0 && (
                            <span className="absolute -top-0.5 -right-0.5 flex size-4 items-center justify-center rounded-full bg-foreground text-[10px] font-semibold text-background tabular-nums">
                                {totalUnits > 9 ? '9+' : totalUnits}
                            </span>
                        )}
                    </Button>

                    {auth.user ? (
                        <Link
                            href={dashboardHref}
                            className={cn(
                                buttonVariants({ variant: 'ghost' }),
                                'hidden px-3 text-muted-foreground hover:text-foreground sm:inline-flex',
                            )}
                        >
                            Dashboard
                        </Link>
                    ) : (
                        <Link
                            href={login()}
                            className={cn(
                                buttonVariants({ variant: 'ghost' }),
                                'hidden px-3 text-muted-foreground hover:text-foreground sm:inline-flex',
                            )}
                        >
                            Masuk
                        </Link>
                    )}

                    <Link
                        href={catalogIndex()}
                        prefetch
                        className={cn(
                            buttonVariants({ size: 'lg' }),
                            'hidden rounded-xl px-4 text-xs font-semibold sm:inline-flex sm:px-5 sm:text-sm',
                        )}
                    >
                        Mulai Sewa
                    </Link>

                    <Sheet
                        open={mobileMenuOpen}
                        onOpenChange={setMobileMenuOpen}
                    >
                        <SheetTrigger
                            render={
                                <Button
                                    type="button"
                                    variant="ghost"
                                    size="icon"
                                    aria-label="Buka menu navigasi"
                                    className="text-muted-foreground hover:text-foreground md:hidden"
                                />
                            }
                        >
                            <MenuIcon />
                        </SheetTrigger>

                        <SheetContent side="left" className="gap-0">
                            <SheetHeader className="px-5 pt-5 pb-4">
                                <SheetTitle>
                                    <Link
                                        href={home()}
                                        onClick={handleHomeClick}
                                        className="inline-flex w-fit items-center"
                                    >
                                        <BrandLogo size="sm" />
                                    </Link>
                                </SheetTitle>
                                <SheetDescription className="sr-only">
                                    Menu navigasi utama Buver Adventure
                                </SheetDescription>
                            </SheetHeader>

                            <Separator />

                            <nav
                                aria-label="Navigasi seluler"
                                className="flex flex-1 flex-col gap-1 px-4 py-4"
                            >
                                <Link
                                    href={home()}
                                    onClick={handleHomeClick}
                                    aria-current={
                                        isHomeActive ? 'page' : undefined
                                    }
                                    className={getMobileLinkClassName(
                                        isHomeActive,
                                    )}
                                >
                                    Beranda
                                </Link>

                                {renderMobileSectionItem(
                                    SECTION_LINKS[0].label,
                                    SECTION_LINKS[0].hash,
                                )}

                                {isHomePage ? (
                                    renderMobileSectionItem(
                                        'Katalog',
                                        '#katalog',
                                    )
                                ) : (
                                    <Link
                                        href={catalogIndex()}
                                        prefetch
                                        onClick={handleCatalogClick}
                                        aria-current={
                                            isCatalogActive ? 'page' : undefined
                                        }
                                        className={getMobileLinkClassName(
                                            isCatalogActive,
                                        )}
                                    >
                                        Katalog
                                    </Link>
                                )}

                                {renderMobileSectionItem(
                                    SECTION_LINKS[1].label,
                                    SECTION_LINKS[1].hash,
                                )}

                                {renderMobileSectionItem(
                                    SECTION_LINKS[2].label,
                                    SECTION_LINKS[2].hash,
                                )}
                            </nav>

                            <Separator />

                            <SheetFooter className="gap-2.5 px-5 py-5">
                                <Link
                                    href={catalogIndex()}
                                    prefetch
                                    onClick={() => setMobileMenuOpen(false)}
                                    className={cn(
                                        buttonVariants({ size: 'lg' }),
                                        'h-10 w-full rounded-xl font-semibold',
                                    )}
                                >
                                    Mulai Sewa
                                </Link>

                                {auth.user ? (
                                    <Link
                                        href={dashboardHref}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'outline',
                                                size: 'lg',
                                            }),
                                            'h-10 w-full rounded-xl font-medium',
                                        )}
                                    >
                                        Dashboard
                                    </Link>
                                ) : (
                                    <Link
                                        href={login()}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                            buttonVariants({
                                                variant: 'outline',
                                                size: 'lg',
                                            }),
                                            'h-10 w-full rounded-xl font-medium',
                                        )}
                                    >
                                        Masuk
                                    </Link>
                                )}
                            </SheetFooter>
                        </SheetContent>
                    </Sheet>
                </div>
            </div>
        </header>
    );
}
