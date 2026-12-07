import type {
    EquipmentUnitCondition,
    EquipmentUnitStatus,
} from '@/components/equipment/types';

export type UnitSummary = {
    total: number;
    operational: number;
    available: number;
    rented: number;
    maintenance: number;
    inactive: number;
    good_condition: number;
    minor_damage: number;
    major_damage: number;
    operational_minor_damage: number;
    operational_major_damage: number;
    needs_attention: number;
};

export type CatalogSummary = {
    total_equipment: number;
    active_equipment: number;
    hidden_equipment: number;
    out_of_stock_equipment: number;
    low_stock_equipment: number;
    equipment_without_photos: number;
};

export type AttentionUnitItem = {
    id: number;
    equipment_id: number;
    equipment_name: string;
    equipment_slug: string;
    unit_code: string;
    status: EquipmentUnitStatus;
    status_label: string;
    unit_condition: EquipmentUnitCondition;
    unit_condition_label: string;
    notes: string | null;
    updated_at: string | null;
};

export type LowStockEquipmentItem = {
    id: number;
    name: string;
    slug: string;
    category: {
        id: number;
        name: string;
        icon: string | null;
    };
    primary_photo_url: string | null;
    units_count: number;
    operational_units_count: number;
    available_units_count: number;
    maintenance_units_count: number;
    stock_status: 'out_of_stock' | 'low_stock';
    threshold: number;
    threshold_source: 'demand' | 'fleet_buffer';
    outflow_30d: number;
    availability_ratio: number;
};

export type RecentActivitySummary = {
    total: number;
    in: number;
    out: number;
    status: number;
    audit: number;
};

export function percentageOf(value: number, total: number): number {
    if (total <= 0) {
        return 0;
    }

    return Math.round((value / total) * 100);
}
