import { Head, useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import {
    edit as staffStoreSettingsEdit,
    update as staffStoreSettingsUpdate,
} from '@/routes/staff/store-settings';

interface StoreSettingsData {
    store_name: string;
    store_address: string;
    store_operating_hours: string;
    store_whatsapp: string;
    payment_bank_name: string;
    payment_account_number: string;
    payment_account_holder: string;
    payment_instructions: string;
    down_payment_percent: number;
    self_cancel_hours: number;
}

interface Props {
    settings: StoreSettingsData;
}

export default function StaffStoreSettingsEdit({ settings }: Props) {
    const { data, setData, put, processing, errors } =
        useForm<StoreSettingsData>(settings);

    function handleSubmit(event: FormEvent<HTMLFormElement>): void {
        event.preventDefault();

        put(staffStoreSettingsUpdate.url(), {
            preserveScroll: true,
        });
    }

    return (
        <>
            <Head title="Pengaturan Toko" />

            <div className="flex flex-1 flex-col gap-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold tracking-tight">
                        Pengaturan Toko
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        Kelola identitas toko, rekening transfer DP, dan aturan
                        penyewaan yang tampil pada checkout &amp; invoice.
                    </p>
                </div>

                <form
                    onSubmit={handleSubmit}
                    className="flex max-w-3xl flex-col gap-6"
                >
                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-base">
                                Informasi Toko
                            </CardTitle>
                            <CardDescription>
                                Ditampilkan pada invoice penyewa dan informasi
                                pengambilan alat.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="store_name">
                                        Nama Toko
                                    </Label>
                                    <Input
                                        id="store_name"
                                        value={data.store_name}
                                        onChange={(e) =>
                                            setData(
                                                'store_name',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError message={errors.store_name} />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="store_whatsapp">
                                        WhatsApp Toko
                                    </Label>
                                    <Input
                                        id="store_whatsapp"
                                        value={data.store_whatsapp}
                                        onChange={(e) =>
                                            setData(
                                                'store_whatsapp',
                                                e.target.value,
                                            )
                                        }
                                        placeholder="+62 812-3456-7890"
                                        required
                                    />
                                    <InputError
                                        message={errors.store_whatsapp}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="store_address">
                                    Alamat / Lokasi Pengambilan
                                </Label>
                                <Input
                                    id="store_address"
                                    value={data.store_address}
                                    onChange={(e) =>
                                        setData('store_address', e.target.value)
                                    }
                                    required
                                />
                                <InputError message={errors.store_address} />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="store_operating_hours">
                                    Jam Operasional
                                </Label>
                                <Input
                                    id="store_operating_hours"
                                    value={data.store_operating_hours}
                                    onChange={(e) =>
                                        setData(
                                            'store_operating_hours',
                                            e.target.value,
                                        )
                                    }
                                    placeholder="Setiap hari, 08.00 – 21.00 WIB"
                                    required
                                />
                                <InputError
                                    message={errors.store_operating_hours}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-base">
                                Rekening Pembayaran DP
                            </CardTitle>
                            <CardDescription>
                                Tujuan transfer DP yang ditampilkan kepada
                                penyewa setelah checkout.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4">
                            <div className="grid gap-4 sm:grid-cols-3">
                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment_bank_name">
                                        Nama Bank
                                    </Label>
                                    <Input
                                        id="payment_bank_name"
                                        value={data.payment_bank_name}
                                        onChange={(e) =>
                                            setData(
                                                'payment_bank_name',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError
                                        message={errors.payment_bank_name}
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment_account_number">
                                        Nomor Rekening
                                    </Label>
                                    <Input
                                        id="payment_account_number"
                                        value={data.payment_account_number}
                                        onChange={(e) =>
                                            setData(
                                                'payment_account_number',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError
                                        message={errors.payment_account_number}
                                    />
                                </div>

                                <div className="grid gap-1.5">
                                    <Label htmlFor="payment_account_holder">
                                        Atas Nama
                                    </Label>
                                    <Input
                                        id="payment_account_holder"
                                        value={data.payment_account_holder}
                                        onChange={(e) =>
                                            setData(
                                                'payment_account_holder',
                                                e.target.value,
                                            )
                                        }
                                        required
                                    />
                                    <InputError
                                        message={errors.payment_account_holder}
                                    />
                                </div>
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="payment_instructions">
                                    Instruksi Transfer
                                </Label>
                                <Textarea
                                    id="payment_instructions"
                                    rows={2}
                                    value={data.payment_instructions}
                                    onChange={(e) =>
                                        setData(
                                            'payment_instructions',
                                            e.target.value,
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={errors.payment_instructions}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader className="pb-4">
                            <CardTitle className="text-base">
                                Aturan Sewa
                            </CardTitle>
                            <CardDescription>
                                Berlaku untuk pesanan baru yang dibuat setelah
                                pengaturan disimpan.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 sm:grid-cols-2">
                            <div className="grid gap-1.5">
                                <Label htmlFor="down_payment_percent">
                                    Persentase DP (%)
                                </Label>
                                <Input
                                    id="down_payment_percent"
                                    type="number"
                                    min={10}
                                    max={100}
                                    value={data.down_payment_percent}
                                    onChange={(e) =>
                                        setData(
                                            'down_payment_percent',
                                            Number(e.target.value),
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={errors.down_payment_percent}
                                />
                            </div>

                            <div className="grid gap-1.5">
                                <Label htmlFor="self_cancel_hours">
                                    Batas Pembatalan Mandiri (Jam)
                                </Label>
                                <Input
                                    id="self_cancel_hours"
                                    type="number"
                                    min={1}
                                    max={72}
                                    value={data.self_cancel_hours}
                                    onChange={(e) =>
                                        setData(
                                            'self_cancel_hours',
                                            Number(e.target.value),
                                        )
                                    }
                                    required
                                />
                                <InputError
                                    message={errors.self_cancel_hours}
                                />
                            </div>
                        </CardContent>
                    </Card>

                    <div className="flex justify-end">
                        <Button type="submit" disabled={processing}>
                            {processing ? 'Menyimpan...' : 'Simpan Pengaturan'}
                        </Button>
                    </div>
                </form>
            </div>
        </>
    );
}

StaffStoreSettingsEdit.layout = {
    breadcrumbs: [
        { title: 'Kelola Akun', href: '#' },
        { title: 'Pengaturan Toko', href: staffStoreSettingsEdit.url() },
    ],
};
