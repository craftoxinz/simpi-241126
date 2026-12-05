export type CategoryOption = {
    id: number;
    name: string;
    icon: string | null;
};

export type SelectOption = {
    value: string;
    label: string;
};

export type EquipmentUnitStatus = 'available' | 'rented' | 'maintenance';

export type EquipmentUnitCondition = 'good' | 'minor_damage' | 'major_damage';

export type UnitEventDirection = 'in' | 'out' | 'neutral';

export type UnitEventType =
    | 'stock_in'
    | 'maintenance_out'
    | 'maintenance_in'
    | 'deactivated'
    | 'reactivated'
    | 'retired'
    | 'condition_updated'
    | 'handover'
    | 'return';

export type ManualUnitMovementType =
    | 'maintenance_out'
    | 'maintenance_in'
    | 'deactivated'
    | 'reactivated';

export type UnitEventTypeOption = SelectOption & {
    direction: UnitEventDirection;
};

export type EquipmentBase = {
    id: number;
    category_id: number;
    category: CategoryOption | null;
    name: string;
    slug: string;
    description: string | null;
    specifications: string | null;
    capacity: string | null;
    price_per_day: number;
    is_active: boolean;
    primary_photo_url: string | null;
    created_at: string | null;
    updated_at: string | null;
};

export type EquipmentListItem = EquipmentBase & {
    units_count: number;
    active_units_count: number;
    available_units_count: number;
    rented_units_count: number;
    photos_count: number;
};

export type EquipmentUnitItem = {
    id: number;
    unit_code: string;
    status: EquipmentUnitStatus;
    status_label: string;
    unit_condition: EquipmentUnitCondition;
    unit_condition_label: string;
    purchase_price: number | null;
    is_active: boolean;
    notes: string | null;
    created_at: string | null;
    updated_at: string | null;
};

export type GlobalEquipmentUnitItem = EquipmentUnitItem & {
    equipment_id: number;
    equipment_name: string;
    category_name: string | null;
    category_icon: string | null;
};

export type EquipmentPhotoItem = {
    id: number;
    path: string;
    url: string;
    sort_order: number;
    is_primary: boolean;
    created_at: string | null;
};

export type EquipmentUnitEventItem = {
    id: number;
    equipment_unit_id: number;
    unit_code: string;
    unit_archived: boolean;
    type: UnitEventType;
    type_label: string;
    direction: UnitEventDirection;
    direction_label: string;
    unit_condition: EquipmentUnitCondition | null;
    unit_condition_label: string | null;
    notes: string | null;
    staff_name: string;
    created_at: string;
};

export type InventoryLogItem = EquipmentUnitEventItem & {
    equipment_id: number;
    equipment_name: string;
    equipment_archived: boolean;
};
