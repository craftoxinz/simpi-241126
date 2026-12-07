export type CategoryOption = {
    id: number;
    name: string;
    icon: string | null;
};

export type SelectOption = {
    value: string;
    label: string;
};

export type UnitCodeSuggestion = {
    suggested_unit_code: string | null;
    latest_unit_code: string | null;
};

export type EquipmentUnitSelectOption = SelectOption & UnitCodeSuggestion;

export type EquipmentUnitStatus =
    | 'available'
    | 'rented'
    | 'maintenance'
    | 'inactive';

export type EquipmentUnitCondition = 'good' | 'minor_damage' | 'major_damage';

export type UnitEventDirection = 'in' | 'out' | 'status' | 'audit';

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
};

export type EquipmentListItem = EquipmentBase & {
    units_count: number;
    available_units_count: number;
    can_delete: boolean;
};

export type EquipmentUnitItem = {
    id: number;
    unit_code: string;
    status: EquipmentUnitStatus;
    status_label: string;
    unit_condition: EquipmentUnitCondition;
    unit_condition_label: string;
    purchase_price: number | null;
    notes: string | null;
    created_at?: string | null;
    updated_at?: string | null;
};

export type GlobalEquipmentUnitItem = EquipmentUnitItem & {
    equipment_id: number;
    equipment_slug: string;
    equipment_name: string;
    category_name: string | null;
};

export type EquipmentPhotoItem = {
    id: number;
    url: string;
    original_name: string | null;
    file_extension: string;
    file_size: number | null;
    sort_order: number;
    is_primary: boolean;
};

export type InventoryLogItem = {
    id: number;
    equipment_slug: string;
    equipment_name: string;
    equipment_archived: boolean;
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

export type UnitQrLabelItem = {
    id: number;
    unit_code: string;
    equipment_name: string;
    category_name: string | null;
    qr_svg: string;
};

export type UnitQrPreview = UnitQrLabelItem;
