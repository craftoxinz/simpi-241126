import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRightIcon,
    ArrowUpRightIcon,
    Building2Icon,
    CompassIcon,
    type LucideIcon,
    MapPinnedIcon,
    SmileIcon,
    StoreIcon,
    TentTreeIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { buttonVariants } from '@/components/ui/button';
import {
    Card,
    CardAction,
    CardContent,
    CardDescription,
    CardFooter,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import {
    NavigationMenu,
    NavigationMenuItem,
    NavigationMenuLink,
    NavigationMenuList,
    navigationMenuTriggerStyle,
} from '@/components/ui/navigation-menu';
import { cn } from '@/lib/utils';
import { dashboard, home, login, register } from '@/routes';

const navigationItems = [
    { label: 'Katalog', href: '#katalog' },
    { label: 'Tentang', href: '#tentang' },
    { label: 'Cara Sewa', href: '#cara-sewa' },
    { label: 'Kontak', href: '#kontak' },
];

interface StatItem {
    value: string;
    label: string;
}

const companyStats: StatItem[] = [
    { value: '2016', label: 'Tahun berdiri' },
    { value: '30.000+', label: 'Kegiatan didukung' },
    { value: '3', label: 'Cabang di Bandung' },
    { value: '105+', label: 'Jenis alat sewa' },
];

interface JourneyMilestone {
    period: string;
    title: string;
    subtitle: string;
    description: ReactNode;
    icon: LucideIcon;
}

const journeyMilestones: JourneyMilestone[] = [
    {
        period: '2016',
        title: 'FIFA Adventure',
        subtitle: 'Jl. Soekarno Hatta, Bandung',
        description:
            'Berdiri dengan nama FIFA Adventure, kios pertama di Jl. Soekarno Hatta, Bandung.',
        icon: StoreIcon,
    },
    {
        period: '2018',
        title: 'FIFA Outdoor Gear',
        subtitle: 'Identitas & Ekspansi Cabang',
        description:
            'Berganti nama menjadi FIFA Outdoor Gear dan membuka cabang baru.',
        icon: MapPinnedIcon,
    },
    {
        period: '2021',
        title: 'Buver Adventure',
        subtitle: 'Transformasi Brand Resmi',
        description: (
            <>
                Resmi menjadi{' '}
                <strong className="font-semibold text-foreground">
                    Buver Adventure
                </strong>
                .
            </>
        ),
        icon: CompassIcon,
    },
    {
        period: 'Sekarang',
        title: '3 Cabang & Ekosistem Unit',
        subtitle: 'Kurdi, Antapani & Katapang',
        description:
            '3 cabang plus unit Buver Laundry, Buver Service, Buver Explore & Buver Outdoor Shop.',
        icon: Building2Icon,
    },
];

export default function Landing() {
    const { auth } = usePage().props;

    return (
        <>
            <Head title="Buver Adventure — Sewa Perlengkapan Outdoor" />

            <div className="min-h-screen bg-background text-foreground selection:bg-foreground selection:text-background">
                <div className="mx-auto flex min-h-screen max-w-7xl flex-col px-6 lg:px-10">
                    <header className="grid grid-cols-2 items-center py-6 md:grid-cols-3">
                        <Link
                            href={home()}
                            className="inline-flex w-fit items-center gap-2.5"
                        >
                            <span className="flex size-9 items-center justify-center rounded-[10px] bg-foreground text-background">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.9"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="size-5"
                                    aria-hidden="true"
                                >
                                    <path d="M4 18.5 9.2 7.5l2.8 4.5 2.8-4.5L20 18.5Z" />
                                </svg>
                            </span>
                            <span className="text-lg tracking-tight">
                                <span className="font-bold text-foreground">
                                    Buver
                                </span>{' '}
                                <span className="font-normal text-muted-foreground">
                                    Adventure
                                </span>
                            </span>
                        </Link>

                        <NavigationMenu
                            aria-label="Navigasi utama"
                            className="hidden justify-self-center md:flex"
                        >
                            <NavigationMenuList className="gap-1">
                                {navigationItems.map((item) => (
                                    <NavigationMenuItem key={item.label}>
                                        <NavigationMenuLink
                                            href={item.href}
                                            className={cn(
                                                navigationMenuTriggerStyle(),
                                                'text-muted-foreground hover:text-foreground focus:text-foreground',
                                            )}
                                        >
                                            {item.label}
                                        </NavigationMenuLink>
                                    </NavigationMenuItem>
                                ))}
                            </NavigationMenuList>
                        </NavigationMenu>

                        <div className="flex items-center justify-end gap-2 sm:gap-3">
                            {auth.user ? (
                                <Link
                                    href={dashboard()}
                                    className={cn(
                                        buttonVariants({ variant: 'ghost' }),
                                        'px-3 text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Dashboard
                                </Link>
                            ) : (
                                <Link
                                    href={login()}
                                    className={cn(
                                        buttonVariants({ variant: 'ghost' }),
                                        'px-3 text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    Masuk
                                </Link>
                            )}

                            <Link
                                href={auth.user ? dashboard() : register()}
                                className={cn(
                                    buttonVariants({ size: 'lg' }),
                                    'rounded-xl px-4 text-xs font-semibold sm:px-5 sm:text-sm',
                                )}
                            >
                                Mulai Sewa
                            </Link>
                        </div>
                    </header>

                    <main className="flex-1 pb-14 sm:pb-16">
                        <section className="mx-auto max-w-4xl pt-12 pb-14 text-center sm:pt-16 sm:pb-16 lg:pt-20 lg:pb-18">
                            <h1 className="text-4xl leading-[1.08] font-bold tracking-[-0.03em] text-foreground sm:text-5xl lg:text-[64px]">
                                Eksplorasi Alam Bebas,
                                <br />
                                <span className="font-serif font-normal italic">
                                    Nyaman
                                </span>{' '}
                                Tanpa Beban
                                <br />
                                Peralatan
                            </h1>

                            <p className="mx-auto mt-6 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base lg:text-[17px] lg:leading-[1.65]">
                                Sewa perlengkapan outdoor ultralight dan
                                higienis berstandar ekspedisi. Siap antar
                                langsung ke basecamp atau meeting point Anda
                                dengan garansi siap pakai 100%.
                            </p>

                            <div className="mt-8 flex justify-center sm:mt-9">
                                <Link
                                    href={auth.user ? dashboard() : register()}
                                    className={cn(
                                        buttonVariants({ size: 'lg' }),
                                        'h-12 gap-2.5 rounded-xl px-6 text-xs font-semibold has-data-[icon=inline-end]:pr-5 sm:text-sm',
                                    )}
                                >
                                    <span>Mulai Sewa Sekarang</span>
                                    <ArrowRightIcon data-icon="inline-end" />
                                </Link>
                            </div>
                        </section>

                        <section
                            id="katalog"
                            aria-label="Keunggulan layanan Buver Adventure"
                            className="grid grid-cols-1 gap-5 lg:grid-cols-12"
                        >
                            <div className="flex flex-col gap-5 lg:col-span-3">
                                <Card className="min-h-[195px] justify-between rounded-3xl bg-neutral-950 text-white dark:bg-card dark:text-card-foreground">
                                    <CardHeader>
                                        <CardTitle className="text-5xl font-bold tracking-tight">
                                            98%
                                        </CardTitle>
                                        <CardAction>
                                            <span className="flex size-10 items-center justify-center rounded-full bg-white text-neutral-950">
                                                <SmileIcon className="size-5" />
                                            </span>
                                        </CardAction>
                                    </CardHeader>

                                    <CardContent>
                                        <p className="text-sm leading-snug text-neutral-300 dark:text-muted-foreground">
                                            Tingkat kepuasan &amp; kesiapan alat
                                            ekspedisi
                                        </p>
                                    </CardContent>
                                </Card>

                                <Card
                                    size="sm"
                                    className="relative min-h-[300px] flex-1 justify-end rounded-3xl"
                                >
                                    <div className="pointer-events-none absolute inset-0">
                                        <img
                                            src="/images/landing/tent-check.avif"
                                            alt="Petugas mengecek pasak dan tali tenda ekspedisi"
                                            className="size-full object-cover"
                                        />
                                        <div className="absolute inset-0 bg-linear-to-t from-black/35 via-transparent to-transparent" />
                                    </div>

                                    <CardFooter className="relative z-10">
                                        <Badge
                                            variant="secondary"
                                            className="h-7 bg-[#eae8e3]/95 px-3.5 text-neutral-900 backdrop-blur-xs"
                                        >
                                            Perlengkapan Dicek
                                        </Badge>
                                    </CardFooter>
                                </Card>
                            </div>

                            <div className="flex flex-col gap-5 lg:col-span-6">
                                <Card
                                    size="sm"
                                    className="relative min-h-[270px] justify-end rounded-3xl sm:min-h-[295px]"
                                >
                                    <div className="pointer-events-none absolute inset-0">
                                        <img
                                            src="/images/landing/mountain-camp.avif"
                                            alt="Tenda ekspedisi di punggung gunung saat matahari terbenam"
                                            className="size-full object-cover"
                                        />
                                        <div className="absolute inset-0 bg-linear-to-t from-black/30 via-transparent to-transparent" />
                                    </div>

                                    <CardFooter className="relative z-10 justify-end">
                                        <Badge
                                            variant="secondary"
                                            className="h-8 gap-1.5 bg-[#eae8e3]/95 px-3.5 text-neutral-900 backdrop-blur-xs has-data-[icon=inline-start]:pl-3"
                                        >
                                            <TentTreeIcon data-icon="inline-start" />
                                            <span>
                                                Paket Ultralight Siap Pakai
                                            </span>
                                        </Badge>
                                    </CardFooter>
                                </Card>

                                <div className="grid flex-1 grid-cols-1 gap-5 sm:grid-cols-2">
                                    <Card className="min-h-[220px] justify-between rounded-3xl">
                                        <CardHeader>
                                            <Badge
                                                variant="secondary"
                                                className="h-6 rounded-md px-2.5 text-[11px] font-semibold"
                                            >
                                                Standar Ekspedisi
                                            </Badge>
                                        </CardHeader>

                                        <CardContent className="gap-2">
                                            <CardTitle className="text-lg font-bold tracking-tight">
                                                <h2>
                                                    Higienis &amp; Dikalibrasi
                                                </h2>
                                            </CardTitle>
                                            <CardDescription className="text-[13px] leading-relaxed">
                                                Peralatan dicuci dengan
                                                desinfektan ozon &amp; UV-C,
                                                siap pakai langsung di alam
                                                bebas tanpa repot membersihkan
                                                kembali.
                                            </CardDescription>
                                        </CardContent>
                                    </Card>

                                    <Card
                                        id="cara-sewa"
                                        size="sm"
                                        className="relative min-h-[220px] justify-end rounded-3xl"
                                    >
                                        <div className="pointer-events-none absolute inset-0">
                                            <img
                                                src="/images/landing/map-briefing.avif"
                                                alt="Tim pendaki mempelajari peta rute dan navigasi"
                                                className="size-full object-cover"
                                            />
                                            <div className="absolute inset-0 bg-linear-to-t from-black/75 via-black/20 to-transparent" />
                                        </div>

                                        <CardFooter className="relative z-10">
                                            <p className="text-xs font-semibold text-white">
                                                Rute &amp; Navigasi Terpandu
                                            </p>
                                        </CardFooter>
                                    </Card>
                                </div>
                            </div>

                            <div className="lg:col-span-3">
                                <Card className="relative h-full min-h-[400px] justify-between rounded-3xl lg:min-h-[535px]">
                                    <div className="pointer-events-none absolute inset-0">
                                        <img
                                            src="/images/landing/expedition-hikers.avif"
                                            alt="Rombongan pendaki menelusuri jalur punggungan gunung di atas lautan awan"
                                            className="size-full object-cover"
                                        />
                                        <div className="absolute inset-0 bg-linear-to-t from-black/80 via-black/20 to-black/10" />
                                    </div>

                                    <CardHeader className="relative z-10">
                                        <CardAction>
                                            <Link
                                                href={
                                                    auth.user
                                                        ? dashboard()
                                                        : register()
                                                }
                                                aria-label="Mulai ekspedisi bersama Buver Adventure"
                                                className={cn(
                                                    buttonVariants({
                                                        variant: 'secondary',
                                                        size: 'icon-lg',
                                                    }),
                                                    'rounded-full bg-white text-neutral-900 shadow-xs hover:scale-105 hover:bg-white/90',
                                                )}
                                            >
                                                <ArrowUpRightIcon />
                                            </Link>
                                        </CardAction>
                                    </CardHeader>

                                    <CardFooter className="relative z-10 flex-col items-start gap-1">
                                        <p className="text-4xl font-bold tracking-tight text-white sm:text-[42px]">
                                            20K+
                                        </p>
                                        <p className="text-xs font-medium text-white/90">
                                            Pendaki &amp; Ekspedisi Terlayani
                                        </p>
                                    </CardFooter>
                                </Card>
                            </div>
                        </section>

                        <section
                            aria-label="Statistik Buver Adventure"
                            className="pt-20 sm:pt-24 lg:pt-28"
                        >
                            <dl className="mx-auto grid max-w-4xl grid-cols-1 divide-y divide-border sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                                {companyStats.map((stat) => (
                                    <div
                                        key={stat.label}
                                        className="flex flex-col items-center justify-center gap-2 py-6 text-center first:pt-0 last:pb-0 sm:px-6 sm:py-2"
                                    >
                                        <dt className="text-xs font-medium tracking-widest text-muted-foreground uppercase">
                                            {stat.label}
                                        </dt>
                                        <dd className="order-first text-3xl font-bold tracking-tight text-foreground tabular-nums sm:text-4xl">
                                            {stat.value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </section>

                        <section
                            id="tentang"
                            aria-labelledby="tentang-heading"
                            className="scroll-mt-20 pt-20 pb-8 sm:pt-24 lg:pt-28"
                        >
                            <div className="mx-auto max-w-3xl text-center">
                                <Badge
                                    variant="outline"
                                    className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                                >
                                    Perjalanan Kami
                                </Badge>

                                <h2
                                    id="tentang-heading"
                                    className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl"
                                >
                                    Tumbuh Bareng Camper Bandung
                                </h2>

                                <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                                    Menjadi tempat sewa alat camping pilihan
                                    utama dan terbesar di Indonesia dalam
                                    memenuhi kebutuhan kegiatan camping.
                                </p>
                            </div>

                            <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-px overflow-hidden rounded-2xl border border-border bg-border sm:mt-14 md:grid-cols-2">
                                {journeyMilestones.map((milestone) => {
                                    const MilestoneIcon = milestone.icon;

                                    return (
                                        <div
                                            key={milestone.period}
                                            className="flex flex-col justify-between bg-card p-7 sm:p-8"
                                        >
                                            <div>
                                                <div className="flex items-center gap-4">
                                                    <Avatar className="size-14">
                                                        <AvatarFallback className="bg-muted text-foreground">
                                                            <MilestoneIcon aria-hidden="true" />
                                                        </AvatarFallback>
                                                    </Avatar>

                                                    <div className="flex flex-col items-start gap-0.5">
                                                        <Badge
                                                            variant="secondary"
                                                            className="mb-1 px-2.5 text-[11px]"
                                                        >
                                                            {milestone.period}
                                                        </Badge>
                                                        <h3 className="text-base font-semibold tracking-tight text-foreground">
                                                            {milestone.title}
                                                        </h3>
                                                        <p className="text-xs text-muted-foreground sm:text-[13px]">
                                                            {milestone.subtitle}
                                                        </p>
                                                    </div>
                                                </div>

                                                <p className="mt-5 text-sm leading-relaxed text-muted-foreground">
                                                    {milestone.description}
                                                </p>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        </section>
                    </main>
                </div>
            </div>
        </>
    );
}
