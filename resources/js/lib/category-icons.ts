import type { LucideIcon } from 'lucide-react';
import {
    Backpack,
    Bed,
    Camera,
    Compass,
    Flame,
    Flashlight,
    Footprints,
    Lamp,
    Mountain,
    Package,
    Shield,
    Shirt,
    Tag,
    Tent,
    Trees,
    Utensils,
} from 'lucide-react';

export type CategoryIconOption = {
    value: string;
    label: string;
    icon: LucideIcon;
};

export const categoryIconOptions: readonly CategoryIconOption[] = [
    { value: 'tent', label: 'Tenda', icon: Tent },
    { value: 'backpack', label: 'Tas', icon: Backpack },
    { value: 'flame', label: 'Masak', icon: Flame },
    { value: 'mountain', label: 'Gunung', icon: Mountain },
    { value: 'bed', label: 'Tidur', icon: Bed },
    { value: 'flashlight', label: 'Senter', icon: Flashlight },
    { value: 'compass', label: 'Navigasi', icon: Compass },
    { value: 'footprints', label: 'Jalur', icon: Footprints },
    { value: 'utensils', label: 'Makan', icon: Utensils },
    { value: 'trees', label: 'Alam', icon: Trees },
    { value: 'lamp', label: 'Lentera', icon: Lamp },
    { value: 'shirt', label: 'Pakaian', icon: Shirt },
    { value: 'camera', label: 'Kamera', icon: Camera },
    { value: 'shield', label: 'Keamanan', icon: Shield },
    { value: 'package', label: 'Paket', icon: Package },
    { value: 'tag', label: 'Umum', icon: Tag },
];

const iconMap = new Map<string, LucideIcon>(
    categoryIconOptions.map((option) => [option.value, option.icon]),
);

export function resolveCategoryIcon(
    name: string | null | undefined,
): LucideIcon | null {
    if (!name) {
        return null;
    }

    return iconMap.get(name) ?? Tag;
}

export function slugifyCategoryName(value: string): string {
    return value
        .toLowerCase()
        .trim()
        .replace(/&/g, ' dan ')
        .normalize('NFKD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '');
}
