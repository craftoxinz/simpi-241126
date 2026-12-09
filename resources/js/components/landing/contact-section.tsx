import {
    CheckCircle2Icon,
    ClockIcon,
    type LucideIcon,
    MailIcon,
    MapPinIcon,
    PhoneIcon,
} from 'lucide-react';
import { type FormEvent, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Field, FieldGroup, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';

interface ContactInfoItem {
    label: string;
    value: string;
    href?: string;
    icon: LucideIcon;
}

const CONTACT_INFO_ITEMS: ContactInfoItem[] = [
    {
        label: 'Email',
        value: 'halo@buveradventure.id',
        href: 'mailto:halo@buveradventure.id',
        icon: MailIcon,
    },
    {
        label: 'Telepon / WhatsApp',
        value: '+62 812-3456-7890',
        href: 'tel:+6281234567890',
        icon: PhoneIcon,
    },
    {
        label: 'Alamat',
        value: 'Bandung — Kurdi, Antapani & Katapang',
        icon: MapPinIcon,
    },
    {
        label: 'Jam Operasional',
        value: 'Setiap hari, 08.00 – 21.00 WIB',
        icon: ClockIcon,
    },
];

const INITIAL_FORM_STATE = {
    name: '',
    email: '',
    phone: '',
    message: '',
};

export function ContactSection() {
    const [form, setForm] = useState(INITIAL_FORM_STATE);
    const [submitted, setSubmitted] = useState(false);

    const handleFieldChange = (
        field: keyof typeof INITIAL_FORM_STATE,
        value: string,
    ): void => {
        setForm((current) => ({ ...current, [field]: value }));

        if (submitted) {
            setSubmitted(false);
        }
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>): void => {
        event.preventDefault();
        setSubmitted(true);
        setForm(INITIAL_FORM_STATE);
    };

    return (
        <section
            id="kontak"
            aria-labelledby="kontak-heading"
            className="scroll-mt-12 py-14 sm:py-16 lg:py-18"
        >
            <div className="mx-auto grid max-w-5xl grid-cols-1 gap-12 lg:grid-cols-12 lg:items-start lg:gap-16">
                <div className="flex flex-col gap-8 lg:col-span-5">
                    <div className="flex flex-col items-start">
                        <Badge
                            variant="outline"
                            className="h-7 px-3.5 text-[11px] font-semibold tracking-[0.12em] uppercase"
                        >
                            Kontak
                        </Badge>

                        <h2
                            id="kontak-heading"
                            className="mt-5 text-3xl font-bold tracking-[-0.03em] text-foreground sm:text-4xl lg:text-5xl lg:leading-[1.1]"
                        >
                            Hubungi Tim Kami
                        </h2>

                        <p className="mt-4 text-sm leading-relaxed text-muted-foreground sm:text-base">
                            Punya pertanyaan seputar ketersediaan alat, paket
                            grup, atau layanan antar-jemput? Silakan isi
                            formulir di samping. Tim kami berupaya merespons
                            maksimal dalam 1 hari kerja.
                        </p>
                    </div>

                    <div className="flex flex-col gap-5">
                        {CONTACT_INFO_ITEMS.map((item) => {
                            const InfoIcon = item.icon;

                            return (
                                <div
                                    key={item.label}
                                    className="flex items-center gap-4"
                                >
                                    <span className="flex size-11 shrink-0 items-center justify-center rounded-md border border-border bg-background text-foreground">
                                        <InfoIcon
                                            aria-hidden="true"
                                            className="size-4"
                                        />
                                    </span>

                                    <div className="flex min-w-0 flex-col gap-0.5">
                                        <p className="text-sm font-semibold text-foreground">
                                            {item.label}
                                        </p>
                                        {item.href ? (
                                            <a
                                                href={item.href}
                                                className="truncate text-sm text-muted-foreground transition-colors hover:text-foreground"
                                            >
                                                {item.value}
                                            </a>
                                        ) : (
                                            <p className="text-sm text-muted-foreground">
                                                {item.value}
                                            </p>
                                        )}
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="flex w-full flex-col gap-5 lg:col-span-6 lg:col-start-7"
                >
                    <FieldGroup className="gap-4">
                        <Field className="gap-2">
                            <FieldLabel htmlFor="contact-name">Nama</FieldLabel>
                            <Input
                                id="contact-name"
                                name="name"
                                type="text"
                                autoComplete="name"
                                placeholder="Nama lengkap Anda"
                                required
                                value={form.name}
                                onChange={(event) =>
                                    handleFieldChange(
                                        'name',
                                        event.target.value,
                                    )
                                }
                                className="h-10"
                            />
                        </Field>

                        <Field className="gap-2">
                            <FieldLabel htmlFor="contact-email">
                                Email
                            </FieldLabel>
                            <Input
                                id="contact-email"
                                name="email"
                                type="email"
                                autoComplete="email"
                                placeholder="nama@email.com"
                                required
                                value={form.email}
                                onChange={(event) =>
                                    handleFieldChange(
                                        'email',
                                        event.target.value,
                                    )
                                }
                                className="h-10"
                            />
                        </Field>

                        <Field className="gap-2">
                            <FieldLabel htmlFor="contact-phone">
                                Telepon
                            </FieldLabel>
                            <Input
                                id="contact-phone"
                                name="phone"
                                type="tel"
                                autoComplete="tel"
                                placeholder="08xx-xxxx-xxxx"
                                value={form.phone}
                                onChange={(event) =>
                                    handleFieldChange(
                                        'phone',
                                        event.target.value,
                                    )
                                }
                                className="h-10"
                            />
                        </Field>

                        <Field className="gap-2">
                            <FieldLabel htmlFor="contact-message">
                                Pesan
                            </FieldLabel>
                            <Textarea
                                id="contact-message"
                                name="message"
                                rows={4}
                                placeholder="Tulis kebutuhan alat, jumlah peserta, atau jadwal rencana perjalanan Anda..."
                                required
                                value={form.message}
                                onChange={(event) =>
                                    handleFieldChange(
                                        'message',
                                        event.target.value,
                                    )
                                }
                                className="min-h-28 resize-y"
                            />
                        </Field>
                    </FieldGroup>

                    {submitted && (
                        <Alert>
                            <CheckCircle2Icon />
                            <AlertTitle>Pesan terkirim</AlertTitle>
                            <AlertDescription>
                                Terima kasih telah menghubungi Buver Adventure.
                                Tim kami akan segera merespons.
                            </AlertDescription>
                        </Alert>
                    )}

                    <Button
                        type="submit"
                        size="lg"
                        className="h-11 w-full rounded-xl text-xs font-semibold sm:text-sm"
                    >
                        Kirim Pesan
                    </Button>
                </form>
            </div>
        </section>
    );
}
