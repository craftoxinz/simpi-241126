<?php

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use App\Enums\UserRole;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when accessing inventory log and unit movement endpoints', function () {
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();

    $this->get(route('inventory-logs.index'))->assertRedirect(route('login'));
    $this->post(route('equipment.units.movements.store', [$equipment, $unit]), [])
        ->assertRedirect(route('login'));
});

test('unit event policy enforces the inventory log role matrix', function (
    UserRole $role,
    bool $canViewLogs,
    bool $canRecordMovements,
) {
    $user = User::factory()->create(['role' => $role]);

    expect($user->can('viewAny', UnitEvent::class))->toBe($canViewLogs)
        ->and($user->can('create', UnitEvent::class))->toBe($canRecordMovements);
})->with([
    'admin' => [UserRole::Admin, true, true],
    'owner manager' => [UserRole::OwnerManager, true, true],
    'warehouse staff' => [UserRole::WarehouseStaff, true, true],
    'cashier' => [UserRole::Cashier, true, false],
    'customer' => [UserRole::Customer, false, false],
]);

test('cashier can view global inventory logs read-only while customer is forbidden', function () {
    $cashier = User::factory()->create(['role' => UserRole::Cashier]);
    $customer = User::factory()->create(['role' => UserRole::Customer]);
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);

    $equipment = Equipment::factory()->create(['name' => 'Tenda Dome 4 Orang']);
    $unit = EquipmentUnit::factory()->for($equipment)->create(['unit_code' => 'TENT-001']);
    UnitEvent::factory()
        ->for($unit, 'equipmentUnit')
        ->for($staff, 'staff')
        ->ofType(UnitEventType::StockIn)
        ->create(['notes' => 'Stok awal masuk gudang']);

    $this->actingAs($cashier)
        ->get(route('inventory-logs.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('canViewEquipment', false)
            ->has('logs.data', 1)
            ->where('logs.data.0.unit_code', 'TENT-001')
        );

    $this->actingAs($cashier)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceOut->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Coba ubah oleh kasir',
        ])
        ->assertForbidden();

    $this->actingAs($customer)
        ->get(route('inventory-logs.index'))
        ->assertForbidden();

    $this->actingAs($customer)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceOut->value,
        ])
        ->assertForbidden();
});

test('creating, updating, and soft-deleting a unit automatically records immutable lifecycle events', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create();

    $this->actingAs($staff)
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => 'TENT-AUTO-01',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Unit baru datang dari supplier',
        ])
        ->assertRedirect();

    $unit = EquipmentUnit::query()->where('unit_code', 'TENT-AUTO-01')->firstOrFail();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::StockIn->value,
        'direction' => UnitEventDirection::In->value,
        'unit_condition' => EquipmentUnitCondition::Good->value,
        'notes' => 'Unit baru datang dari supplier',
        'staff_id' => $staff->id,
    ]);

    // Updating only condition logs condition_updated (audit)
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Jahitan teras sedikit longgar',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::ConditionUpdated->value,
        'direction' => UnitEventDirection::Audit->value,
        'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
    ]);

    // Updating status to maintenance logs maintenance_out
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01',
            'status' => EquipmentUnitStatus::Maintenance->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Masuk jahit ulang',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::MaintenanceOut->value,
        'direction' => UnitEventDirection::Out->value,
    ]);

    // Updating only unit_code should NOT create an extra movement event
    $countBeforeRename = UnitEvent::query()->where('equipment_unit_id', $unit->id)->count();

    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01A',
            'status' => EquipmentUnitStatus::Maintenance->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Masuk jahit ulang',
        ])
        ->assertRedirect();

    expect(UnitEvent::query()->where('equipment_unit_id', $unit->id)->count())
        ->toBe($countBeforeRename);

    // Returning from maintenance to available logs maintenance_in
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01A',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Selesai dijahit',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::MaintenanceIn->value,
        'direction' => UnitEventDirection::In->value,
    ]);

    // Changing status to inactive via edit logs deactivated (status)
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01A',
            'status' => EquipmentUnitStatus::Inactive->value,
            'unit_condition' => EquipmentUnitCondition::MajorDamage->value,
            'notes' => 'Disimpan di gudang afkir',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::Deactivated->value,
        'direction' => UnitEventDirection::Status->value,
    ]);

    // Changing status back from inactive via edit logs reactivated (status)
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01A',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Kembali siap sewa',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::Reactivated->value,
        'direction' => UnitEventDirection::Status->value,
    ]);

    // Soft-deleting unit logs retired and keeps historical trail readable
    $this->actingAs($staff)
        ->delete(route('equipment.units.destroy', [$equipment, $unit]))
        ->assertRedirect();

    $this->assertSoftDeleted('equipment_units', ['id' => $unit->id]);
    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::Retired->value,
        'direction' => UnitEventDirection::Out->value,
        'staff_id' => $staff->id,
    ]);

    $this->actingAs($staff)
        ->get(route('inventory-logs.index', ['equipment_id' => $equipment->id]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('filters.equipment_id', (string) $equipment->id)
            ->where('logs.total', 7)
            ->where('logs.data.0.type', UnitEventType::Retired->value)
            ->where('logs.data.0.equipment_slug', $equipment->slug)
            ->where('logs.data.0.unit_code', 'TENT-AUTO-01A')
            ->where('logs.data.0.unit_archived', true)
        );
});

