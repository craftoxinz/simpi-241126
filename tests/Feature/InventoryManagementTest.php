<?php

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UserRole;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when accessing inventory management endpoints', function () {
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();
    $photo = EquipmentPhoto::factory()->for($equipment)->primary()->create();

    $this->get(route('equipment.index'))->assertRedirect(route('login'));
    $this->get(route('equipment.show', $equipment))->assertRedirect(route('login'));
    $this->get(route('equipment-units.index'))->assertRedirect(route('login'));
    $this->post(route('equipment.store'), [])->assertRedirect(route('login'));
    $this->put(route('equipment.update', $equipment), [])->assertRedirect(route('login'));
    $this->delete(route('equipment.destroy', $equipment))->assertRedirect(route('login'));

    $this->post(route('equipment.units.store', $equipment), [])->assertRedirect(route('login'));
    $this->put(route('equipment.units.update', [$equipment, $unit]), [])->assertRedirect(route('login'));
    $this->delete(route('equipment.units.destroy', [$equipment, $unit]))->assertRedirect(route('login'));

    $this->post(route('equipment.photos.store', $equipment), [])->assertRedirect(route('login'));
    $this->patch(route('equipment.photos.reorder', $equipment), [])->assertRedirect(route('login'));
    $this->patch(route('equipment.photos.set-primary', [$equipment, $photo]))->assertRedirect(route('login'));
    $this->delete(route('equipment.photos.destroy', [$equipment, $photo]))->assertRedirect(route('login'));
});

test('non-inventory roles are forbidden from managing inventory, units, and photos', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();
    $photo = EquipmentPhoto::factory()->for($equipment)->primary()->create();

    $this->actingAs($user)->get(route('equipment.index'))->assertForbidden();
    $this->actingAs($user)->get(route('equipment.show', $equipment))->assertForbidden();
    $this->actingAs($user)->get(route('equipment-units.index'))->assertForbidden();
    $this->actingAs($user)->post(route('equipment.store'), [])->assertForbidden();
    $this->actingAs($user)->put(route('equipment.update', $equipment), [])->assertForbidden();
    $this->actingAs($user)->delete(route('equipment.destroy', $equipment))->assertForbidden();

    $this->actingAs($user)->post(route('equipment.units.store', $equipment), [])->assertForbidden();
    $this->actingAs($user)->put(route('equipment.units.update', [$equipment, $unit]), [])->assertForbidden();
    $this->actingAs($user)->delete(route('equipment.units.destroy', [$equipment, $unit]))->assertForbidden();

    $this->actingAs($user)->post(route('equipment.photos.store', $equipment), [])->assertForbidden();
    $this->actingAs($user)->patch(route('equipment.photos.reorder', $equipment), [])->assertForbidden();
    $this->actingAs($user)->patch(route('equipment.photos.set-primary', [$equipment, $photo]))->assertForbidden();
    $this->actingAs($user)->delete(route('equipment.photos.destroy', [$equipment, $photo]))->assertForbidden();
})->with([
    'cashier' => [UserRole::Cashier],
    'customer' => [UserRole::Customer],
]);

