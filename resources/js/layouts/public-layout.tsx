import type { ReactNode } from 'react';
import { PublicHeader } from '@/components/catalog/public-header';
import { RentalBagSheet } from '@/components/catalog/rental-bag-sheet';

export default function PublicLayout({ children }: { children: ReactNode }) {
    return (
        <div className="flex min-h-screen flex-col bg-background text-foreground selection:bg-foreground selection:text-background">
            <PublicHeader />

            <main className="flex-1 pb-14 sm:pb-16">{children}</main>

            <RentalBagSheet />
        </div>
    );
}