test('quick warehouse movement actions update unit state, stock counts, and ledger atomically', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'CARR-MOV-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);

    // 1. Send to maintenance
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceOut->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Ganti buckle dada yang retak',
        ])
        ->assertRedirect();

    $unit->refresh();
    expect($unit->status)->toBe(EquipmentUnitStatus::Maintenance)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::MinorDamage);

    // Unit in maintenance is excluded from available stock on Daftar Alat and tracked as maintenance on Unit Fisik
    $this->actingAs($staff)
        ->get(route('equipment.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('equipment.data.0.available_units_count', 0)
        );

    $this->actingAs($staff)
        ->get(route('equipment-units.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('stats.available', 0)
            ->where('stats.maintenance', 1)
        );

    // 2. Complete maintenance
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceIn->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Buckle baru terpasang, siap pakai',
        ])
        ->assertRedirect();

    $unit->refresh();
    expect($unit->status)->toBe(EquipmentUnitStatus::Available)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::Good);

    // 3. Deactivate unit (requires reason)
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::Deactivated->value,
            'unit_condition' => EquipmentUnitCondition::MajorDamage->value,
            'notes' => 'Rangka internal patah permanen',
        ])
        ->assertRedirect();

    $unit->refresh();
    expect($unit->status)->toBe(EquipmentUnitStatus::Inactive)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::MajorDamage);

    // 4. Reactivate unit
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::Reactivated->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Sudah diganti rangka aluminium baru',
        ])
        ->assertRedirect();

    $unit->refresh();
    expect($unit->status)->toBe(EquipmentUnitStatus::Available)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::Good);

    expect(UnitEvent::query()->where('equipment_unit_id', $unit->id)->count())->toBe(4);
});

test('completing maintenance or reactivating without notes clears stale unit notes while preserving event history', function () {
    $staff = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceOut->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'notes' => 'Resleting luar macet, masuk jahit',
        ])
        ->assertRedirect();

    expect($unit->fresh()->notes)->toBe('Resleting luar macet, masuk jahit');

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::MaintenanceIn->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => '',
        ])
        ->assertRedirect();

    expect($unit->fresh()->notes)->toBeNull();

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::Deactivated->value,
            'unit_condition' => EquipmentUnitCondition::MajorDamage->value,
            'notes' => 'Frame patah menunggu pengganti',
        ])
        ->assertRedirect();

    expect($unit->fresh()->notes)->toBe('Frame patah menunggu pengganti');

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $unit]), [
            'type' => UnitEventType::Reactivated->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => '',
        ])
        ->assertRedirect();

    expect($unit->fresh()->notes)->toBeNull();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::MaintenanceOut->value,
        'notes' => 'Resleting luar macet, masuk jahit',
    ]);
    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::Deactivated->value,
        'notes' => 'Frame patah menunggu pengganti',
    ]);
});

