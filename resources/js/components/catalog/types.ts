export interface CatalogCategoryOption {
    id: number;
    name: string;
    slug: string;
    equipment_count?: number;
}

export interface CatalogEquipmentCardItem {
    id: number;
    name: string;
    slug: string;
    capacity: string | null;
    price_per_day: number;
    primary_photo_url: string | null;
    primary_photo_placeholder: string | null;
    category: {
        id: number;
        name: string;
        slug: string;
    };
    operational_units: number;
    available_units: number;
    good_units: number;
    minor_damage_units: number;
    condition_summary: string;
    reviews_count: number;
    average_rating: number | null;
}

export interface CatalogEquipmentPhoto {
    id: number;
    url: string;
    placeholder: string | null;
    alt: string;
    is_primary: boolean;
}

export interface CatalogEquipmentDetail {
    id: number;
    name: string;
    slug: string;
    description: string | null;
    specifications: string | null;
    capacity: string | null;
    price_per_day: number;
    category: {
        id: number;
        name: string;
        slug: string;
    };
    photos: CatalogEquipmentPhoto[];
    operational_units: number;
    available_units: number;
    good_units: number;
    minor_damage_units: number;
    condition_summary: string;
    reviews_count: number;
    average_rating: number | null;
}

export interface CatalogFilters {
    search: string;
    category: string;
    availability: 'all' | 'available';
    sort: 'latest' | 'name' | 'name_desc' | 'price_asc' | 'price_desc' | null;
    start_date: string;
    end_date: string;
}

export interface RentalBagItem {
    equipmentId: number;
    slug: string;
    name: string;
    categoryName: string;
    capacity: string | null;
    pricePerDay: number;
    primaryPhotoUrl: string | null;
    quantity: number;
    maxAvailable: number;
}

export interface RentalBagState {
    items: RentalBagItem[];
    selectedIds: number[];
    startDate: string;
    endDate: string;
}
