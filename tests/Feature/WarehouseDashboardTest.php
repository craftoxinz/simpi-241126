<?php

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('warehouse dashboard computes accurate unit and catalog summaries excluding soft-deleted records', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $categoryA = Category::factory()->create(['name' => 'Tenda']);
    $categoryB = Category::factory()->create(['name' => 'Carrier']);

    $activeHealthy = Equipment::factory()->for($categoryA)->create(['name' => 'Tenda Eiger 4P', 'is_active' => true]);
    EquipmentPhoto::factory()->for($activeHealthy)->primary()->create();
    EquipmentUnit::factory()->for($activeHealthy)->count(3)->create([
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);
    EquipmentUnit::factory()->for($activeHealthy)->rented()->create([
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);
    // Soft-deleted unit must be excluded from all metrics
    $deletedUnit = EquipmentUnit::factory()->for($activeHealthy)->create([
        'status' => EquipmentUnitStatus::Maintenance,
        'unit_condition' => EquipmentUnitCondition::MajorDamage,
    ]);
    $deletedUnit->delete();

    $activeOutOfStock = Equipment::factory()->for($categoryB)->create(['name' => 'Carrier Consina 60L', 'is_active' => true]);
    EquipmentUnit::factory()->for($activeOutOfStock)->minorDamage()->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    EquipmentUnit::factory()->for($activeOutOfStock)->inactive()->majorDamage()->create();

    $hiddenEquipment = Equipment::factory()->for($categoryB)->inactive()->create(['name' => 'Alat Tersembunyi']);
    EquipmentUnit::factory()->for($hiddenEquipment)->create(['status' => EquipmentUnitStatus::Available]);

    // Soft-deleted equipment and its units must be excluded
    $deletedEquipment = Equipment::factory()->for($categoryA)->create(['name' => 'Alat Diarsipkan']);
    EquipmentUnit::factory()->for($deletedEquipment)->majorDamage()->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    $deletedEquipment->delete();

    $this->actingAs($warehouse)
        ->get(route('staff.warehouse.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/warehouse')
            ->where('unitSummary.total', 7)
            ->where('unitSummary.operational', 6)
            ->where('unitSummary.available', 4)
            ->where('unitSummary.rented', 1)
            ->where('unitSummary.maintenance', 1)
            ->where('unitSummary.inactive', 1)
            ->where('unitSummary.good_condition', 5)
            ->where('unitSummary.minor_damage', 1)
            ->where('unitSummary.major_damage', 1)
            ->where('unitSummary.operational_minor_damage', 1)
            ->where('unitSummary.operational_major_damage', 0)
            ->where('unitSummary.needs_attention', 1)
            ->where('catalogSummary.total_equipment', 3)
            ->where('catalogSummary.active_equipment', 2)
            ->where('catalogSummary.hidden_equipment', 1)
            ->where('catalogSummary.out_of_stock_equipment', 1)
            ->where('catalogSummary.low_stock_equipment', 0)
            ->where('catalogSummary.equipment_without_photos', 1)
            ->has('equipmentOptions', 3)
            ->has('statusOptions', count(EquipmentUnitStatus::cases()))
            ->has('conditionOptions', count(EquipmentUnitCondition::cases()))
            ->where('canManagePurchasePrice', false));
});

test('warehouse dashboard orders operational attention units by severity, excludes inactive units, and never exposes purchase price', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create(['name' => 'Tenda Ultralight']);

    $minorUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1500000)->create([
        'unit_code' => 'TENT-MIN-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::MinorDamage,
        'notes' => 'Jahitan sedikit lepas',
    ]);
    $majorUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1800000)->create([
        'unit_code' => 'TENT-MAJ-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::MajorDamage,
        'notes' => 'Frame retak',
    ]);
    $maintenanceUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(2000000)->create([
        'unit_code' => 'TENT-MNT-01',
        'status' => EquipmentUnitStatus::Maintenance,
        'unit_condition' => EquipmentUnitCondition::MinorDamage,
        'notes' => 'Sedang ganti resleting',
    ]);
    // Inactive damaged unit must not linger in the active attention queue
    EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1900000)->create([
        'unit_code' => 'TENT-OFF-01',
        'status' => EquipmentUnitStatus::Inactive,
        'unit_condition' => EquipmentUnitCondition::MajorDamage,
        'notes' => 'Frame patah total',
    ]);
    // Healthy available unit should not appear in attentionUnits
    EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TENT-OK-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);

    $this->actingAs($warehouse)
        ->get(route('staff.warehouse.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/warehouse')
            ->has('attentionUnits', 3)
            ->where('attentionUnits.0.id', $maintenanceUnit->id)
            ->where('attentionUnits.0.unit_code', 'TENT-MNT-01')
            ->missing('attentionUnits.0.purchase_price')
            ->where('attentionUnits.1.id', $majorUnit->id)
            ->where('attentionUnits.1.unit_code', 'TENT-MAJ-01')
            ->missing('attentionUnits.1.purchase_price')
            ->where('attentionUnits.2.id', $minorUnit->id)
            ->where('attentionUnits.2.unit_code', 'TENT-MIN-01')
            ->missing('attentionUnits.2.purchase_price'));
});

