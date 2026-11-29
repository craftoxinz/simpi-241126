import BrandLogo from '@/components/brand-logo';

export default function AppLogo() {
    return (
        <BrandLogo
            size="sm"
            className="min-w-0"
            wordmarkClassName="truncate group-data-[collapsible=icon]:hidden"
        />
    );
}
