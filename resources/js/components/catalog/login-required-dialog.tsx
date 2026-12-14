import { Link } from '@inertiajs/react';
import { LogInIcon } from 'lucide-react';
import { buttonVariants } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { cn } from '@/lib/utils';
import { login, register } from '@/routes';

export type LoginPromptIntent = 'rent' | 'bag';

interface LoginRequiredDialogProps {
    open: boolean;
    onOpenChange: (open: boolean) => void;
    intent: LoginPromptIntent;
    equipmentName?: string;
    redirectTo: string;
}

export function LoginRequiredDialog({
    open,
    onOpenChange,
    intent,
    equipmentName,
    redirectTo,
}: LoginRequiredDialogProps) {
    const isRentIntent = intent === 'rent';
    const title = isRentIntent
        ? 'Masuk untuk Mulai Menyewa'
        : 'Masuk untuk Menyimpan ke Tas Sewa';
    const description = isRentIntent
        ? equipmentName
            ? `Silakan masuk atau daftar akun penyewa terlebih dahulu untuk menyewa ${equipmentName} dan melanjutkan ke halaman checkout.`
            : 'Silakan masuk atau daftar akun penyewa terlebih dahulu sebelum melakukan sewa atau checkout.'
        : equipmentName
          ? `Silakan masuk atau daftar akun penyewa terlebih dahulu agar ${equipmentName} dapat disimpan ke Tas Sewa Anda.`
          : 'Silakan masuk atau daftar akun penyewa terlebih dahulu untuk menyimpan alat ke Tas Sewa.';

    const loginHref = login({ query: { redirect: redirectTo } });
    const registerHref = register({ query: { redirect: redirectTo } });

    return (
        <Dialog open={open} onOpenChange={onOpenChange}>
            <DialogContent className="sm:max-w-sm">
                <DialogHeader className="items-center text-center">
                    <div className="mb-1 flex size-11 items-center justify-center rounded-xl bg-muted text-foreground">
                        <LogInIcon aria-hidden="true" className="size-5" />
                    </div>
                    <DialogTitle className="text-base font-semibold">
                        {title}
                    </DialogTitle>
                    <DialogDescription className="text-center text-sm leading-relaxed">
                        {description}
                    </DialogDescription>
                </DialogHeader>

                <DialogFooter className="flex-col gap-2 sm:flex-row">
                    <Link
                        href={registerHref}
                        onClick={() => onOpenChange(false)}
                        className={cn(
                            buttonVariants({ variant: 'outline', size: 'lg' }),
                            'w-full flex-1 rounded-lg text-sm font-medium',
                        )}
                    >
                        Daftar Akun
                    </Link>

                    <Link
                        href={loginHref}
                        onClick={() => onOpenChange(false)}
                        className={cn(
                            buttonVariants({ size: 'lg' }),
                            'w-full flex-1 rounded-lg text-sm font-medium',
                        )}
                    >
                        Masuk
                    </Link>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