test('warehouse dashboard flags low stock watchlist using hybrid fleet buffer and 30-day demand ROP', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $category = Category::factory()->create();

    // 1. Out of stock active equipment (highest priority)
    $outEquipment = Equipment::factory()->for($category)->create(['name' => 'Kompor Portable', 'is_active' => true]);
    EquipmentUnit::factory()->for($outEquipment)->rented()->count(2)->create();

    // 2. Fleet of 4 with 1 available -> low stock via 25% fleet buffer (threshold = 1)
    $bufferLowEquipment = Equipment::factory()->for($category)->create(['name' => 'Sleeping Bag Polar', 'is_active' => true]);
    EquipmentUnit::factory()->for($bufferLowEquipment)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($bufferLowEquipment)->rented()->count(3)->create();

    // 3. Fleet of 8 with 3 available -> healthy on 25% buffer (2), but escalated to low stock by heavy 30-day outgoing demand
    $demandLowEquipment = Equipment::factory()->for($category)->create(['name' => 'Tenda Dome 4 Orang', 'is_active' => true]);
    $demandUnits = EquipmentUnit::factory()->for($demandLowEquipment)->count(3)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($demandLowEquipment)->rented()->count(5)->create();

    for ($day = 0; $day < 15; $day++) {
        $timestamp = now()->subDays($day)->setTime(10, 0);

        UnitEvent::factory()->for($demandUnits[0])->ofType(UnitEventType::Handover)->create([
            'staff_id' => $warehouse->id,
            'created_at' => $timestamp,
        ]);
        UnitEvent::factory()->for($demandUnits[1])->ofType(UnitEventType::Handover)->create([
            'staff_id' => $warehouse->id,
            'created_at' => $timestamp->copy()->addHour(),
        ]);
    }

    // 4. Exclusive single-unit active equipment (1/1 available) -> healthy, must not be flagged
    $exclusiveEquipment = Equipment::factory()->for($category)->create(['name' => 'Tenda Ekspedisi 6P', 'is_active' => true]);
    EquipmentUnit::factory()->for($exclusiveEquipment)->create(['status' => EquipmentUnitStatus::Available]);

    // 5. Hidden equipment with 0 available -> ignored from catalog watchlist
    Equipment::factory()->for($category)->inactive()->create(['name' => 'Matras Tersembunyi']);

    $this->actingAs($warehouse)
        ->get(route('staff.warehouse.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/warehouse')
            ->where('catalogSummary.out_of_stock_equipment', 1)
            ->where('catalogSummary.low_stock_equipment', 2)
            ->has('lowStockEquipment', 3)
            ->where('lowStockEquipment.0.id', $outEquipment->id)
            ->where('lowStockEquipment.0.stock_status', 'out_of_stock')
            ->where('lowStockEquipment.1.id', $bufferLowEquipment->id)
            ->where('lowStockEquipment.1.stock_status', 'low_stock')
            ->where('lowStockEquipment.1.threshold', 1)
            ->where('lowStockEquipment.1.threshold_source', 'fleet_buffer')
            ->where('lowStockEquipment.2.id', $demandLowEquipment->id)
            ->where('lowStockEquipment.2.stock_status', 'low_stock')
            ->where('lowStockEquipment.2.threshold_source', 'demand')
            ->where('lowStockEquipment.2.outflow_30d', 30));
});

