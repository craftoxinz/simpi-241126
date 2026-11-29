import type { VisitOptions } from '@inertiajs/core';
import { Link, router, usePage } from '@inertiajs/react';
import { ArrowRightIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import ProgressiveImage from '@/components/progressive-image';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { cn } from '@/lib/utils';
import { home, login, register } from '@/routes';
import type { AuthLayoutProps } from '@/types';
import pineForestMorningImage from '../../../images/auth/pine-forest-morning.webp';
import starryRidgeCampImage from '../../../images/auth/starry-ridge-camp.webp';
import volcanoSummitRidgeImage from '../../../images/auth/volcano-summit-ridge.webp';

const showcaseSlides = [
    {
        image: starryRidgeCampImage,
        placeholder:
            'data:image/webp;base64,UklGRqoAAABXRUJQVlA4IJ4AAACwBQCdASogACsAPt1cpEyopSOiMBqqqRAbiWIAwoA6en8wZDrD0SvROFNqDi/2wUCgXAYkI8AA/vQpKshnbCywM2H92dotMvf9etLZsjgVWQt+VoPHB6vt9qWy+IdLa9Haqku0FeTJr87yjbl3JAgJHckmolVPnRuQxebdR62OataBbZtd4Tqcs4wG0GeBXFGH8oCuC1F7nUURCAAAAA==',
        alt: 'Tenda ekspedisi menyala hangat di punggungan gunung di atas lautan awan saat senja',
        caption: 'Abadikan Momen,\nRangkai Cerita di Puncak',
    },
    {
        image: pineForestMorningImage,
        placeholder:
            'data:image/webp;base64,UklGRtQAAABXRUJQVlA4IMgAAADwBgCdASogACsAPt1oqVEopaOipWsxEBuJYwDMT2l9lgXBux6b5x+BH50OaKG2q3h0AURXlT/GwEv5Uef6ikTAAPz+RdtiYs+DTulEZ99z3ckTCPhk7UKMID1w4QXo5dcCRvFAR2jVEx3FwfsH6jxvYmkdO8UCm/bgSWcAp5fUDHzKFopb8KgT5XSvsifKFaOR09wZw06srxtEnK8iJvDvZB1Rc4WymiMQKUCRUerZjb/CgJAkCFn1EKuI0Ps0aQhugN2qAp8AAA==',
        alt: 'Tenda kamping dan teko hangat di tengah hutan pinus berkabut saat matahari pagi',
        caption: 'Bersih, Terawat,\nSiap Setiap Pendakian',
    },
    {
        image: volcanoSummitRidgeImage,
        placeholder:
            'data:image/webp;base64,UklGRtYAAABXRUJQVlA4IMoAAABQBgCdASogACsAPt1Wpk0opCOiMBqqqRAbiUAWHYpGc8fKVNl/eKHQ0/IFL75MnLQKT7qCEe0wrRX6QAD++Gf1ZzrHqs2ULFXDQVQhJqmEaO2x2U8Il7evtRlBShrCekv+ObxguIJErIk3vWVyLWuP17fs4BeXWrHdqNsRI1uavwo0GW+qvsmoCQI1j3h+wmS8KguW6svOALw0L0GrAm54AP0Du5a76e56nHcUT6VyfCxQD5bbY2MuUxNbI2MmRviPWzqrZwAAAAAA',
        alt: 'Pendaki berdiri di jalur punggungan kawah gunung menghadap lautan awan keemasan',
        caption: 'Perlengkapan Ultralight,\nJelajah Tanpa Batas',
    },
];

export default function AuthShowcaseLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { component } = usePage();
    const [activeSlide, setActiveSlide] = useState(0);

    const activeTab = component === 'auth/register' ? 'register' : 'login';

    useEffect(() => {
        const timer = window.setInterval(() => {
            setActiveSlide((current) => (current + 1) % showcaseSlides.length);
        }, 5000);

        return () => window.clearInterval(timer);
    }, []);

    const currentSlide = showcaseSlides[activeSlide];

    const handleTabChange = (value: unknown) => {
        if (value === activeTab) {
            return;
        }

        const visitOptions = {
            preserveScroll: true,
            replace: true,
        } satisfies VisitOptions;

        if (value === 'login') {
            router.visit(login(), visitOptions);
        } else if (value === 'register') {
            router.visit(register(), visitOptions);
        }
    };

    const prefetchTab = (tab: 'login' | 'register') => {
        if (activeTab === tab) {
            return;
        }

        router.prefetch(tab === 'login' ? login() : register());
    };

    return (
        <div className="flex min-h-svh w-full flex-col bg-background p-4 sm:p-5">
            <div className="flex items-center justify-between lg:hidden">
                <Link href={home()} className="inline-flex items-center gap-2">
                    <span className="flex size-8 items-center justify-center rounded-lg bg-foreground text-background">
                        <svg
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.9"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            className="size-4"
                            aria-hidden="true"
                        >
                            <path d="M4 18.5 9.2 7.5l2.8 4.5 2.8-4.5L20 18.5Z" />
                        </svg>
                    </span>
                    <span className="text-sm tracking-tight">
                        <span className="font-bold text-foreground">Buver</span>{' '}
                        <span className="font-normal text-muted-foreground">
                            Adventure
                        </span>
                    </span>
                </Link>

                <Link
                    href={home()}
                    className="inline-flex items-center gap-1.5 rounded-md border border-border bg-muted/60 px-3 py-1.5 text-xs font-medium text-foreground transition-colors hover:bg-muted"
                >
                    <span>Kembali ke beranda</span>
                    <ArrowRightIcon className="size-3.5" />
                </Link>
            </div>

            <div className="grid w-full flex-1 grid-cols-1 items-center lg:grid-cols-2 lg:items-stretch">
                <div className="relative hidden h-full min-h-[600px] w-full flex-col justify-between overflow-hidden rounded-2xl bg-neutral-950 p-8 text-white lg:flex">
                    {showcaseSlides.map((slide, index) => (
                        <ProgressiveImage
                            key={slide.image}
                            src={slide.image}
                            placeholder={slide.placeholder}
                            alt={slide.alt}
                            width={1344}
                            height={1800}
                            fetchPriority={index === 0 ? 'high' : undefined}
                            containerClassName={cn(
                                'pointer-events-none absolute inset-0 bg-neutral-950 transition-opacity duration-700',
                                index === activeSlide
                                    ? 'opacity-100'
                                    : 'opacity-0',
                            )}
                        />
                    ))}

                    <div className="pointer-events-none absolute inset-0 bg-linear-to-b from-black/45 via-transparent to-black/75" />

                    <div className="relative z-10 flex items-center justify-between gap-4">
                        <Link
                            href={home()}
                            className="inline-flex items-center gap-2.5"
                        >
                            <span className="flex size-8 items-center justify-center rounded-lg bg-white text-neutral-950">
                                <svg
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.9"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                    className="size-4"
                                    aria-hidden="true"
                                >
                                    <path d="M4 18.5 9.2 7.5l2.8 4.5 2.8-4.5L20 18.5Z" />
                                </svg>
                            </span>
                            <span className="text-sm tracking-tight text-white">
                                <span className="font-bold">Buver</span>{' '}
                                <span className="font-normal text-white/75">
                                    Adventure
                                </span>
                            </span>
                        </Link>

                        <Link
                            href={home()}
                            className="inline-flex items-center gap-1.5 rounded-md bg-white/15 px-3 py-1.5 text-xs font-medium text-white ring-1 ring-white/20 backdrop-blur-md transition-colors hover:bg-white/25"
                        >
                            <span>Kembali ke beranda</span>
                            <ArrowRightIcon className="size-3.5" />
                        </Link>
                    </div>

                    <div className="relative z-10 pb-1 text-center">
                        <p className="text-xl leading-snug font-medium tracking-tight whitespace-pre-line text-white xl:text-2xl">
                            {currentSlide.caption}
                        </p>

                        <div
                            role="tablist"
                            aria-label="Slide galeri Buver Adventure"
                            className="mt-5 flex items-center justify-center gap-2"
                        >
                            {showcaseSlides.map((slide, index) => {
                                const isActive = index === activeSlide;

                                return (
                                    <button
                                        key={slide.image}
                                        type="button"
                                        role="tab"
                                        aria-selected={isActive}
                                        aria-label={`Tampilkan slide ${index + 1}`}
                                        onClick={() => setActiveSlide(index)}
                                        className={cn(
                                            'h-1 rounded-full transition-all duration-300',
                                            isActive
                                                ? 'w-8 bg-white'
                                                : 'w-5 bg-white/35 hover:bg-white/60',
                                        )}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </div>

                <div className="flex items-center justify-center px-2 py-8 sm:px-6 lg:px-12">
                    <div className="mx-auto flex w-full max-w-sm flex-col gap-6">
                        {(title || description) && (
                            <div className="flex flex-col items-center gap-2 text-center">
                                {title && (
                                    <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                                        {title}
                                    </h1>
                                )}
                                {description && (
                                    <p className="text-sm text-balance text-muted-foreground">
                                        {description}
                                    </p>
                                )}
                            </div>
                        )}

                        <Tabs
                            value={activeTab}
                            onValueChange={handleTabChange}
                            className="gap-6"
                        >
                            <TabsList
                                variant="line"
                                className="w-full gap-0 border-b border-border p-0"
                            >
                                <TabsTrigger
                                    value="login"
                                    onMouseEnter={() => prefetchTab('login')}
                                    onFocus={() => prefetchTab('login')}
                                    className="h-full rounded-none pb-2 group-data-horizontal/tabs:after:-bottom-0.5"
                                >
                                    Masuk
                                </TabsTrigger>
                                <TabsTrigger
                                    value="register"
                                    onMouseEnter={() => prefetchTab('register')}
                                    onFocus={() => prefetchTab('register')}
                                    className="h-full rounded-none pb-2 group-data-horizontal/tabs:after:-bottom-0.5"
                                >
                                    Daftar
                                </TabsTrigger>
                            </TabsList>

                            <TabsContent value="login">
                                {activeTab === 'login' ? children : null}
                            </TabsContent>
                            <TabsContent value="register">
                                {activeTab === 'register' ? children : null}
                            </TabsContent>
                        </Tabs>
                    </div>
                </div>
            </div>
        </div>
    );
}