test('movement state guards reject invalid transitions and block modifying rented units', function () {
    $staff = User::factory()->create(['role' => UserRole::OwnerManager]);
    $equipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();

    $rentedUnit = EquipmentUnit::factory()->for($equipment)->rented()->create();
    $maintenanceUnit = EquipmentUnit::factory()->for($equipment)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    $inactiveUnit = EquipmentUnit::factory()->for($equipment)->inactive()->create();
    $availableUnit = EquipmentUnit::factory()->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    // Rented unit cannot be sent to maintenance, deactivated, or soft-deleted
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $rentedUnit]), [
            'type' => UnitEventType::MaintenanceOut->value,
            'notes' => 'Coba servis unit yang sedang disewa',
        ])
        ->assertSessionHasErrors('type');

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $rentedUnit]), [
            'type' => UnitEventType::Deactivated->value,
            'notes' => 'Coba nonaktifkan unit disewa',
        ])
        ->assertSessionHasErrors('type');

    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $rentedUnit]), [
            'unit_code' => $rentedUnit->unit_code,
            'status' => EquipmentUnitStatus::Inactive->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
        ])
        ->assertSessionHasErrors('status');

    $this->actingAs($staff)
        ->delete(route('equipment.units.destroy', [$equipment, $rentedUnit]))
        ->assertSessionHasErrors('unit');

    $this->assertNotSoftDeleted('equipment_units', ['id' => $rentedUnit->id]);

    // Unit currently in maintenance cannot be deleted until maintenance completes or unit is deactivated
    $this->actingAs($staff)
        ->delete(route('equipment.units.destroy', [$equipment, $maintenanceUnit]))
        ->assertSessionHasErrors('unit');

    $this->assertNotSoftDeleted('equipment_units', ['id' => $maintenanceUnit->id]);

    // Inactive unit can be archived (soft-deleted) and logs retired event
    $this->actingAs($staff)
        ->delete(route('equipment.units.destroy', [$equipment, $inactiveUnit]))
        ->assertRedirect();

    $this->assertSoftDeleted('equipment_units', ['id' => $inactiveUnit->id]);
    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $inactiveUnit->id,
        'type' => UnitEventType::Retired->value,
        'direction' => UnitEventDirection::Out->value,
    ]);

    // Available unit cannot complete maintenance or be reactivated
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $availableUnit]), [
            'type' => UnitEventType::MaintenanceIn->value,
        ])
        ->assertSessionHasErrors('type');

    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $availableUnit]), [
            'type' => UnitEventType::Reactivated->value,
        ])
        ->assertSessionHasErrors('type');

    // Deactivation requires notes
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $availableUnit]), [
            'type' => UnitEventType::Deactivated->value,
            'notes' => '',
        ])
        ->assertSessionHasErrors('notes');

    // Non-manual event types are rejected on the manual endpoint
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$equipment, $availableUnit]), [
            'type' => UnitEventType::Handover->value,
        ])
        ->assertSessionHasErrors('type');

    // Mismatched equipment/unit binding returns 404
    $this->actingAs($staff)
        ->post(route('equipment.units.movements.store', [$otherEquipment, $availableUnit]), [
            'type' => UnitEventType::MaintenanceOut->value,
        ])
        ->assertNotFound();
});