test('warehouse dashboard returns latest inventory logs including archived units and 7-day activity summary', function () {
    $warehouse = User::factory()->warehouseStaff()->create(['name' => 'Budi Gudang']);
    $equipment = Equipment::factory()->create(['name' => 'Headlamp Petzl']);
    $archivedUnit = EquipmentUnit::factory()->for($equipment)->create(['unit_code' => 'HEAD-OLD-01']);

    // Old event outside 7-day window
    UnitEvent::factory()->for($archivedUnit)->ofType(UnitEventType::StockIn)->create([
        'staff_id' => $warehouse->id,
        'notes' => 'Event lama',
        'created_at' => now()->subDays(12),
    ]);

    // Recent events inside 7-day window
    UnitEvent::factory()->for($archivedUnit)->ofType(UnitEventType::MaintenanceOut)->create([
        'staff_id' => $warehouse->id,
        'notes' => 'Ganti strap',
        'created_at' => now()->subDays(2),
    ]);

    $latestEvent = UnitEvent::factory()->for($archivedUnit)->ofType(UnitEventType::Retired)->create([
        'staff_id' => $warehouse->id,
        'notes' => 'Unit diarsipkan',
        'created_at' => now()->subHour(),
    ]);

    $archivedUnit->delete();

    $this->actingAs($warehouse)
        ->get(route('staff.warehouse.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/warehouse')
            ->where('recentActivitySummary.total', 2)
            ->where('recentActivitySummary.out', 2)
            ->where('recentActivitySummary.in', 0)
            ->has('recentLogs', 3)
            ->where('recentLogs.0.id', $latestEvent->id)
            ->where('recentLogs.0.unit_code', 'HEAD-OLD-01')
            ->where('recentLogs.0.unit_archived', true)
            ->where('recentLogs.0.staff_name', 'Budi Gudang'));
});

test('warehouse dashboard provides sequential unit code suggestions honoring archived units and leaving first units empty', function () {
    $warehouse = User::factory()->warehouseStaff()->create();

    $emptyEquipment = Equipment::factory()->create(['name' => 'A - Matras Baru']);
    $activeEquipment = Equipment::factory()->create(['name' => 'B - Tenda Dome']);

    EquipmentUnit::factory()->for($activeEquipment)->create(['unit_code' => 'TENT-EGR-001']);
    $archivedUnit = EquipmentUnit::factory()->for($activeEquipment)->create(['unit_code' => 'TENT-EGR-002']);
    $archivedUnit->delete();

    $this->actingAs($warehouse)
        ->get(route('staff.warehouse.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/warehouse')
            ->has('equipmentOptions', 2)
            ->where('equipmentOptions.0.value', (string) $emptyEquipment->id)
            ->where('equipmentOptions.0.suggested_unit_code', null)
            ->where('equipmentOptions.0.latest_unit_code', null)
            ->where('equipmentOptions.1.value', (string) $activeEquipment->id)
            ->where('equipmentOptions.1.suggested_unit_code', 'TENT-EGR-003')
            ->where('equipmentOptions.1.latest_unit_code', 'TENT-EGR-002'));
});
