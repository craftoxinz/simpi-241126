import { Head, Link } from '@inertiajs/react';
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
import {
    index as catalogIndex,
    show as catalogShow,
} from '@/actions/App/Http/Controllers/CatalogController';
import { CatalogEquipmentCard } from '@/components/catalog/catalog-equipment-card';
import type { CatalogEquipmentCardItem } from '@/components/catalog/types';
import { ContactSection } from '@/components/landing/contact-section';
import { LandingFooter } from '@/components/landing/landing-footer';
import ProgressiveImage from '@/components/progressive-image';
import { StarRatingDisplay } from '@/components/reviews/star-rating';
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
import { cn } from '@/lib/utils';
import ctaPineCampImage from '../../images/landing/cta-pine-camp.avif';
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
    ctaCamp:
        'data:image/webp;base64,UklGRgABAABXRUJQVlA4IPQAAACQBQCdASogABgAPu1mqk2ppaQiMAgBMB2JYgCsBAgBPxzYPCOLv7LyAXfSkd+yIevFVVeZgAD+6ypQOqAr0JAahxzE5lMludqrlaVZZAWbQwW/khJu3EqcjLKM7Fb6+7YwmknNZGsIwFlw2q3d8CqjE9cnC1ECRM8hAjy3cC7PlWlTGCavVUTp76I4L7snOZCx/l2pvgnM1XUok/MNZZsd6vFfews5dFuGlrSwkMytpIQllHAJ5BiNaLQ5qI/e4QL/eMGYHLW+MJml8wVSoTGuLNw9GmptSUJwIyURlZoHBQLfy+YUl/8IxMljGB6IQhb/ImAA',
} as const;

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
            'Telusuri katalog, cek ketersediaan alat sesuai tanggal sewa, lalu masuk dengan akun penyewa untuk membuat booking tanpa menunggu balasan chat.',
    },
    {
        number: '02',
        title: 'Bayar DP 50% & Bawa KTP Asli',
        description:
            'Transfer DP 50% dan unggah bukti bayar untuk dikonfirmasi kasir (maks. 7×24 jam). Pembatalan mandiri gratis dalam 6 jam pertama; lewat 6 jam melalui pengajuan ke kasir. Wajib serahkan KTP asli sebagai jaminan saat pengambilan alat.',
    },
    {
        number: '03',
        title: 'Jelajahi Alam & Lunasi saat Kembali',
        description:
            'Seluruh peralatan sudah bersih, wangi, dan siap pakai 100%. Selesai berkemah, kembalikan alat sesuai jadwal, lunasi sisa 50% biaya sewa, dan KTP jaminan langsung dikembalikan.',
    },
];

interface FeaturedReviewItem {
    id: number;
    customer_name: string;
    equipment_name: string;
    equipment_slug: string;
    rating: number;
    comment: string | null;
    created_at: string | null;
}

interface LandingProps {
    featuredEquipment?: CatalogEquipmentCardItem[];
    featuredReviews?: FeaturedReviewItem[];
}