test('policies enforce the inventory and purchase price role matrix', function (
    UserRole $role,
    bool $canManageInventory,
    bool $canManagePurchasePrice,
) {
    $user = User::factory()->create(['role' => $role]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();
    $photo = EquipmentPhoto::factory()->for($equipment)->create();

    expect($user->can('viewAny', Equipment::class))->toBe($canManageInventory)
        ->and($user->can('view', $equipment))->toBe($canManageInventory)
        ->and($user->can('create', Equipment::class))->toBe($canManageInventory)
        ->and($user->can('update', $equipment))->toBe($canManageInventory)
        ->and($user->can('delete', $equipment))->toBe($canManageInventory)
        ->and($user->can('viewAny', EquipmentUnit::class))->toBe($canManageInventory)
        ->and($user->can('view', $unit))->toBe($canManageInventory)
        ->and($user->can('create', EquipmentUnit::class))->toBe($canManageInventory)
        ->and($user->can('update', $unit))->toBe($canManageInventory)
        ->and($user->can('delete', $unit))->toBe($canManageInventory)
        ->and($user->can('managePurchasePrice', EquipmentUnit::class))->toBe($canManagePurchasePrice)
        ->and($user->can('create', EquipmentPhoto::class))->toBe($canManageInventory)
        ->and($user->can('update', $photo))->toBe($canManageInventory)
        ->and($user->can('delete', $photo))->toBe($canManageInventory);
})->with([
    'admin' => [UserRole::Admin, true, true],
    'owner manager' => [UserRole::OwnerManager, true, true],
    'warehouse staff' => [UserRole::WarehouseStaff, true, false],
    'cashier' => [UserRole::Cashier, false, false],
    'customer' => [UserRole::Customer, false, false],
]);

test('authorized roles can view equipment list with search, category filter, and status filter', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $tendaCategory = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);
    $carrierCategory = Category::factory()->create(['name' => 'Carrier', 'slug' => 'carrier']);

    $tenda = Equipment::factory()->for($tendaCategory)->create([
        'name' => 'Tenda Dome 4 Orang',
        'slug' => 'tenda-dome-4-orang',
        'price_per_day' => 55000,
        'is_active' => true,
    ]);
    EquipmentUnit::factory()->for($tenda)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($tenda)->rented()->create();
    EquipmentUnit::factory()->for($tenda)->inactive()->majorDamage()->create();
    EquipmentPhoto::factory()->for($tenda)->create([
        'sort_order' => 0,
        'is_primary' => false,
    ]);
    $primaryPhoto = EquipmentPhoto::factory()->for($tenda)->primary()->create([
        'sort_order' => 1,
    ]);

    $carrier = Equipment::factory()->for($carrierCategory)->inactive()->create([
        'name' => 'Carrier 60L',
        'slug' => 'carrier-60l',
        'price_per_day' => 35000,
    ]);
    EquipmentUnit::factory()->for($carrier)->rented()->create();

    Equipment::factory()->for($carrierCategory)->create([
        'name' => 'Matras Spon',
        'slug' => 'matras-spon',
        'is_active' => true,
    ]);

    $deletedEquipment = Equipment::factory()->for($tendaCategory)->create();
    EquipmentUnit::factory()->for($deletedEquipment)->create();
    EquipmentPhoto::factory()->for($deletedEquipment)->primary()->create();
    $deletedEquipment->delete();

    $this->actingAs($user)
        ->get(route('equipment.index', [
            'search' => 'Tenda',
            'category_id' => $tendaCategory->id,
            'status' => 'active',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $tenda->id)
            ->where('equipment.data.0.primary_photo_url', $primaryPhoto->url())
            ->where('equipment.data.0.units_count', 3)
            ->missing('equipment.data.0.active_units_count')
            ->where('equipment.data.0.available_units_count', 1)
            ->where('equipment.data.0.can_delete', false)
            ->missing('equipment.data.0.rented_units_count')
            ->missing('equipment.data.0.photos_count')
            ->missing('equipment.data.0.created_at')
            ->missing('equipment.data.0.updated_at')
            ->missing('equipment.data.0.damaged_units_count')
            ->missing('equipment.data.0.maintenance_units_count')
            ->missing('stats')
            ->has('categories', 2)
            ->reloadOnly(['equipment', 'filters'], fn (Assert $reload) => $reload
                ->has('equipment.data', 1)
                ->where('filters.search', 'Tenda')
                ->missing('categories')
            )
        );
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('equipment list can be filtered by photo presence and ignores invalid photo filter values', function () {
    $staff = User::factory()->warehouseStaff()->create();

    $withPhoto = Equipment::factory()->create(['name' => 'Tenda Berfoto', 'is_active' => true]);
    EquipmentPhoto::factory()->for($withPhoto)->primary()->create();

    $withoutPhoto = Equipment::factory()->create(['name' => 'Matras Polos', 'is_active' => true]);

    $this->actingAs($staff)
        ->get(route('equipment.index', ['photo' => 'without_photo']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->where('filters.photo', 'without_photo')
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $withoutPhoto->id));

    $this->actingAs($staff)
        ->get(route('equipment.index', ['photo' => 'with_photo']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->where('filters.photo', 'with_photo')
            ->has('equipment.data', 1)
            ->where('equipment.data.0.id', $withPhoto->id));

    $this->actingAs($staff)
        ->get(route('equipment.index', ['photo' => 'invalid']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->where('filters.photo', '')
            ->has('equipment.data', 2));
});

test('physical units list and equipment detail can be filtered only by valid unit condition values', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);

    $healthyEquipment = Equipment::factory()->create(['name' => 'Carrier Sehat']);
    EquipmentUnit::factory()->for($healthyEquipment)->create(['unit_condition' => EquipmentUnitCondition::Good]);

    $minorEquipment = Equipment::factory()->create(['name' => 'Tenda Rusak Ringan']);
    EquipmentUnit::factory()->for($minorEquipment)->create(['unit_condition' => EquipmentUnitCondition::Good]);
    $minorUnit = EquipmentUnit::factory()->for($minorEquipment)->minorDamage()->create();
    EquipmentUnit::factory()->for($minorEquipment)->majorDamage()->create();

    $majorOnlyEquipment = Equipment::factory()->create(['name' => 'Kompor Rusak Berat']);
    EquipmentUnit::factory()->for($majorOnlyEquipment)->majorDamage()->create();

    $this->actingAs($staff)
        ->get(route('equipment-units.index', ['condition' => 'damaged']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('filters.condition', '')
            ->has('units.data', 5)
        );

    $this->actingAs($staff)
        ->get(route('equipment-units.index', ['condition' => 'minor_damage']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('filters.condition', 'minor_damage')
            ->has('units.data', 1)
            ->where('units.data.0.id', $minorUnit->id)
        );

    $this->actingAs($staff)
        ->get(route('equipment-units.index', ['condition' => 'major_damage']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('filters.condition', 'major_damage')
            ->has('units.data', 2)
        );

    $this->actingAs($staff)
        ->get(route('equipment.show', [$minorEquipment, 'unit_condition' => EquipmentUnitCondition::MinorDamage->value]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitFilters.unit_condition', EquipmentUnitCondition::MinorDamage->value)
            ->has('units', 1)
            ->where('units.0.id', $minorUnit->id)
        );

    $this->actingAs($staff)
        ->get(route('equipment.show', [$minorEquipment, 'unit_condition' => 'damaged']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitFilters.unit_condition', '')
            ->has('units', 3)
        );
});

test('authorized roles can create, update, and soft-delete equipment', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $category = Category::factory()->create();

    $this->actingAs($user)
        ->post(route('equipment.store'), [
            'category_id' => $category->id,
            'name' => '  Tenda & Flysheet 2P  ',
            'slug' => '',
            'description' => '  Ringan dan tahan angin.  ',
            'specifications' => 'Berat 1.7 kg',
            'capacity' => '2 orang',
            'price_per_day' => 65000,
            'is_active' => true,
        ])
        ->assertRedirect(route('equipment.index'));

    $equipment = Equipment::query()->where('slug', 'tenda-dan-flysheet-2p')->first();

    expect($equipment)->not->toBeNull()
        ->and($equipment->name)->toBe('Tenda & Flysheet 2P')
        ->and((float) $equipment->price_per_day)->toBe(65000.0)
        ->and($equipment->is_active)->toBeTrue();

    $this->actingAs($user)
        ->from(route('equipment.show', $equipment))
        ->put(route('equipment.update', $equipment), [
            'category_id' => $category->id,
            'name' => 'Tenda & Flysheet 2P Pro',
            'slug' => 'Tenda & Flysheet 2P',
            'description' => '',
            'specifications' => '',
            'capacity' => '',
            'price_per_day' => 75000,
            'is_active' => false,
        ])
        ->assertRedirect(route('equipment.show', $equipment))
        ->assertSessionHasNoErrors();

    $equipment->refresh();

    expect($equipment->name)->toBe('Tenda & Flysheet 2P Pro')
        ->and($equipment->slug)->toBe('tenda-dan-flysheet-2p')
        ->and((float) $equipment->price_per_day)->toBe(75000.0)
        ->and($equipment->is_active)->toBeFalse()
        ->and($equipment->description)->toBeNull();

    $this->actingAs($user)
        ->delete(route('equipment.destroy', $equipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertSoftDeleted('equipment', ['id' => $equipment->id]);
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('equipment with rented or maintenance physical units cannot be deleted', function () {
    $staff = User::factory()->warehouseStaff()->create();

    $rentedEquipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($rentedEquipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);
    EquipmentUnit::factory()->for($rentedEquipment)->rented()->create();

    $this->actingAs($staff)
        ->from(route('equipment.index'))
        ->delete(route('equipment.destroy', $rentedEquipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertNotSoftDeleted('equipment', ['id' => $rentedEquipment->id]);

    $maintenanceEquipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($maintenanceEquipment)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    $this->actingAs($staff)
        ->from(route('equipment.index'))
        ->delete(route('equipment.destroy', $maintenanceEquipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertNotSoftDeleted('equipment', ['id' => $maintenanceEquipment->id]);

    $bothBlockingEquipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($bothBlockingEquipment)->rented()->create();
    EquipmentUnit::factory()->for($bothBlockingEquipment)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    $this->actingAs($staff)
        ->from(route('equipment.index'))
        ->delete(route('equipment.destroy', $bothBlockingEquipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertNotSoftDeleted('equipment', ['id' => $bothBlockingEquipment->id]);

    $deletableEquipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($deletableEquipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);
    EquipmentUnit::factory()->for($deletableEquipment)->inactive()->create();
    $retiredMaintenanceUnit = EquipmentUnit::factory()->for($deletableEquipment)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    $retiredMaintenanceUnit->delete();

    $this->actingAs($staff)
        ->from(route('equipment.index'))
        ->delete(route('equipment.destroy', $deletableEquipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertSoftDeleted('equipment', ['id' => $deletableEquipment->id]);
});

test('equipment list supports whitelisted per_page values and falls back to 10 for invalid values', function () {
    $owner = User::factory()->ownerManager()->create();
    $category = Category::factory()->create();
    Equipment::factory()->count(15)->for($category)->create();

    $this->actingAs($owner)
        ->get(route('equipment.index', ['per_page' => 20]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->where('equipment.per_page', 20)
            ->has('equipment.data', 15)
            ->where('equipment.data.0.primary_photo_url', null)
        );

    $this->actingAs($owner)
        ->get(route('equipment.index', ['per_page' => 999]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->where('equipment.per_page', 10)
            ->has('equipment.data', 10)
        );
});

test('creating equipment validates required fields, slug uniqueness, and numeric price bounds', function () {
    $owner = User::factory()->ownerManager()->create();
    $category = Category::factory()->create();
    Equipment::factory()->for($category)->create(['slug' => 'tenda-dome']);

    $this->actingAs($owner)
        ->post(route('equipment.store'), [])
        ->assertSessionHasErrors(['category_id', 'name', 'slug', 'price_per_day']);

    $this->actingAs($owner)
        ->post(route('equipment.store'), [
            'category_id' => 999999,
            'name' => str_repeat('a', 151),
            'slug' => 'tenda-dome',
            'price_per_day' => -5000,
            'is_active' => true,
        ])
        ->assertSessionHasErrors(['category_id', 'name', 'slug', 'price_per_day']);
});

test('updating equipment validates required fields, other equipment slug uniqueness, and numeric price bounds', function () {
    $owner = User::factory()->ownerManager()->create();
    $category = Category::factory()->create();
    $equipment = Equipment::factory()->for($category)->create(['slug' => 'tenda-dome']);
    $other = Equipment::factory()->for($category)->create(['slug' => 'carrier-60l']);

    $this->actingAs($owner)
        ->put(route('equipment.update', $equipment), [])
        ->assertSessionHasErrors(['category_id', 'name', 'slug', 'price_per_day']);

    $this->actingAs($owner)
        ->put(route('equipment.update', $equipment), [
            'category_id' => 999999,
            'name' => str_repeat('a', 151),
            'slug' => $other->slug,
            'price_per_day' => -1000,
            'is_active' => true,
        ])
        ->assertSessionHasErrors(['category_id', 'name', 'slug', 'price_per_day']);
});

test('equipment detail page lists and filters physical units and protects purchase price by role', function () {
    $owner = User::factory()->ownerManager()->create();
    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();

    $matchingUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1500000)->create([
        'unit_code' => 'TENT-EGR-001',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::MinorDamage,
        'notes' => 'Resleting luar sedikit seret',
    ]);
    EquipmentUnit::factory()->for($equipment)->rented()->withPurchasePrice(1500000)->create([
        'unit_code' => 'TENT-EGR-002',
        'unit_condition' => EquipmentUnitCondition::Good,
    ]);
    $inactiveUnit = EquipmentUnit::factory()->for($equipment)->inactive()->majorDamage()->create([
        'unit_code' => 'TENT-EGR-003',
    ]);

    $this->actingAs($owner)
        ->get(route('equipment.show', [
            'equipment' => $equipment,
            'unit_search' => 'EGR-001',
            'unit_status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('canManagePurchasePrice', true)
            ->missing('equipment.created_at')
            ->missing('equipment.updated_at')
            ->missing('unitStats')
            ->missing('eventDirectionOptions')
            ->has('units', 1)
            ->where('units.0.id', $matchingUnit->id)
            ->where('units.0.purchase_price', 1500000)
            ->missing('units.0.is_active')
            ->missing('units.0.created_at')
            ->missing('units.0.updated_at')
            ->where('summary.total_units', 3)
            ->where('summary.available_units', 1)
            ->reloadOnly(['units', 'unitFilters'], fn (Assert $reload) => $reload
                ->has('units', 1)
                ->where('unitFilters.unit_search', 'EGR-001')
                ->missing('equipment')
                ->missing('photos')
                ->missing('categories')
                ->missing('unitEvents')
                ->missing('summary')
            )
        );

    $this->actingAs($owner)
        ->get(route('equipment.show', [
            'equipment' => $equipment,
            'unit_status' => EquipmentUnitStatus::Inactive->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->has('units', 1)
            ->where('units.0.id', $inactiveUnit->id)
            ->where('units.0.status', EquipmentUnitStatus::Inactive->value)
            ->where('units.0.status_label', 'Nonaktif')
        );

    $this->actingAs($warehouse)
        ->get(route('equipment.show', $equipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('canManagePurchasePrice', false)
            ->where('units.0.purchase_price', null)
        );
});

test('owner manager can record purchase price on units while warehouse staff cannot set or overwrite it', function () {
    $owner = User::factory()->ownerManager()->create();
    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();

    $this->actingAs($owner)
        ->from(route('equipment.show', $equipment))
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => '  tent-msr-001 ',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'purchase_price' => 1850000,
            'notes' => 'Unit baru',
        ])
        ->assertRedirect(route('equipment.show', $equipment));

    $unit = EquipmentUnit::query()->where('unit_code', 'TENT-MSR-001')->first();

    expect($unit)->not->toBeNull()
        ->and((float) $unit->purchase_price)->toBe(1850000.0);

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipment))
        ->put(route('equipment.units.update', [$equipment, $unit]), [
            'unit_code' => 'TENT-MSR-001',
            'status' => EquipmentUnitStatus::Rented->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'purchase_price' => 1000,
            'notes' => 'Diperbarui oleh petugas gudang',
        ])
        ->assertRedirect(route('equipment.show', $equipment));

    $unit->refresh();

    expect($unit->status)->toBe(EquipmentUnitStatus::Rented)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::MinorDamage)
        ->and((float) $unit->purchase_price)->toBe(1850000.0);

    $this->actingAs($warehouse)
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => 'TENT-MSR-002',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'purchase_price' => 999000,
        ])
        ->assertRedirect();

    $warehouseCreated = EquipmentUnit::query()->where('unit_code', 'TENT-MSR-002')->first();

    expect($warehouseCreated)->not->toBeNull()
        ->and($warehouseCreated->purchase_price)->toBeNull();
});

test('authorized user can soft-delete a physical unit and scoped bindings reject mismatched equipment', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $equipmentA = Equipment::factory()->create();
    $equipmentB = Equipment::factory()->create();
    $unitA = EquipmentUnit::factory()->for($equipmentA)->create();

    $this->actingAs($warehouse)
        ->put(route('equipment.units.update', [$equipmentB, $unitA]), [
            'unit_code' => $unitA->unit_code,
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
        ])
        ->assertNotFound();

    $this->actingAs($warehouse)
        ->delete(route('equipment.units.destroy', [$equipmentB, $unitA]))
        ->assertNotFound();

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipmentA))
        ->delete(route('equipment.units.destroy', [$equipmentA, $unitA]))
        ->assertRedirect(route('equipment.show', $equipmentA));

    $this->assertSoftDeleted('equipment_units', ['id' => $unitA->id]);
});

test('authorized user can upload, reorder, set primary, and delete equipment photos', function () {
    Storage::fake('public');

    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipment))
        ->post(route('equipment.photos.store', $equipment), [
            'photos' => [
                UploadedFile::fake()->image('tenda-1.jpg', 800, 600),
                UploadedFile::fake()->image('tenda-2.png', 800, 600),
            ],
        ])
        ->assertRedirect(route('equipment.show', $equipment))
        ->assertSessionHasNoErrors();

    $photos = $equipment->photos()->get();

    expect($photos)->toHaveCount(2)
        ->and($photos[0]->is_primary)->toBeTrue()
        ->and($photos[1]->is_primary)->toBeFalse()
        ->and($photos[0]->sort_order)->toBe(0)
        ->and($photos[1]->sort_order)->toBe(1)
        ->and($photos[0]->path)->toEndWith('.webp')
        ->and($photos[0]->original_name)->toBe('tenda-1.jpg')
        ->and($photos[0]->file_size)->toBe(Storage::disk('public')->size($photos[0]->path))
        ->and($photos[0]->fileExtension())->toBe('WEBP')
        ->and($photos[1]->path)->toEndWith('.webp')
        ->and($photos[1]->original_name)->toBe('tenda-2.png')
        ->and($photos[1]->file_size)->toBe(Storage::disk('public')->size($photos[1]->path))
        ->and($photos[1]->fileExtension())->toBe('WEBP');

    Storage::disk('public')->assertExists($photos[0]->path);
    Storage::disk('public')->assertExists($photos[1]->path);

    $this->actingAs($warehouse)
        ->get(route('equipment.show', $equipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('photos.0.original_name', 'tenda-1.jpg')
            ->where('photos.0.file_extension', 'WEBP')
            ->where('photos.0.file_size', $photos[0]->file_size)
            ->where('photos.1.original_name', 'tenda-2.png')
            ->where('photos.1.file_extension', 'WEBP')
            ->where('photos.1.file_size', $photos[1]->file_size));

    $this->actingAs($warehouse)
        ->patch(route('equipment.photos.set-primary', [$otherEquipment, $photos[1]]))
        ->assertNotFound();

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipment))
        ->patch(route('equipment.photos.set-primary', [$equipment, $photos[1]]))
        ->assertRedirect(route('equipment.show', $equipment));

    expect($photos[0]->fresh()->is_primary)->toBeFalse()
        ->and($photos[1]->fresh()->is_primary)->toBeTrue();

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipment))
        ->patch(route('equipment.photos.reorder', $equipment), [
            'photo_ids' => [$photos[1]->id, $photos[0]->id],
        ])
        ->assertRedirect(route('equipment.show', $equipment));

    expect($photos[1]->fresh()->sort_order)->toBe(0)
        ->and($photos[0]->fresh()->sort_order)->toBe(1);

    $primaryPhotoPath = $photos[1]->path;

    $this->actingAs($warehouse)
        ->from(route('equipment.show', $equipment))
        ->delete(route('equipment.photos.destroy', [$equipment, $photos[1]]))
        ->assertRedirect(route('equipment.show', $equipment));

    $this->assertDatabaseMissing('equipment_photos', ['id' => $photos[1]->id]);
    Storage::disk('public')->assertMissing($primaryPhotoPath);
    expect($photos[0]->fresh()->is_primary)->toBeTrue();
});

test('photo upload rejects non-image files and reorder rejects photos from another equipment', function () {
    Storage::fake('public');

    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();
    $otherPhoto = EquipmentPhoto::factory()->for($otherEquipment)->create();

    $this->actingAs($warehouse)
        ->post(route('equipment.photos.store', $equipment), [
            'photos' => [
                UploadedFile::fake()->create('document.pdf', 100, 'application/pdf'),
            ],
        ])
        ->assertSessionHasErrors(['photos.0']);

    $this->actingAs($warehouse)
        ->patch(route('equipment.photos.reorder', $equipment), [
            'photo_ids' => [$otherPhoto->id],
        ])
        ->assertSessionHasErrors(['photo_ids.0']);
});

test('category cannot be deleted when it is still referenced by equipment', function () {
    $owner = User::factory()->ownerManager()->create();
    $category = Category::factory()->create();
    Equipment::factory()->for($category)->create();

    $this->actingAs($owner)
        ->from(route('categories.index'))
        ->delete(route('categories.destroy', $category))
        ->assertRedirect(route('categories.index'));

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});

test('global physical units page supports search, filters, stats, and purchase price RBAC', function () {
    $owner = User::factory()->ownerManager()->create();
    $warehouse = User::factory()->warehouseStaff()->create();

    $tent = Equipment::factory()->create(['name' => 'Tenda Dome 4 Orang']);
    $carrier = Equipment::factory()->create(['name' => 'Carrier 60L']);
    $deletedEquipment = Equipment::factory()->create(['name' => 'Alat Terhapus']);

    $maintenanceUnit = EquipmentUnit::factory()->for($tent)->create([
        'unit_code' => 'TENT-MNT-01',
        'status' => EquipmentUnitStatus::Maintenance,
        'unit_condition' => EquipmentUnitCondition::MinorDamage,
        'purchase_price' => 1450000,
        'notes' => 'Perlu ganti resleting',
    ]);
    EquipmentUnit::factory()->for($carrier)->create([
        'unit_code' => 'CARR-AVL-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
        'purchase_price' => 750000,
    ]);
    $inactiveUnit = EquipmentUnit::factory()->for($carrier)->inactive()->majorDamage()->create([
        'unit_code' => 'CARR-OFF-01',
    ]);
    EquipmentUnit::factory()->for($deletedEquipment)->create([
        'unit_code' => 'DEL-001',
    ]);
    $deletedEquipment->delete();

    $this->actingAs($owner)
        ->get(route('equipment-units.index', [
            'search' => 'TENT-MNT',
            'equipment_id' => $tent->id,
            'status' => EquipmentUnitStatus::Maintenance->value,
            'condition' => EquipmentUnitCondition::MinorDamage->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('canManagePurchasePrice', true)
            ->missing('filters.active')
            ->where('filters.equipment_id', (string) $tent->id)
            ->where('stats.total', 1)
            ->where('stats.available', 0)
            ->where('stats.rented', 0)
            ->where('stats.maintenance', 1)
            ->where('stats.inactive', 0)
            ->missing('stats.active')
            ->missing('stats.damaged')
            ->has('units.data', 1)
            ->where('units.data.0.id', $maintenanceUnit->id)
            ->where('units.data.0.equipment_slug', $tent->slug)
            ->where('units.data.0.equipment_name', 'Tenda Dome 4 Orang')
            ->where('units.data.0.purchase_price', 1450000)
            ->missing('units.data.0.is_active')
            ->missing('units.data.0.category_icon')
            ->missing('units.data.0.created_at')
            ->missing('units.data.0.updated_at')
        );

    $this->actingAs($owner)
        ->get(route('equipment-units.index', [
            'status' => EquipmentUnitStatus::Inactive->value,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('stats.total', 3)
            ->where('stats.available', 1)
            ->where('stats.rented', 0)
            ->where('stats.maintenance', 1)
            ->where('stats.inactive', 1)
            ->has('units.data', 1)
            ->where('units.data.0.id', $inactiveUnit->id)
            ->where('units.data.0.status', EquipmentUnitStatus::Inactive->value)
            ->where('units.data.0.status_label', 'Nonaktif')
            ->reloadOnly(['units', 'filters'], fn (Assert $reload) => $reload
                ->has('units.data', 1)
                ->where('filters.status', EquipmentUnitStatus::Inactive->value)
                ->missing('stats')
                ->missing('equipmentOptions')
            )
            ->reloadOnly(['units', 'stats'], fn (Assert $reload) => $reload
                ->has('units.data', 1)
                ->where('stats.inactive', 1)
                ->missing('equipmentOptions')
            )
        );

    $this->actingAs($owner)
        ->get(route('equipment-units.index', [
            'equipment_id' => $deletedEquipment->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('filters.equipment_id', '')
            ->where('stats.total', 3)
            ->has('units.data', 3)
        );

    $this->actingAs($warehouse)
        ->get(route('equipment-units.index', ['search' => 'TENT-MNT']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('canManagePurchasePrice', false)
            ->where('units.data.0.purchase_price', null)
        );
});

test('equipment detail page binds by slug and redirects to updated slug preserving query parameters', function () {
    $staff = User::factory()->warehouseStaff()->create();
    $category = Category::factory()->create();
    $equipment = Equipment::factory()->for($category)->create([
        'name' => 'Carrier Consina Tarebbi 60L',
        'slug' => 'carrier-consina-tarebbi-60l',
        'price_per_day' => 35000,
    ]);

    expect(route('equipment.show', $equipment, false))
        ->toBe('/kelola/inventaris/carrier-consina-tarebbi-60l');

    $this->actingAs($staff)
        ->get("/kelola/inventaris/{$equipment->slug}")
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('equipment.slug', 'carrier-consina-tarebbi-60l')
        );

    $this->actingAs($staff)
        ->get("/kelola/inventaris/{$equipment->id}")
        ->assertNotFound();

    // Updating slug while viewing detail page redirects to the new slug URL with query params intact
    $this->actingAs($staff)
        ->from(route('equipment.show', $equipment).'?tab=details')
        ->put(route('equipment.update', $equipment), [
            'category_id' => $category->id,
            'name' => 'Carrier Consina Tarebbi 60 Liter',
            'slug' => 'carrier-consina-tarebbi-60-liter',
            'description' => '',
            'specifications' => '',
            'capacity' => '60L',
            'price_per_day' => 40000,
            'is_active' => true,
        ])
        ->assertRedirect('/kelola/inventaris/carrier-consina-tarebbi-60-liter?tab=details');

    $equipment->refresh();

    // Updating slug from equipment index keeps redirecting back to equipment index
    $indexUrl = route('equipment.index', ['search' => 'carrier']);

    $this->actingAs($staff)
        ->from($indexUrl)
        ->put(route('equipment.update', $equipment), [
            'category_id' => $category->id,
            'name' => 'Carrier Consina Tarebbi 60L V2',
            'slug' => 'carrier-consina-tarebbi-60l-v2',
            'description' => '',
            'specifications' => '',
            'capacity' => '60L',
            'price_per_day' => 40000,
            'is_active' => true,
        ])
        ->assertRedirect($indexUrl);
});

test('deleting equipment from filtered index preserves query parameters and index counts exclude soft-deleted units', function () {
    $staff = User::factory()->warehouseStaff()->create();
    $category = Category::factory()->create();

    $withUnits = Equipment::factory()->for($category)->create(['name' => 'Alpha Tenda']);
    $withoutUnits = Equipment::factory()->for($category)->create(['name' => 'Beta Matras']);
    $maintenanceOnly = Equipment::factory()->for($category)->create(['name' => 'Charlie Kompor']);

    EquipmentUnit::factory()->for($withUnits)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($withUnits)->rented()->create();
    EquipmentUnit::factory()->for($withUnits)->create(['status' => EquipmentUnitStatus::Maintenance]);
    $deletedUnit = EquipmentUnit::factory()->for($withUnits)->create(['status' => EquipmentUnitStatus::Available]);
    $deletedUnit->delete();

    $deletedMaintenanceUnit = EquipmentUnit::factory()->for($withoutUnits)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    $deletedMaintenanceUnit->delete();

    EquipmentUnit::factory()->for($maintenanceOnly)->create([
        'status' => EquipmentUnitStatus::Maintenance,
    ]);

    $this->actingAs($staff)
        ->get(route('equipment.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/index')
            ->has('equipment.data', 3)
            ->where('equipment.data.0.id', $withUnits->id)
            ->where('equipment.data.0.units_count', 3)
            ->where('equipment.data.0.available_units_count', 1)
            ->where('equipment.data.0.can_delete', false)
            ->where('equipment.data.1.id', $withoutUnits->id)
            ->where('equipment.data.1.units_count', 0)
            ->where('equipment.data.1.available_units_count', 0)
            ->where('equipment.data.1.can_delete', true)
            ->where('equipment.data.2.id', $maintenanceOnly->id)
            ->where('equipment.data.2.units_count', 1)
            ->where('equipment.data.2.available_units_count', 0)
            ->where('equipment.data.2.can_delete', false)
        );

    $filteredIndexUrl = route('equipment.index', [
        'search' => 'Beta',
        'status' => 'active',
    ]);

    $this->actingAs($staff)
        ->from($filteredIndexUrl)
        ->delete(route('equipment.destroy', $withoutUnits))
        ->assertRedirect($filteredIndexUrl);

    $this->assertSoftDeleted('equipment', ['id' => $withoutUnits->id]);
});

test('updating equipment without is_active preserves hidden status and deleting from detail page redirects to index', function () {
    $staff = User::factory()->warehouseStaff()->create();
    $category = Category::factory()->create();
    $equipment = Equipment::factory()->for($category)->inactive()->create([
        'name' => 'Sleeping Bag Polar',
        'slug' => 'sleeping-bag-polar',
        'price_per_day' => 25000,
    ]);

    $this->actingAs($staff)
        ->from(route('equipment.show', $equipment))
        ->put(route('equipment.update', $equipment), [
            'category_id' => $category->id,
            'name' => 'Sleeping Bag Polar Pro',
            'slug' => 'sleeping-bag-polar',
            'price_per_day' => 30000,
        ])
        ->assertRedirect(route('equipment.show', $equipment))
        ->assertSessionHasNoErrors();

    expect($equipment->fresh()->is_active)->toBeFalse();

    $this->actingAs($staff)
        ->from(route('equipment.show', $equipment))
        ->delete(route('equipment.destroy', $equipment))
        ->assertRedirect(route('equipment.index'));

    $this->assertSoftDeleted('equipment', ['id' => $equipment->id]);
});

test('creating and updating physical units validate unit code format, uniqueness, enum values, and purchase price', function () {
    $owner = User::factory()->ownerManager()->create();
    $equipment = Equipment::factory()->create();
    $existingUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1250000)->create([
        'unit_code' => 'TENT-VAL-001',
    ]);
    $secondUnit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TENT-VAL-002',
    ]);
    $archivedUnit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TENT-VAL-OLD',
    ]);
    $archivedUnit->delete();

    $this->actingAs($owner)
        ->post(route('equipment.units.store', $equipment), [])
        ->assertSessionHasErrors(['unit_code', 'status', 'unit_condition']);

    $this->actingAs($owner)
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => 'INVALID CODE!',
            'status' => 'unknown_status',
            'unit_condition' => 'broken',
            'purchase_price' => -5000,
        ])
        ->assertSessionHasErrors(['unit_code', 'status', 'unit_condition', 'purchase_price']);

    $this->actingAs($owner)
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => 'tent-val-001',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
        ])
        ->assertSessionHasErrors(['unit_code']);

    $this->actingAs($owner)
        ->post(route('equipment.units.store', $equipment), [
            'unit_code' => 'tent-val-old',
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
        ])
        ->assertSessionHasErrors(['unit_code']);

    $this->actingAs($owner)
        ->put(route('equipment.units.update', [$equipment, $secondUnit]), [
            'unit_code' => $existingUnit->unit_code,
            'status' => 'invalid',
            'unit_condition' => 'invalid',
            'purchase_price' => -100,
        ])
        ->assertSessionHasErrors(['unit_code', 'status', 'unit_condition', 'purchase_price']);

    // Omitting purchase_price preserves the existing recorded value
    $this->actingAs($owner)
        ->put(route('equipment.units.update', [$equipment, $existingUnit]), [
            'unit_code' => $existingUnit->unit_code,
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'notes' => 'Catatan diperbarui tanpa mengubah harga beli',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect((float) $existingUnit->fresh()->purchase_price)->toBe(1250000.0);

    // Explicitly sending empty purchase_price clears it to null
    $this->actingAs($owner)
        ->put(route('equipment.units.update', [$equipment, $existingUnit]), [
            'unit_code' => $existingUnit->unit_code,
            'status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::Good->value,
            'purchase_price' => '',
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    expect($existingUnit->fresh()->purchase_price)->toBeNull();
});

test('photo endpoints validate upload limits, reject partial or duplicate reorder lists, and enforce scoped deletion', function () {
    Storage::fake('public');

    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();
    $photoA = EquipmentPhoto::factory()->for($equipment)->primary()->create(['sort_order' => 0]);
    $photoB = EquipmentPhoto::factory()->for($equipment)->create(['sort_order' => 1]);
    $otherPhoto = EquipmentPhoto::factory()->for($otherEquipment)->primary()->create();

    $this->actingAs($warehouse)
        ->post(route('equipment.photos.store', $equipment), [
            'photos' => [],
        ])
        ->assertSessionHasErrors(['photos']);

    $tooManyPhotos = array_map(
        static fn (int $index): UploadedFile => UploadedFile::fake()->image("photo-{$index}.jpg", 200, 200),
        range(1, 11),
    );

    $this->actingAs($warehouse)
        ->post(route('equipment.photos.store', $equipment), [
            'photos' => $tooManyPhotos,
        ])
        ->assertSessionHasErrors(['photos']);

    $this->actingAs($warehouse)
        ->patch(route('equipment.photos.reorder', $equipment), [
            'photo_ids' => [$photoA->id],
        ])
        ->assertSessionHasErrors(['photo_ids']);

    $this->actingAs($warehouse)
        ->patch(route('equipment.photos.reorder', $equipment), [
            'photo_ids' => [$photoA->id, $photoA->id],
        ])
        ->assertSessionHasErrors(['photo_ids.0', 'photo_ids.1']);

    $this->actingAs($warehouse)
        ->delete(route('equipment.photos.destroy', [$equipment, $otherPhoto]))
        ->assertNotFound();

    expect($photoA->fresh()->sort_order)->toBe(0)
        ->and($photoB->fresh()->sort_order)->toBe(1)
        ->and($otherPhoto->fresh())->not->toBeNull();
});

test('equipment detail page supports targeted partial reloads for equipment, photos, and unit mutations', function () {
    $staff = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentPhoto::factory()->for($equipment)->primary()->create();

    $this->actingAs($staff)
        ->get(route('equipment.show', $equipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->reloadOnly(['equipment'], fn (Assert $reload) => $reload
                ->where('equipment.id', $equipment->id)
                ->missing('units')
                ->missing('photos')
                ->missing('categories')
                ->missing('summary')
            )
            ->reloadOnly(['equipment', 'photos'], fn (Assert $reload) => $reload
                ->where('equipment.id', $equipment->id)
                ->has('photos', 1)
                ->missing('units')
                ->missing('categories')
                ->missing('summary')
            )
            ->reloadOnly(['units', 'summary'], fn (Assert $reload) => $reload
                ->has('units', 1)
                ->where('summary.total_units', 1)
                ->missing('equipment')
                ->missing('photos')
                ->missing('categories')
            )
        );
});

test('uploaded equipment photos are proportionally downscaled to max 1600px webp without upscaling small images', function () {
    Storage::fake('public');

    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();

    $this->actingAs($warehouse)
        ->post(route('equipment.photos.store', $equipment), [
            'photos' => [
                UploadedFile::fake()->image('oversized-tent.jpg', 2400, 1800),
                UploadedFile::fake()->image('compact-stove.png', 600, 400),
            ],
        ])
        ->assertRedirect()
        ->assertSessionHasNoErrors();

    $photos = $equipment->photos()->get();

    expect($photos)->toHaveCount(2);

    $oversizedInfo = getimagesizefromstring((string) Storage::disk('public')->get($photos[0]->path));
    $compactInfo = getimagesizefromstring((string) Storage::disk('public')->get($photos[1]->path));

    expect($oversizedInfo)->toBeArray()
        ->and($oversizedInfo[0])->toBe(1600)
        ->and($oversizedInfo[1])->toBe(1200)
        ->and($oversizedInfo[2])->toBe(IMAGETYPE_WEBP)
        ->and($compactInfo)->toBeArray()
        ->and($compactInfo[0])->toBe(600)
        ->and($compactInfo[1])->toBe(400)
        ->and($compactInfo[2])->toBe(IMAGETYPE_WEBP);

    foreach ($photos as $photo) {
        expect($photo->placeholder_data_url)
            ->toBeString()
            ->toStartWith('data:image/webp;base64,');

        $placeholderBinary = base64_decode(
            substr((string) $photo->placeholder_data_url, strlen('data:image/webp;base64,')),
            true,
        );
        $placeholderInfo = is_string($placeholderBinary) ? getimagesizefromstring($placeholderBinary) : false;

        expect($placeholderInfo)->toBeArray()
            ->and(max($placeholderInfo[0], $placeholderInfo[1]))->toBeLessThanOrEqual(32)
            ->and($placeholderInfo[2])->toBe(IMAGETYPE_WEBP);
    }
});

test('equipment show and global units index provide unit code suggestions including soft-deleted units and avoiding global collisions', function () {
    $warehouse = User::factory()->warehouseStaff()->create();

    $tent = Equipment::factory()->create(['name' => 'A - Tenda Dome']);
    $otherEquipment = Equipment::factory()->create(['name' => 'B - Peralatan Lain']);
    $newEquipment = Equipment::factory()->create(['name' => 'C - Kompor Baru']);

    EquipmentUnit::factory()->for($tent)->create(['unit_code' => 'TENT-EGR-001']);
    $archivedTent = EquipmentUnit::factory()->for($tent)->create(['unit_code' => 'TENT-EGR-002']);
    $archivedTent->delete();

    // Global collision: another equipment already claimed TENT-EGR-003
    EquipmentUnit::factory()->for($otherEquipment)->create(['unit_code' => 'TENT-EGR-003']);

    $this->actingAs($warehouse)
        ->get(route('equipment.show', $tent))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitCodeSuggestion.suggested_unit_code', 'TENT-EGR-004')
            ->where('unitCodeSuggestion.latest_unit_code', 'TENT-EGR-002'));

    $this->actingAs($warehouse)
        ->get(route('equipment.show', $newEquipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitCodeSuggestion.suggested_unit_code', null)
            ->where('unitCodeSuggestion.latest_unit_code', null));

    $this->actingAs($warehouse)
        ->get(route('equipment-units.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->has('equipmentOptions', 3)
            ->where('equipmentOptions.0.value', (string) $tent->id)
            ->where('equipmentOptions.0.suggested_unit_code', 'TENT-EGR-004')
            ->where('equipmentOptions.0.latest_unit_code', 'TENT-EGR-002')
            ->where('equipmentOptions.2.value', (string) $newEquipment->id)
            ->where('equipmentOptions.2.suggested_unit_code', null)
            ->where('equipmentOptions.2.latest_unit_code', null));
});
