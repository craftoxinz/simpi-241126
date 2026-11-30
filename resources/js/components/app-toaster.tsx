import type { ComponentProps } from 'react';
import { Toaster } from '@/components/ui/toast';
import { useFlashToast } from '@/hooks/use-flash-toast';

export function AppToaster({
    children,
    ...props
}: ComponentProps<typeof Toaster>) {
    useFlashToast();

    return <Toaster {...props}>{children}</Toaster>;
}
