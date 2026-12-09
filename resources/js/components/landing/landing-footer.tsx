import { Link } from '@inertiajs/react';
import { ArrowRightIcon } from 'lucide-react';
import type { MouseEvent } from 'react';
import { index as catalogIndex } from '@/actions/App/Http/Controllers/CatalogController';
import BrandLogo from '@/components/brand-logo';
import { useRentalBag } from '@/components/catalog/use-rental-bag';
import { Separator } from '@/components/ui/separator';
import {
    emitHashChange,
    isPlainLeftClick,
    scrollToSection,
    scrollToTop,
} from '@/lib/scroll';
import { home, login, register } from '@/routes';
import type { RouteDefinition } from '@/wayfinder';

type FooterLinkItem =
    | {
          label: string;
          type: 'route';
          href: RouteDefinition<'get'>;
          prefetch?: boolean;
          withArrow?: boolean;
      }
    | {
          label: string;
          type: 'section';
          hash: string;
      }
    | {
          label: string;
          type: 'bag';
      };

interface FooterColumn {
    title: string;
    items: FooterLinkItem[];
}

const FOOTER_COLUMNS: FooterColumn[] = [
    {
        title: 'Katalog',
        items: [
            { label: 'Katalog Pilihan', type: 'section', hash: '#katalog' },
            {
                label: 'Stok Tersedia',
                type: 'route',
                href: catalogIndex({ query: { availability: 'available' } }),
                prefetch: true,
            },
            {
                label: 'Lihat semua',
                type: 'route',
                href: catalogIndex(),
                prefetch: true,
                withArrow: true,
            },
        ],
    },
    {
        title: 'Informasi',
        items: [
            { label: 'Tentang Kami', type: 'section', hash: '#tentang' },
            { label: 'Keunggulan', type: 'section', hash: '#mengapa-kami' },
            { label: 'Cara Sewa', type: 'section', hash: '#cara-sewa' },
            { label: 'Hubungi Kami', type: 'section', hash: '#kontak' },
        ],
    },
    {
        title: 'Akun',
        items: [
            { label: 'Tas Sewa', type: 'bag' },
            { label: 'Masuk', type: 'route', href: login() },
            { label: 'Daftar', type: 'route', href: register() },
        ],
    },
];

export function LandingFooter() {
    const { setOpen } = useRentalBag();

    const handleScrollTop = (event: MouseEvent<Element>): void => {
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
            emitHashChange();
        }

        scrollToTop();
    };

    const handleSectionClick = (
        event: MouseEvent<HTMLAnchorElement>,
        hash: string,
    ): void => {
        if (!isPlainLeftClick(event)) {
            return;
        }

        event.preventDefault();

        if (window.location.hash !== hash) {
            window.history.pushState(window.history.state, '', hash);
            emitHashChange();
        }

        scrollToSection(hash);
    };

    return (
        <footer className="mt-10 sm:mt-12 lg:mt-14">
            <div className="relative overflow-hidden rounded-t-[28px] px-6 pt-14 pb-6 sm:px-10 sm:pt-16 lg:px-14">
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 top-0 h-32 rounded-t-[28px] border-x border-t border-border/80 [mask-image:linear-gradient(to_bottom,black_0%,transparent_100%)]"
                />
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute top-0 left-1/2 h-44 w-2/3 max-w-xl -translate-x-1/2 bg-[radial-gradient(ellipse_at_top,color-mix(in_oklab,var(--foreground)_8%,transparent)_0%,transparent_72%)]"
                />

                <div className="relative grid grid-cols-1 gap-12 md:grid-cols-12 md:gap-8">
                    <div className="flex flex-col gap-4 md:col-span-4 lg:col-span-5">
                        <Link
                            href={home()}
                            onClick={handleScrollTop}
                            className="inline-flex w-fit items-center"
                        >
                            <BrandLogo size="sm" />
                        </Link>

                        <p className="max-w-[270px] text-sm leading-relaxed text-muted-foreground">
                            Sewa perlengkapan outdoor ultralight, bersih, dan
                            siap pakai di Bandung. Melayani solo camper hingga
                            ekspedisi grup sejak 2016.
                        </p>
                    </div>

                    <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-8 lg:col-span-7">
                        {FOOTER_COLUMNS.map((column) => (
                            <div
                                key={column.title}
                                className="flex flex-col gap-4"
                            >
                                <h3 className="text-sm font-semibold text-foreground">
                                    {column.title}
                                </h3>

                                <ul className="flex flex-col gap-3">
                                    {column.items.map((item) => (
                                        <li key={item.label}>
                                            {item.type === 'route' ? (
                                                <Link
                                                    href={item.href}
                                                    prefetch={item.prefetch}
                                                    className="group inline-flex items-center gap-1.5 text-sm text-muted-foreground transition-colors hover:text-foreground"
                                                >
                                                    <span>{item.label}</span>
                                                    {item.withArrow && (
                                                        <ArrowRightIcon
                                                            aria-hidden="true"
                                                            className="size-3.5 transition-transform duration-200 group-hover:translate-x-0.5"
                                                        />
                                                    )}
                                                </Link>
                                            ) : item.type === 'section' ? (
                                                <a
                                                    href={item.hash}
                                                    onClick={(event) =>
                                                        handleSectionClick(
                                                            event,
                                                            item.hash,
                                                        )
                                                    }
                                                    className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                                                >
                                                    {item.label}
                                                </a>
                                            ) : (
                                                <button
                                                    type="button"
                                                    onClick={() =>
                                                        setOpen(true)
                                                    }
                                                    className="cursor-pointer text-sm text-muted-foreground transition-colors hover:text-foreground"
                                                >
                                                    {item.label}
                                                </button>
                                            )}
                                        </li>
                                    ))}
                                </ul>
                            </div>
                        ))}
                    </div>
                </div>

                <Separator className="relative mt-12 mb-7" />

                <div className="relative flex flex-col gap-3 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between sm:text-sm">
                    <p>© 2026 Buver Adventure. Hak cipta dilindungi.</p>

                    <p>Bandung — Kurdi, Antapani & Katapang</p>
                </div>
            </div>
        </footer>
    );
}
