import { Head, Link, usePage } from '@inertiajs/react';
import {
    ArrowRightIcon,
    ArrowUpRightIcon,
    BadgePercentIcon,
    Building2Icon,
    CompassIcon,
    type LucideIcon,
    MapIcon,
    MapPinIcon,
    MapPinnedIcon,
    ShieldCheckIcon,
    SmileIcon,
    SparklesIcon,
    StoreIcon,
    TentTreeIcon,
} from 'lucide-react';
import type { ReactNode } from 'react';
import ProgressiveImage from '@/components/progressive-image';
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
import expeditionHikersImage from '../../images/landing/expedition-hikers.avif';
import mapBriefingImage from '../../images/landing/map-briefing.avif';
import mountainCampImage from '../../images/landing/mountain-camp.avif';
import tentCheckImage from '../../images/landing/tent-check.avif';

const heroImagePlaceholders = {
    tentCheck:
        'data:image/webp;base64,UklGRugAAABXRUJQVlA4INwAAACQBwCdASogACsAPt1cp02opKOiMBqoARAbiWYAnTlBVH5dg2HQyy+uKgHYaawpcEo1Qn9FCMWFYIuPy632BOku0dVOD8AA/vtUNR4RnBSP3D5PPrv5GW5ygSpj/8oyL0doTWS02HyNh42m9CLFTRGLjLV6+lxxyFvgt5DQOtNlzqlJyKavUGeeT2EVeDC1v6xnLviyO/Txvvrb+zaj4IP2nR7pHFCmo3ykGHMry2JDV5n9bMWIHQHosROSlVI2K6wgd4+k++ULmznNyTFHtuHojF577CTTjTP2QAAA',
    mountainCamp:
        'data:image/webp;base64,UklGRoAAAABXRUJQVlA4IHQAAAAwBQCdASogABIAPt1cpkyopSOiMAgBEBuJZQCsMtC0wA9r3LVTKmwoxg5ohzzHhihMQAD9+F7JiBtxKdkX5lWpH+mrTDxNIeI08BehLGEfB6HQWHT7KWZs/jUrDjl4bLJEZX25H8xCGQNljWXbXgOB8mAAAA==',
    mapBriefing:
        'data:image/webp;base64,UklGRr4AAABXRUJQVlA4ILIAAADQBQCdASogABgAPt1eqU6opKOiMBgIARAbiWoAnSE7iRXrw7lbeFLBIeeRtfpPF5aSlJz4ExOwAP7yWr8bTgT6NuNcEOlairjtzjDh2NWLZ9kq17bbYMOWfqV6r3L3bdE32wSh7SvyhJK6yqjptYaPDjKiwwe0R65BdG0e+7OcwnYBcF84p2EdYachhqeNSN5KksxXCR1YD1G6JO02KcQEiZRHyXlSK6Ulim1bZmfPgAAA',
    expeditionHikers:
        'data:image/webp;base64,UklGRvYAAABXRUJQVlA4IOoAAADwBwCdASogADkAPt1qqE6opqOiLBqpmRAbiUAWdncwwN/jWtkQfRDgs4+Z4w+buRAhkbZl+mDjxPVNCMOm6dAvJPQsh/t4P2QA/vcH5DLhd7Q8NButFlqqAy83uCOVmduWISbe9Ww5aMVHkw4tEvptuy1/FT9PlQssUuO9lQ1sfI6llCE6eQamHFfA+abJraKvcHQdwZi653sI+QJibXyRRDeVBxVpwVp6UfJGMICCy1EjzToQSnI3lc539ssHnzgU7Stgi+n2dg9zrXbSm/XwJhOLMwepLo5EXFxD7AlZ08C2L5W6WwUWAAA=',
} as const;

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

interface WhyChooseUsItem {
    title: string;
    description: string;
    icon: LucideIcon;
    cardClassName: string;
}