export default function Landing({
    featuredEquipment = [],
    featuredReviews = [],
}: LandingProps) {
    return (
        <>
            <Head title="Buver Adventure — Sewa Perlengkapan Outdoor" />

            <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col px-6 lg:px-10">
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
                        Sewa perlengkapan outdoor ultralight dan higienis
                        berstandar ekspedisi. Siap antar langsung ke basecamp
                        atau meeting point Anda dengan garansi siap pakai 100%.
                    </p>

                    <div className="mt-8 flex justify-center sm:mt-9">
                        <Link
                            href={catalogIndex()}
                            prefetch
                            className={cn(
                                buttonVariants({ size: 'lg' }),
                                'h-12 gap-2.5 rounded-xl px-6 text-xs font-semibold has-data-[icon=inline-end]:pr-5 sm:text-sm',
                            )}
                        >
                            <span>Jelajahi Katalog Alat</span>
                            <ArrowRightIcon data-icon="inline-end" />
                        </Link>
                    </div>
                </section>

                <section
                    aria-label="Keunggulan layanan Buver Adventure"
                    className="grid grid-cols-1 gap-5 pb-6 sm:pb-8 lg:grid-cols-12 lg:pb-10"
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
                                    <span>Paket Ultralight Siap Pakai</span>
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
                                        <h2>Higienis &amp; Dikalibrasi</h2>
                                    </CardTitle>
                                    <CardDescription className="text-[13px] leading-relaxed">
                                        Peralatan dicuci dengan desinfektan ozon
                                        &amp; UV-C, siap pakai langsung di alam
                                        bebas tanpa repot membersihkan kembali.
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
                                        href={catalogIndex()}
                                        prefetch
                                        aria-label="Jelajahi katalog perlengkapan Buver Adventure"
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
                    className="py-14 sm:py-16 lg:py-18"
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
                    className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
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
                            Menjadi tempat sewa alat camping pilihan utama dan
                            terbesar di Indonesia dalam memenuhi kebutuhan
                            kegiatan camping.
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
                    id="mengapa-kami"
                    aria-labelledby="mengapa-kami-heading"
                    className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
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
                            Alasan ribuan pendaki dan komunitas mempercayakan
                            kebutuhan perlengkapan camping mereka kepada Buver
                            Adventure:
                        </p>
                    </div>

                    <div className="relative mx-auto mt-12 max-w-4xl sm:mt-14">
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
                                                    <h3>{item.title}</h3>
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
                    id="katalog"
                    aria-labelledby="katalog-pilihan-heading"
                    className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
                >
                    <div className="mx-auto max-w-3xl text-center">
                        <Badge
                            variant="outline"
                            className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                        >
                            Katalog Pilihan
                        </Badge>

                        <h2
                            id="katalog-pilihan-heading"
                            className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl"
                        >
                            Perlengkapan Siap Ekspedisi
                        </h2>

                        <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                            Cuplikan peralatan favorit pendaki Bandung. Cek stok
                            sesuai tanggal sewa dan gabungkan beberapa alat
                            dalam satu booking.
                        </p>
                    </div>

                    {featuredEquipment.length > 0 ? (
                        <>
                            <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-x-6 gap-y-10 sm:mt-14 sm:grid-cols-2 lg:grid-cols-3">
                                {featuredEquipment.map((item) => (
                                    <CatalogEquipmentCard
                                        key={item.id}
                                        equipment={item}
                                    />
                                ))}
                            </div>

                            <div className="mt-8 flex justify-center">
                                <Link
                                    href={catalogIndex()}
                                    prefetch
                                    className={cn(
                                        buttonVariants({
                                            variant: 'link',
                                            size: 'sm',
                                        }),
                                        'gap-1.5 text-muted-foreground hover:text-foreground',
                                    )}
                                >
                                    <span>Lihat Semua Katalog</span>
                                    <ArrowRightIcon data-icon="inline-end" />
                                </Link>
                            </div>
                        </>
                    ) : (
                        <div className="mx-auto mt-12 flex max-w-5xl flex-col items-center justify-center gap-3 rounded-2xl border border-dashed border-border px-6 py-14 text-center">
                            <p className="text-sm font-medium text-foreground">
                                Katalog alat sedang diperbarui.
                            </p>
                            <p className="text-xs text-muted-foreground">
                                Kunjungi halaman katalog untuk melihat daftar
                                perlengkapan terbaru.
                            </p>
                            <Link
                                href={catalogIndex()}
                                prefetch
                                className={buttonVariants({
                                    variant: 'link',
                                    size: 'sm',
                                })}
                            >
                                <span>Lihat Semua Katalog</span>
                                <ArrowRightIcon data-icon="inline-end" />
                            </Link>
                        </div>
                    )}
                </section>

                <section
                    id="cara-sewa"
                    aria-labelledby="cara-sewa-heading"
                    className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
                >
                    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
                        <div className="lg:col-span-5">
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
                                transparan agar Anda cukup fokus menikmati momen
                                di alam bebas.
                            </p>

                            <div className="mt-8">
                                <Link
                                    href={catalogIndex()}
                                    prefetch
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
                                                !isLastStep && 'pb-10 sm:pb-12',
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

                {featuredReviews.length > 0 && (
                    <section
                        id="ulasan"
                        aria-labelledby="ulasan-heading"
                        className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
                    >
                        <div className="mx-auto max-w-3xl text-center">
                            <Badge
                                variant="outline"
                                className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                            >
                                Ulasan Penyewa
                            </Badge>

                            <h2
                                id="ulasan-heading"
                                className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl"
                            >
                                Pengalaman Nyata di Lapangan
                            </h2>

                            <p className="mx-auto mt-4 max-w-2xl text-sm leading-relaxed text-muted-foreground sm:text-base">
                                Testimoni langsung dari penyewa yang telah
                                menggunakan perlengkapan Buver Adventure.
                            </p>
                        </div>

                        <div className="mx-auto mt-12 grid max-w-5xl grid-cols-1 gap-6 md:grid-cols-3">
                            {featuredReviews.map((review) => {
                                const initial =
                                    review.customer_name
                                        .trim()
                                        .charAt(0)
                                        .toUpperCase() || 'P';

                                return (
                                    <Card
                                        key={review.id}
                                        className="justify-between"
                                    >
                                        <CardContent className="flex flex-col gap-3">
                                            <StarRatingDisplay
                                                rating={review.rating}
                                                size="sm"
                                            />
                                            {review.comment && (
                                                <p className="text-sm leading-relaxed text-foreground">
                                                    &ldquo;{review.comment}
                                                    &rdquo;
                                                </p>
                                            )}
                                        </CardContent>
                                        <CardFooter className="flex items-center justify-between gap-3 border-t border-border pt-4">
                                            <div className="flex min-w-0 items-center gap-2.5">
                                                <Avatar className="size-8">
                                                    <AvatarFallback className="text-xs font-semibold">
                                                        {initial}
                                                    </AvatarFallback>
                                                </Avatar>
                                                <div className="flex min-w-0 flex-col">
                                                    <span className="truncate text-xs font-semibold text-foreground">
                                                        {review.customer_name}
                                                    </span>
                                                    <Link
                                                        href={catalogShow(
                                                            review.equipment_slug,
                                                        )}
                                                        prefetch
                                                        className="truncate text-[11px] text-muted-foreground hover:text-foreground hover:underline"
                                                    >
                                                        {review.equipment_name}
                                                    </Link>
                                                </div>
                                            </div>
                                        </CardFooter>
                                    </Card>
                                );
                            })}
                        </div>
                    </section>
                )}

                <section
                    aria-labelledby="cta-heading"
                    className="py-14 sm:py-16 lg:py-18"
                >
                    <div className="grid w-full grid-cols-1 overflow-hidden rounded-3xl border border-neutral-800/80 bg-neutral-950 text-white shadow-sm md:grid-cols-12 dark:border-border dark:bg-card dark:text-card-foreground">
                        <div className="relative aspect-[16/10] w-full overflow-hidden md:col-span-5 md:aspect-auto md:min-h-[320px] lg:min-h-[360px]">
                            <ProgressiveImage
                                src={ctaPineCampImage}
                                placeholder={heroImagePlaceholders.ctaCamp}
                                alt="Tenda dan peralatan camping Buver Adventure di hutan pinus pagi hari"
                                width={960}
                                height={720}
                                loading="lazy"
                                containerClassName="md:absolute md:inset-0"
                            />
                        </div>

                        <div className="flex flex-col justify-center gap-5 px-7 py-9 sm:px-10 sm:py-12 md:col-span-7 lg:px-16 lg:py-16">
                            <div className="flex flex-col gap-2">
                                <p className="text-sm font-semibold tracking-tight text-white/90 dark:text-foreground">
                                    Siap Berangkat?
                                </p>

                                <h2
                                    id="cta-heading"
                                    className="text-3xl font-bold tracking-[-0.03em] text-white sm:text-4xl dark:text-foreground"
                                >
                                    Mulai Petualanganmu
                                </h2>
                            </div>

                            <p className="max-w-xl text-sm leading-relaxed text-neutral-400 sm:text-base dark:text-muted-foreground">
                                Lengkapi perjalanan solo maupun ekspedisi grup
                                dengan 105+ perlengkapan outdoor bersih, wangi,
                                dan siap pakai. Cek stok sesuai tanggal sewa dan
                                pesan langsung tanpa ribet.
                            </p>

                            <div className="pt-2">
                                <Link
                                    href={catalogIndex()}
                                    prefetch
                                    className={cn(
                                        buttonVariants({ size: 'lg' }),
                                        'h-11 gap-2 rounded-xl bg-white px-6 text-sm font-semibold text-neutral-950 hover:bg-neutral-200 has-data-[icon=inline-end]:pr-5 dark:bg-primary dark:text-primary-foreground dark:hover:bg-primary/90',
                                    )}
                                >
                                    <span>Lihat Katalog Alat</span>
                                    <ArrowRightIcon data-icon="inline-end" />
                                </Link>
                            </div>
                        </div>
                    </div>
                </section>

                <ContactSection />

                <LandingFooter />
            </div>
        </>
    );
}