test('global inventory log supports filtering by search, equipment, direction, type, and period', function () {
    $admin = User::factory()->create(['role' => UserRole::Admin]);
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff, 'name' => 'Budi Gudang']);

    $tent = Equipment::factory()->create(['name' => 'Tenda Ultralight 2P']);
    $tentUnit = EquipmentUnit::factory()->for($tent)->create([
        'unit_code' => 'TENT-FLT-01',
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    $stove = Equipment::factory()->create(['name' => 'Kompor Windproof']);
    $stoveUnit = EquipmentUnit::factory()->for($stove)->create([
        'unit_code' => 'STV-FLT-01',
    ]);

    UnitEvent::factory()
        ->for($tentUnit, 'equipmentUnit')
        ->for($staff, 'staff')
        ->ofType(UnitEventType::MaintenanceOut)
        ->create([
            'notes' => 'Resleting macet perlu perbaikan',
            'created_at' => now(),
        ]);

    UnitEvent::factory()
        ->for($stoveUnit, 'equipmentUnit')
        ->for($staff, 'staff')
        ->ofType(UnitEventType::StockIn)
        ->create([
            'notes' => 'Restok kompor lama',
            'created_at' => now()->subDays(45),
        ]);

    $this->actingAs($admin)
        ->get(route('inventory-logs.index', [
            'search' => 'TENT-FLT-01',
            'equipment_id' => $tent->id,
            'direction' => UnitEventDirection::Out->value,
            'type' => UnitEventType::MaintenanceOut->value,
            'period' => '7d',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('canViewEquipment', true)
            ->where('filters.equipment_id', (string) $tent->id)
            ->has('equipmentOptions', 2)
            ->missing('directionOptions')
            ->where('stats.total', 1)
            ->where('stats.in', 0)
            ->where('stats.out', 1)
            ->where('stats.status', 0)
            ->where('stats.audit', 0)
            ->has('logs.data', 1)
            ->where('logs.data.0.unit_code', 'TENT-FLT-01')
            ->where('logs.data.0.type', UnitEventType::MaintenanceOut->value)
            ->where('logs.data.0.staff_name', 'Budi Gudang')
        );

    // Unfiltered request returns global direction counts across all equipment and periods
    $this->actingAs($admin)
        ->get(route('inventory-logs.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('stats.total', 2)
            ->where('stats.in', 1)
            ->where('stats.out', 1)
            ->where('stats.status', 0)
            ->where('stats.audit', 0)
        );

    // Mismatched direction and type clears the incompatible type filter
    $this->actingAs($admin)
        ->get(route('inventory-logs.index', [
            'direction' => UnitEventDirection::In->value,
            'type' => UnitEventType::MaintenanceOut->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('filters.direction', UnitEventDirection::In->value)
            ->where('filters.type', '')
            ->has('logs.data', 1)
            ->where('logs.data.0.unit_code', 'STV-FLT-01')
        );

    $this->actingAs($admin)
        ->get(route('inventory-logs.index', [
            'equipment_id' => $stove->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('filters.equipment_id', (string) $stove->id)
            ->where('stats.total', 1)
            ->where('stats.in', 1)
            ->where('stats.out', 0)
            ->has('logs.data', 1)
            ->where('logs.data.0.unit_code', 'STV-FLT-01')
            ->where('logs.data.0.type', UnitEventType::StockIn->value)
        );

    $this->actingAs($admin)
        ->get(route('equipment.show', $tent))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('summary.total_units', 1)
            ->where('summary.available_units', 0)
            ->missing('summary.events_count')
            ->missing('unitEvents')
            ->missing('eventFilters')
            ->missing('eventUnitOptions')
            ->missing('eventTypeOptions')
        );

    // Invalid equipment_id and period normalize cleanly to empty filters
    $this->actingAs($admin)
        ->get(route('inventory-logs.index', [
            'equipment_id' => 999999,
            'period' => 'invalid_period',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('filters.equipment_id', '')
            ->where('filters.period', '')
            ->where('stats.total', 2)
        );

    // Soft-deleted equipment remains selectable by equipment_id with archived label and accurate stats
    $stove->delete();

    $this->actingAs($admin)
        ->get(route('inventory-logs.index', [
            'equipment_id' => $stove->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('filters.equipment_id', (string) $stove->id)
            ->has('equipmentOptions', 2)
            ->where('equipmentOptions.1.value', (string) $stove->id)
            ->where('equipmentOptions.1.label', 'Kompor Windproof (Diarsipkan)')
            ->where('stats.total', 1)
            ->where('stats.in', 1)
            ->has('logs.data', 1)
            ->where('logs.data.0.equipment_archived', true)
            ->where('logs.data.0.unit_code', 'STV-FLT-01')
        );
});
