import { useForm } from '@inertiajs/react';
import type { SubmitEvent } from 'react';
import { useState } from 'react';
import StaffController from '@/actions/App/Http/Controllers/StaffController';
import { FormLabel } from '@/components/form-label';
import InputError from '@/components/input-error';
import PasswordInput from '@/components/password-input';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
    Sheet,
    SheetClose,
    SheetContent,
    SheetDescription,
    SheetFooter,
    SheetHeader,
    SheetTitle,
} from '@/components/ui/sheet';
import { Spinner } from '@/components/ui/spinner';
import type { UserRole } from '@/types';

export type StaffMember = {
    id: number;
    name: string;
    email: string;
    phone_number: string | null;
    role: UserRole;
    role_label: string;
    is_active: boolean;
};

export type RoleOption = {
    value: UserRole;
    label: string;
};

type Props = {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    staff: StaffMember | null;
    roleOptions: RoleOption[];
    isEditingSelf: boolean;
};

type FormBodyProps = {
    staff: StaffMember | null;
    roleOptions: RoleOption[];
    isEditingSelf: boolean;
    onClose: () => void;
    onProcessingChange: (processing: boolean) => void;
};

function StaffFormBody({
    staff,
    roleOptions,
    isEditingSelf,
    onClose,
    onProcessingChange,
}: FormBodyProps) {
    const [targetStaff] = useState(staff);
    const [targetIsEditingSelf] = useState(isEditingSelf);
    const isEditing = targetStaff !== null;
    const defaultRole = roleOptions[0]?.value ?? 'cashier';

    const form = useForm({
        name: targetStaff?.name ?? '',
        email: targetStaff?.email ?? '',
        phone_number: targetStaff?.phone_number ?? '',
        role: (targetStaff?.role ?? defaultRole) as string,
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (event: SubmitEvent<HTMLFormElement>) => {
        event.preventDefault();

        if (form.processing) {
            return;
        }

        const options = {
            preserveScroll: true,
            onStart: () => {
                onProcessingChange(true);
            },
            onSuccess: () => {
                onClose();
            },
            onFinish: () => {
                onProcessingChange(false);
            },
        };

        if (isEditing) {
            form.submit(StaffController.update(targetStaff.id), options);

            return;
        }

        form.submit(StaffController.store(), options);
    };

    const selectItems = roleOptions.map((option) => ({
        label: option.label,
        value: option.value,
    }));

    return (
        <>
            <SheetHeader className="pr-12">
                <SheetTitle>
                    {isEditing ? 'Edit Akun Staf' : 'Tambah Akun Staf'}
                </SheetTitle>
                <SheetDescription>
                    {isEditing
                        ? 'Perbarui data profil, peran, atau kata sandi akun staf.'
                        : 'Buat akun staf baru. Akun akan langsung aktif dan terverifikasi untuk login.'}
                </SheetDescription>
            </SheetHeader>

            <Separator />

            <form
                onSubmit={handleSubmit}
                className="flex min-h-0 flex-1 flex-col"
            >
                <div className="flex flex-1 flex-col gap-4 overflow-y-auto p-4">
                    <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="staff-name" required>
                            Nama lengkap
                        </FormLabel>
                        <Input
                            id="staff-name"
                            name="name"
                            value={form.data.name}
                            onChange={(event) =>
                                form.setData('name', event.target.value)
                            }
                            placeholder="Contoh: Budi Santoso"
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.name)}
                            required
                            autoFocus
                        />
                        <InputError message={form.errors.name} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="staff-email" required>
                            Alamat email
                        </FormLabel>
                        <Input
                            id="staff-email"
                            type="email"
                            name="email"
                            value={form.data.email}
                            onChange={(event) =>
                                form.setData('email', event.target.value)
                            }
                            placeholder="staf@contoh.test"
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.email)}
                            required
                        />
                        <InputError message={form.errors.email} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="staff-phone" optional>
                            No. Telepon
                        </FormLabel>
                        <Input
                            id="staff-phone"
                            type="tel"
                            name="phone_number"
                            value={form.data.phone_number}
                            onChange={(event) =>
                                form.setData('phone_number', event.target.value)
                            }
                            placeholder="081234567890"
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.phone_number)}
                        />
                        <InputError message={form.errors.phone_number} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <FormLabel htmlFor="staff-role" required>
                            Peran
                        </FormLabel>
                        <Select
                            items={selectItems}
                            value={form.data.role}
                            onValueChange={(value) => {
                                if (value) {
                                    form.setData('role', value);
                                }
                            }}
                            disabled={targetIsEditingSelf || form.processing}
                        >
                            <SelectTrigger
                                id="staff-role"
                                className="w-full"
                                aria-invalid={Boolean(form.errors.role)}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent alignItemWithTrigger={false}>
                                <SelectGroup>
                                    {selectItems.map((item) => (
                                        <SelectItem
                                            key={item.value}
                                            value={item.value}
                                        >
                                            {item.label}
                                        </SelectItem>
                                    ))}
                                </SelectGroup>
                            </SelectContent>
                        </Select>
                        {targetIsEditingSelf && (
                            <p className="text-xs text-muted-foreground">
                                Peran akun Anda sendiri tidak dapat diubah.
                            </p>
                        )}
                        <InputError message={form.errors.role} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <FormLabel
                            htmlFor="staff-password"
                            required={!isEditing}
                            optional={isEditing}
                        >
                            {isEditing ? 'Kata sandi baru' : 'Kata sandi'}
                        </FormLabel>
                        <PasswordInput
                            id="staff-password"
                            name="password"
                            value={form.data.password}
                            onChange={(event) =>
                                form.setData('password', event.target.value)
                            }
                            placeholder={
                                isEditing
                                    ? 'Kosongkan jika tetap'
                                    : 'Minimal 8 karakter'
                            }
                            autoComplete="new-password"
                            disabled={form.processing}
                            aria-invalid={Boolean(form.errors.password)}
                            required={!isEditing}
                        />
                        <InputError message={form.errors.password} />
                    </div>

                    <div className="flex flex-col gap-2">
                        <FormLabel
                            htmlFor="staff-password-confirmation"
                            required={
                                !isEditing || form.data.password.length > 0
                            }
                            optional={
                                isEditing && form.data.password.length === 0
                            }
                        >
                            Konfirmasi kata sandi
                        </FormLabel>
                        <PasswordInput
                            id="staff-password-confirmation"
                            name="password_confirmation"
                            value={form.data.password_confirmation}
                            onChange={(event) =>
                                form.setData(
                                    'password_confirmation',
                                    event.target.value,
                                )
                            }
                            placeholder="Ulangi kata sandi"
                            autoComplete="new-password"
                            disabled={form.processing}
                            aria-invalid={Boolean(
                                form.errors.password_confirmation,
                            )}
                            required={
                                !isEditing || form.data.password.length > 0
                            }
                        />
                        <InputError
                            message={form.errors.password_confirmation}
                        />
                    </div>
                </div>

                <Separator />

                <SheetFooter>
                    <Button type="submit" disabled={form.processing}>
                        {form.processing && (
                            <Spinner data-icon="inline-start" />
                        )}
                        {isEditing ? 'Simpan Perubahan' : 'Tambah Staf'}
                    </Button>
                    <SheetClose
                        render={
                            <Button
                                type="button"
                                variant="outline"
                                disabled={form.processing}
                            />
                        }
                    >
                        Batal
                    </SheetClose>
                </SheetFooter>
            </form>
        </>
    );
}

export function StaffFormSheet({
    open,
    onOpenChange,
    staff,
    roleOptions,
    isEditingSelf,
}: Props) {
    const [previousOpen, setPreviousOpen] = useState(open);
    const [sessionKey, setSessionKey] = useState(0);
    const [isProcessing, setIsProcessing] = useState(false);

    if (open !== previousOpen) {
        setPreviousOpen(open);

        if (open) {
            setSessionKey((previous) => previous + 1);
            setIsProcessing(false);
        }
    }

    return (
        <Sheet
            open={open}
            onOpenChange={(nextOpen) => {
                if (!isProcessing) {
                    onOpenChange(nextOpen);
                }
            }}
        >
            <SheetContent
                side="right"
                className="gap-0 data-[side=right]:w-full data-[side=right]:sm:max-w-md"
            >
                <StaffFormBody
                    key={sessionKey}
                    staff={staff}
                    roleOptions={roleOptions}
                    isEditingSelf={isEditingSelf}
                    onClose={() => onOpenChange(false)}
                    onProcessingChange={setIsProcessing}
                />
            </SheetContent>
        </Sheet>
    );
}
