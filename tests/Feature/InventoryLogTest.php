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
            'is_active' => true,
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

    // Updating only condition logs condition_updated (neutral)
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'is_active' => true,
            'notes' => 'Jahitan teras sedikit longgar',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::ConditionUpdated->value,
        'direction' => UnitEventDirection::Neutral->value,
        'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
    ]);

    // Updating status to maintenance logs maintenance_out
    $this->actingAs($staff)
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-AUTO-01',
            'status' => EquipmentUnitStatus::Maintenance->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'is_active' => true,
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
            'is_active' => true,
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
            'is_active' => true,
            'notes' => 'Selesai dijahit',
        ])
        ->assertRedirect();

    $this->assertDatabaseHas('unit_events', [
        'equipment_unit_id' => $unit->id,
        'type' => UnitEventType::MaintenanceIn->value,
        'direction' => UnitEventDirection::In->value,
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
        ->get(route('equipment.show', $equipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitStats.events_count', 5)
            ->where('unitEvents.data.0.type', UnitEventType::Retired->value)
            ->where('unitEvents.data.0.unit_code', 'TENT-AUTO-01A')
            ->where('unitEvents.data.0.unit_archived', true)
        );
});

test('quick warehouse movement actions update unit state, stock counts, and ledger atomically', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'CARR-MOV-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
        'is_active' => true,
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
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::MinorDamage)
        ->and($unit->is_active)->toBeTrue();

    // Unit in maintenance is excluded from available stock on Daftar Alat and tracked as maintenance on Unit Fisik
    $this->actingAs($staff)
        ->get(route('equipment.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('equipment.data.0.available_units_count', 0)
            ->where('stats.with_available_stock', 0)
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
    expect($unit->is_active)->toBeFalse()
        ->and($unit->status)->toBe(EquipmentUnitStatus::Available)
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
    expect($unit->is_active)->toBeTrue()
        ->and($unit->status)->toBe(EquipmentUnitStatus::Available)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::Good);

    expect(UnitEvent::query()->where('equipment_unit_id', $unit->id)->count())->toBe(4);
});

test('movement state guards reject invalid transitions and block modifying rented units', function () {
    $staff = User::factory()->create(['role' => UserRole::OwnerManager]);
    $equipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();

    $rentedUnit = EquipmentUnit::factory()->for($equipment)->rented()->create();
    $availableUnit = EquipmentUnit::factory()->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
        'is_active' => true,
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
        ->delete(route('equipment.units.destroy', [$equipment, $rentedUnit]))
        ->assertSessionHasErrors('unit');

    $this->assertNotSoftDeleted('equipment_units', ['id' => $rentedUnit->id]);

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

test('global inventory log and equipment history tab support filtering by search, direction, type, unit, and period', function () {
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
            'direction' => UnitEventDirection::Out->value,
            'type' => UnitEventType::MaintenanceOut->value,
            'period' => '7d',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('inventory-logs/index')
            ->where('canViewEquipment', true)
            ->where('stats.total_events', 2)
            ->where('stats.maintenance_units', 1)
            ->has('logs.data', 1)
            ->where('logs.data.0.unit_code', 'TENT-FLT-01')
            ->where('logs.data.0.type', UnitEventType::MaintenanceOut->value)
            ->where('logs.data.0.staff_name', 'Budi Gudang')
        );

    $this->actingAs($admin)
        ->get(route('equipment.show', [
            $tent,
            'event_unit_id' => $tentUnit->id,
            'event_direction' => UnitEventDirection::Out->value,
            'event_type' => UnitEventType::MaintenanceOut->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitStats.maintenance', 1)
            ->where('unitStats.events_count', 1)
            ->has('unitEvents.data', 1)
            ->where('unitEvents.data.0.unit_code', 'TENT-FLT-01')
        );
});
