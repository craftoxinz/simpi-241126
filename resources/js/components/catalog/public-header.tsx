import { Link, router, usePage } from '@inertiajs/react';
import {
    ChevronDownIcon,
    LogOutIcon,
    MenuIcon,
    ReceiptTextIcon,
    SettingsIcon,
    ShoppingBagIcon,
    UserRoundIcon,
} from 'lucide-react';
import {
    type MouseEvent,
    useEffect,
    useRef,
    useState,
    useSyncExternalStore,
} from 'react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import { index as customerBookingsIndex } from '@/actions/App/Http/Controllers/Customer/CustomerBookingController';
import BrandLogo from '@/components/brand-logo';
import { NotificationBell } from '@/components/notifications/notification-bell';
import { Button, buttonVariants } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuGroup,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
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
import { home, login, logout, register } from '@/routes';
import { edit as editProfile } from '@/routes/profile';
import { useRentalBag } from './use-rental-bag';

const LEADING_SECTION_LINKS = [{ label: 'Tentang', hash: '#tentang' }] as const;

const TRAILING_SECTION_LINKS = [
    { label: 'Cara Sewa', hash: '#cara-sewa' },
    { label: 'Kontak', hash: '#kontak' },
] as const;

export function PublicHeader() {
    const { auth } = usePage().props;
    const { url } = usePage();
    const { totalUnits, setOpen } = useRentalBag();
    const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
    const dashboardHref = getHomeHref(auth.user?.role);
    const isCustomer = auth.user?.role === 'customer';
    const customerShortName = auth.user?.name.trim().split(/\s+/)[0] || 'Akun';
    const homePrefetchTimerRef = useRef<number | null>(null);

    const cancelHomePrefetch = (): void => {
        if (homePrefetchTimerRef.current !== null) {
            window.clearTimeout(homePrefetchTimerRef.current);
            homePrefetchTimerRef.current = null;
        }
    };

    const handleLogout = (): void => {
        cancelHomePrefetch();
        setMobileMenuOpen(false);
        router.cancelAll({ sync: false, async: false, prefetch: true });
        router.flushAll();
        router.post(
            logout().url,
            {},
            {
                onFinish: () => {
                    router.flushAll();
                },
            },
        );
    };

    const locationHash = useSyncExternalStore(
        subscribeToLocationHash,
        getLocationHashSnapshot,
        getServerLocationHashSnapshot,
    );

    const pathname = url.split('?')[0].split('#')[0];
    const isHomePage = pathname === '/';
    const activeHash = isHomePage ? locationHash : '';
    const isHomeActive = isHomePage && activeHash === '';
    const isCatalogPage = pathname.startsWith('/katalog');
    const showStartRentalCta = !auth.user && !isCatalogPage;

    const prefetchHome = (): void => {
        if (isHomePage) {
            return;
        }

        cancelHomePrefetch();
        router.prefetch(home());
    };

    const scheduleHomePrefetch = (): void => {
        if (isHomePage) {
            return;
        }

        cancelHomePrefetch();
        homePrefetchTimerRef.current = window.setTimeout(() => {
            homePrefetchTimerRef.current = null;
            router.prefetch(home());
        }, 75);
    };

    useEffect(() => {
        if (isHomePage) {
            cancelHomePrefetch();
        }

        return cancelHomePrefetch;
    }, [isHomePage]);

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

        cancelHomePrefetch();
        setMobileMenuOpen(false);
        router.visit(home(), {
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
                    onMouseEnter={scheduleHomePrefetch}
                    onMouseLeave={cancelHomePrefetch}
                    onFocus={prefetchHome}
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
                onTouchStart={prefetchHome}
                onFocus={prefetchHome}
                onClick={(event) => handleSectionClick(event, hash)}
                className={getMobileLinkClassName(isActive)}
            >
                {label}
            </a>
        );
    };

    return (
        <header className="sticky top-0 z-30 bg-background/85 backdrop-blur-md print:hidden">
            <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-6 py-5 lg:grid lg:grid-cols-[1fr_auto_1fr] lg:px-10">
                <Link
                    href={home()}
                    prefetch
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
                                        prefetch
                                        onClick={handleHomeClick}
                                    />
                                }
                                aria-current={isHomeActive ? 'page' : undefined}
                                className={getNavLinkClassName(isHomeActive)}
                            >
                                Beranda
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        {LEADING_SECTION_LINKS.map((item) =>
                            renderSectionItem(item.label, item.hash),
                        )}

                        <NavigationMenuItem>
                            <NavigationMenuLink
                                render={<Link href={catalogIndex()} prefetch />}
                                aria-current={
                                    isCatalogPage ? 'page' : undefined
                                }
                                className={getNavLinkClassName(isCatalogPage)}
                            >
                                Katalog
                            </NavigationMenuLink>
                        </NavigationMenuItem>

                        {TRAILING_SECTION_LINKS.map((item) =>
                            renderSectionItem(item.label, item.hash),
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

                    {auth.user && <NotificationBell />}

                    {auth.user && isCustomer ? (
                        <DropdownMenu>
                            <DropdownMenuTrigger
                                render={
                                    <Button
                                        type="button"
                                        variant="ghost"
                                        className="hidden gap-1.5 px-2.5 text-muted-foreground hover:text-foreground sm:inline-flex"
                                        aria-label="Menu akun penyewa"
                                    />
                                }
                            >
                                <UserRoundIcon data-icon="inline-start" />
                                <span className="max-w-28 truncate text-sm font-medium">
                                    {customerShortName}
                                </span>
                                <ChevronDownIcon data-icon="inline-end" />
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="end" className="w-56">
                                <DropdownMenuGroup>
                                    <DropdownMenuLabel className="flex flex-col gap-0.5 font-normal">
                                        <span className="truncate text-sm font-semibold text-foreground">
                                            {auth.user.name}
                                        </span>
                                        <span className="truncate text-xs text-muted-foreground">
                                            {auth.user.email}
                                        </span>
                                    </DropdownMenuLabel>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                    <DropdownMenuItem
                                        render={
                                            <Link
                                                href={customerBookingsIndex()}
                                                prefetch
                                            />
                                        }
                                    >
                                        <ReceiptTextIcon />
                                        Pesanan Saya
                                    </DropdownMenuItem>
                                    <DropdownMenuItem
                                        render={
                                            <Link
                                                href={editProfile()}
                                                prefetch
                                            />
                                        }
                                    >
                                        <SettingsIcon />
                                        Pengaturan Profil
                                    </DropdownMenuItem>
                                </DropdownMenuGroup>
                                <DropdownMenuSeparator />
                                <DropdownMenuGroup>
                                    <DropdownMenuItem
                                        variant="destructive"
                                        onClick={handleLogout}
                                    >
                                        <LogOutIcon />
                                        Keluar
                                    </DropdownMenuItem>
                                </DropdownMenuGroup>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    ) : auth.user ? (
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
                            key={
                                showStartRentalCta
                                    ? 'login-ghost'
                                    : 'login-primary'
                            }
                            href={login()}
                            className={cn(
                                showStartRentalCta
                                    ? buttonVariants({ variant: 'ghost' })
                                    : buttonVariants({ size: 'lg' }),
                                showStartRentalCta
                                    ? 'hidden px-3 text-muted-foreground hover:text-foreground sm:inline-flex'
                                    : 'hidden rounded-xl px-4 text-xs font-semibold sm:inline-flex sm:px-5 sm:text-sm',
                            )}
                        >
                            Masuk
                        </Link>
                    )}

                    {showStartRentalCta && (
                        <Link
                            href={register()}
                            prefetch
                            className={cn(
                                buttonVariants({ size: 'lg' }),
                                'hidden rounded-xl px-4 text-xs font-semibold sm:inline-flex sm:px-5 sm:text-sm',
                            )}
                        >
                            Mulai Sewa
                        </Link>
                    )}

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
                                        prefetch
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
                                    prefetch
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

                                {LEADING_SECTION_LINKS.map((item) =>
                                    renderMobileSectionItem(
                                        item.label,
                                        item.hash,
                                    ),
                                )}

                                <Link
                                    href={catalogIndex()}
                                    prefetch
                                    onClick={() => setMobileMenuOpen(false)}
                                    aria-current={
                                        isCatalogPage ? 'page' : undefined
                                    }
                                    className={getMobileLinkClassName(
                                        isCatalogPage,
                                    )}
                                >
                                    Katalog
                                </Link>

                                {TRAILING_SECTION_LINKS.map((item) =>
                                    renderMobileSectionItem(
                                        item.label,
                                        item.hash,
                                    ),
                                )}

                                {auth.user && isCustomer && (
                                    <>
                                        <Separator className="my-2" />
                                        <Link
                                            href={customerBookingsIndex()}
                                            prefetch
                                            onClick={() =>
                                                setMobileMenuOpen(false)
                                            }
                                            className={getMobileLinkClassName(
                                                pathname.startsWith(
                                                    '/penyewa/pesanan',
                                                ),
                                            )}
                                        >
                                            Pesanan Saya
                                        </Link>
                                        <Link
                                            href={editProfile()}
                                            prefetch
                                            onClick={() =>
                                                setMobileMenuOpen(false)
                                            }
                                            className={getMobileLinkClassName(
                                                pathname.startsWith(
                                                    '/settings',
                                                ),
                                            )}
                                        >
                                            Pengaturan Profil
                                        </Link>
                                    </>
                                )}
                            </nav>

                            <Separator />

                            <SheetFooter className="gap-2.5 px-5 py-5">
                                {showStartRentalCta && (
                                    <Link
                                        href={register()}
                                        prefetch
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                            buttonVariants({ size: 'lg' }),
                                            'h-10 w-full rounded-xl font-semibold',
                                        )}
                                    >
                                        Mulai Sewa
                                    </Link>
                                )}

                                {auth.user && isCustomer ? (
                                    <Button
                                        type="button"
                                        variant="outline"
                                        size="lg"
                                        onClick={handleLogout}
                                        className="h-10 w-full rounded-xl font-medium"
                                    >
                                        <LogOutIcon data-icon="inline-start" />
                                        Keluar
                                    </Button>
                                ) : auth.user ? (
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
                                        key={
                                            showStartRentalCta
                                                ? 'mobile-login-outline'
                                                : 'mobile-login-primary'
                                        }
                                        href={login()}
                                        onClick={() => setMobileMenuOpen(false)}
                                        className={cn(
                                            showStartRentalCta
                                                ? buttonVariants({
                                                      variant: 'outline',
                                                      size: 'lg',
                                                  })
                                                : buttonVariants({
                                                      size: 'lg',
                                                  }),
                                            showStartRentalCta
                                                ? 'h-10 w-full rounded-xl font-medium'
                                                : 'h-10 w-full rounded-xl font-semibold',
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