const whyChooseUsItems: WhyChooseUsItem[] = [
    {
        title: 'Tim Berpengalaman',
        description:
            'Tim basecamp yang paham spesifikasi alat dan siap memberi rekomendasi sesuai karakter lokasi camping di sekitar Bandung.',
        icon: ShieldCheckIcon,
        cardClassName: 'md:rotate-[4deg]',
    },
    {
        title: 'Bersih & Wangi',
        description:
            'Peralatan dicuci, dicek, dan dirawat di unit Buver Laundry milik sendiri sebelum disewakan kembali agar selalu higienis.',
        icon: SparklesIcon,
        cardClassName: 'md:mt-16 md:-rotate-[4deg]',
    },
    {
        title: 'Antar Jemput',
        description:
            'Praktis tanpa repot—peralatan siap diantar dan dijemput langsung sampai depan rumah, meeting point, atau lokasi camping.',
        icon: MapIcon,
        cardClassName: 'md:rotate-[5deg]',
    },
    {
        title: 'Dekat & Buka Tiap Hari',
        description:
            'Tersedia di 3 cabang strategis pinggir jalan raya dengan akses mobil yang leluasa serta buka melayani setiap hari.',
        icon: MapPinIcon,
        cardClassName: 'md:mt-16 md:-rotate-[4deg]',
    },
    {
        title: 'Harga Terjangkau',
        description:
            '105+ jenis alat dengan harga per hari yang tampil di katalog. Member Buver dapat diskon 5% setiap sewa.',
        icon: BadgePercentIcon,
        cardClassName:
            'mt-2 md:col-span-2 md:mx-auto md:mt-10 md:w-full md:max-w-[calc(50%-2rem)] md:rotate-[3deg]',
    },
];

interface RentalStep {
    number: string;
    title: string;
    description: string;
}

const rentalSteps: RentalStep[] = [
    {
        number: '01',
        title: 'Pilih Alat & Jadwal Sewa',
        description:
            'Telusuri katalog perlengkapan camping satuan maupun paket grup, lalu tentukan tanggal pengambilan dan durasi sewa sesuai rencana ekspedisi Anda.',
    },
    {
        number: '02',
        title: 'Konfirmasi & Ambil atau Antar',
        description:
            'Selesaikan pemesanan secara instan. Ambil langsung di cabang terdekat (Kurdi, Antapani, Katapang) atau gunakan layanan antar ke rumah hingga meeting point.',
    },
    {
        number: '03',
        title: 'Jelajahi Alam & Kembalikan Mudah',
        description:
            'Seluruh peralatan sudah bersih, wangi, dan siap pakai 100%. Selesai berkemah, cukup kembalikan perlengkapan sesuai jadwal tanpa repot mencucinya sendiri.',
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
                                <Card className="min-h-[195px] justify-between bg-neutral-950 text-white dark:bg-card dark:text-card-foreground">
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
                                    className="relative min-h-[300px] flex-1 justify-end"
                                >
                                    <div className="pointer-events-none absolute inset-0">
                                        <ProgressiveImage
                                            src={tentCheckImage}
                                            placeholder={
                                                heroImagePlaceholders.tentCheck
                                            }
                                            alt="Petugas mengecek pasak dan tali tenda ekspedisi"
                                            width={896}
                                            height={1200}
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
                                    className="relative min-h-[270px] justify-end sm:min-h-[295px]"
                                >
                                    <div className="pointer-events-none absolute inset-0">
                                        <ProgressiveImage
                                            src={mountainCampImage}
                                            placeholder={
                                                heroImagePlaceholders.mountainCamp
                                            }
                                            alt="Tenda ekspedisi di punggung gunung saat matahari terbenam"
                                            width={1376}
                                            height={768}
                                            fetchPriority="high"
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
                                    <Card className="min-h-[220px] justify-between">
                                        <CardHeader>
                                            <Badge
                                                variant="secondary"
                                                className="h-6 px-2.5 text-[11px] font-semibold"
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
                                        size="sm"
                                        className="relative min-h-[220px] justify-end"
                                    >
                                        <div className="pointer-events-none absolute inset-0">
                                            <ProgressiveImage
                                                src={mapBriefingImage}
                                                placeholder={
                                                    heroImagePlaceholders.mapBriefing
                                                }
                                                alt="Tim pendaki mempelajari peta rute dan navigasi"
                                                width={1200}
                                                height={896}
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
                                <Card className="relative h-full min-h-[400px] justify-between lg:min-h-[535px]">
                                    <div className="pointer-events-none absolute inset-0">
                                        <ProgressiveImage
                                            src={expeditionHikersImage}
                                            placeholder={
                                                heroImagePlaceholders.expeditionHikers
                                            }
                                            alt="Rombongan pendaki menelusuri jalur punggungan gunung di atas lautan awan"
                                            width={768}
                                            height={1376}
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
                                                    <Avatar className="size-14 rounded-md after:rounded-md">
                                                        <AvatarFallback className="rounded-md bg-muted text-foreground">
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

                        <section
                            aria-labelledby="mengapa-kami-heading"
                            className="pt-20 pb-8 sm:pt-24 lg:pt-28"
                        >
                            <div className="mx-auto max-w-3xl text-center">
                                <Badge
                                    variant="outline"
                                    className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                                >
                                    Mengapa Memilih Kami
                                </Badge>

                                <h2
                                    id="mengapa-kami-heading"
                                    className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl"
                                >
                                    Partner di Setiap{' '}
                                    <span className="font-serif font-normal italic">
                                        Langkah
                                    </span>{' '}
                                    Eksplorasi
                                </h2>

                                <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                                    Alasan ribuan pendaki dan komunitas
                                    mempercayakan kebutuhan perlengkapan camping
                                    mereka kepada Buver Adventure:
                                </p>
                            </div>

                            <div className="relative mx-auto mt-14 max-w-4xl sm:mt-16">
                                <div
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-x-8 inset-y-6 hidden bg-[linear-gradient(to_bottom,var(--color-border)_1px,transparent_1px)] [mask-image:radial-gradient(ellipse_65%_75%_at_50%_50%,#000_45%,transparent_100%)] bg-[size:100%_28px] opacity-65 md:block"
                                />

                                <svg
                                    viewBox="0 0 800 1020"
                                    fill="none"
                                    aria-hidden="true"
                                    className="pointer-events-none absolute inset-0 hidden size-full text-muted-foreground/45 md:block"
                                >
                                    <path
                                        d="M 245 140 Q 400 170 555 220 M 530 250 Q 380 325 265 445 M 275 495 Q 415 520 555 560 M 535 595 Q 465 695 415 785"
                                        stroke="currentColor"
                                        strokeWidth="1.75"
                                        strokeDasharray="6 6"
                                        strokeLinecap="round"
                                    />
                                </svg>

                                <div className="relative z-10 grid grid-cols-1 gap-8 md:grid-cols-2 md:gap-x-16 md:gap-y-10">
                                    {whyChooseUsItems.map((item) => {
                                        const ReasonIcon = item.icon;

                                        return (
                                            <Card
                                                key={item.title}
                                                className={cn(
                                                    'gap-3 rounded-3xl p-3.5 shadow-lg transition-transform duration-300 hover:rotate-0 sm:p-4',
                                                    item.cardClassName,
                                                )}
                                            >
                                                <div
                                                    aria-hidden="true"
                                                    className="flex justify-center pt-0.5 pb-1"
                                                >
                                                    <svg
                                                        viewBox="0 0 56 44"
                                                        className="h-9 w-12 drop-shadow-sm"
                                                    >
                                                        <ellipse
                                                            cx="27"
                                                            cy="37"
                                                            rx="14"
                                                            ry="5"
                                                            fill="currentColor"
                                                            className="text-foreground/15"
                                                        />
                                                        <circle
                                                            cx="24"
                                                            cy="21"
                                                            r="15"
                                                            className="fill-neutral-950 dark:fill-neutral-500"
                                                        />
                                                        <circle
                                                            cx="28"
                                                            cy="20"
                                                            r="14"
                                                            className="fill-neutral-800 dark:fill-neutral-300"
                                                        />
                                                        <circle
                                                            cx="32"
                                                            cy="21"
                                                            r="11"
                                                            className="fill-neutral-600 dark:fill-white"
                                                        />
                                                    </svg>
                                                </div>

                                                <CardContent className="flex-1 gap-3 rounded-2xl bg-muted/70 p-6 sm:p-7">
                                                    <span className="flex size-11 items-center justify-center rounded-xl bg-foreground text-background">
                                                        <ReasonIcon
                                                            aria-hidden="true"
                                                            className="size-5"
                                                        />
                                                    </span>

                                                    <div className="mt-1 flex flex-col gap-2">
                                                        <CardTitle className="text-lg font-bold tracking-tight">
                                                            <h3>
                                                                {item.title}
                                                            </h3>
                                                        </CardTitle>
                                                        <CardDescription className="text-sm leading-relaxed">
                                                            {item.description}
                                                        </CardDescription>
                                                    </div>
                                                </CardContent>
                                            </Card>
                                        );
                                    })}
                                </div>
                            </div>
                        </section>

                        <section
                            id="cara-sewa"
                            aria-labelledby="cara-sewa-heading"
                            className="scroll-mt-20 pt-24 pb-10 sm:pt-28 lg:pt-32"
                        >
                            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
                                <div className="lg:sticky lg:top-24 lg:col-span-5">
                                    <Badge
                                        variant="outline"
                                        className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                                    >
                                        Cara Sewa
                                    </Badge>

                                    <h2
                                        id="cara-sewa-heading"
                                        className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.1]"
                                    >
                                        Tiga Langkah Mudah Siap Bertualang
                                    </h2>

                                    <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                                        Proses penyewaan dirancang ringkas dan
                                        transparan agar Anda cukup fokus
                                        menikmati momen di alam bebas.
                                    </p>

                                    <div className="mt-8">
                                        <Link
                                            href={
                                                auth.user
                                                    ? dashboard()
                                                    : register()
                                            }
                                            className={cn(
                                                buttonVariants({ size: 'lg' }),
                                                'h-11 gap-2 px-6 text-xs font-semibold has-data-[icon=inline-end]:pr-5 sm:text-sm',
                                            )}
                                        >
                                            <span>Mulai Sewa Sekarang</span>
                                            <ArrowRightIcon data-icon="inline-end" />
                                        </Link>
                                    </div>
                                </div>

                                <ol className="flex flex-col lg:col-span-6 lg:col-start-7">
                                    {rentalSteps.map((step, index) => {
                                        const isLastStep =
                                            index === rentalSteps.length - 1;

                                        return (
                                            <li
                                                key={step.number}
                                                className="flex gap-5 sm:gap-6"
                                            >
                                                <div className="flex flex-col items-center">
                                                    <span className="flex size-12 shrink-0 items-center justify-center rounded-md border border-border bg-background text-xs font-medium text-muted-foreground tabular-nums">
                                                        {step.number}
                                                    </span>
                                                    {!isLastStep && (
                                                        <div
                                                            aria-hidden="true"
                                                            className="w-px flex-1 bg-border"
                                                        />
                                                    )}
                                                </div>

                                                <div
                                                    className={cn(
                                                        'pt-2.5',
                                                        !isLastStep &&
                                                            'pb-10 sm:pb-12',
                                                    )}
                                                >
                                                    <h3 className="text-base font-semibold tracking-tight text-foreground sm:text-lg">
                                                        {step.title}
                                                    </h3>
                                                    <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                                                        {step.description}
                                                    </p>
                                                </div>
                                            </li>
                                        );
                                    })}
                                </ol>
                            </div>
                        </section>
                    </main>
                </div>
            </div>
        </>
    );
}
