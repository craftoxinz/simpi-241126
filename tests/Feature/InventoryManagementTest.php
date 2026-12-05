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

test('authorized roles can view equipment list with search, category filter, status filter, and accurate catalog summary stats', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $tendaCategory = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);
    $carrierCategory = Category::factory()->create(['name' => 'Carrier', 'slug' => 'carrier']);

    $tenda = Equipment::factory()->for($tendaCategory)->create([
        'name' => 'Tenda Dome 4 Orang',
        'slug' => 'tenda-dome-4-orang',
        'price_per_day' => 55000,
        'is_active' => true,
    ]);
    EquipmentUnit::factory()->for($tenda)->create(['status' => EquipmentUnitStatus::Available, 'is_active' => true]);
    EquipmentUnit::factory()->for($tenda)->rented()->create(['is_active' => true]);
    EquipmentUnit::factory()->for($tenda)->inactive()->majorDamage()->create();
    EquipmentPhoto::factory()->for($tenda)->primary()->create();

    $carrier = Equipment::factory()->for($carrierCategory)->inactive()->create([
        'name' => 'Carrier 60L',
        'slug' => 'carrier-60l',
        'price_per_day' => 35000,
    ]);
    EquipmentUnit::factory()->for($carrier)->rented()->create(['is_active' => true]);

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
            ->where('equipment.data.0.units_count', 3)
            ->where('equipment.data.0.active_units_count', 2)
            ->where('equipment.data.0.available_units_count', 1)
            ->where('equipment.data.0.rented_units_count', 1)
            ->where('equipment.data.0.photos_count', 1)
            ->missing('equipment.data.0.damaged_units_count')
            ->missing('equipment.data.0.maintenance_units_count')
            ->where('stats.total_equipment', 3)
            ->where('stats.active_equipment', 2)
            ->where('stats.categories_used', 2)
            ->where('stats.with_available_stock', 1)
            ->where('stats.without_units', 1)
            ->where('stats.with_photos', 1)
        );
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('physical units list and equipment detail can be filtered by unit condition including damaged', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);

    $healthyEquipment = Equipment::factory()->create(['name' => 'Carrier Sehat']);
    EquipmentUnit::factory()->for($healthyEquipment)->create(['unit_condition' => EquipmentUnitCondition::Good]);

    $minorEquipment = Equipment::factory()->create(['name' => 'Tenda Rusak Ringan']);
    $goodUnit = EquipmentUnit::factory()->for($minorEquipment)->create(['unit_condition' => EquipmentUnitCondition::Good]);
    $minorUnit = EquipmentUnit::factory()->for($minorEquipment)->minorDamage()->create();
    $majorUnit = EquipmentUnit::factory()->for($minorEquipment)->majorDamage()->create();

    $majorOnlyEquipment = Equipment::factory()->create(['name' => 'Kompor Rusak Berat']);
    EquipmentUnit::factory()->for($majorOnlyEquipment)->majorDamage()->create();

    $this->actingAs($staff)
        ->get(route('equipment-units.index', ['condition' => 'damaged']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('filters.condition', 'damaged')
            ->has('units.data', 3)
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
        ->get(route('equipment.show', [$minorEquipment, 'unit_condition' => 'damaged']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('unitFilters.unit_condition', 'damaged')
            ->has('units', 2)
            ->where('units', function ($units) use ($minorUnit, $majorUnit, $goodUnit): bool {
                $ids = collect($units)->pluck('id')->all();

                return in_array($minorUnit->id, $ids, true)
                    && in_array($majorUnit->id, $ids, true)
                    && ! in_array($goodUnit->id, $ids, true);
            })
        );
});

test('authorized roles can create, update, and soft-delete equipment', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $category = Category::factory()->create();

    $this->actingAs($user)
        ->post(route('equipment.store'), [
            'category_id' => $category->id,
            'name' => '  Tenda Ultralight 2P  ',
            'slug' => '',
            'description' => '  Ringan dan tahan angin.  ',
            'specifications' => 'Berat 1.7 kg',
            'capacity' => '2 orang',
            'price_per_day' => 65000,
            'is_active' => true,
        ])
        ->assertRedirect(route('equipment.index'));

    $equipment = Equipment::query()->where('slug', 'tenda-ultralight-2p')->first();

    expect($equipment)->not->toBeNull()
        ->and($equipment->name)->toBe('Tenda Ultralight 2P')
        ->and((float) $equipment->price_per_day)->toBe(65000.0)
        ->and($equipment->is_active)->toBeTrue();

    $this->actingAs($user)
        ->from(route('equipment.show', $equipment))
        ->put(route('equipment.update', $equipment), [
            'category_id' => $category->id,
            'name' => 'Tenda Ultralight 2P Pro',
            'slug' => 'tenda-ultralight-2p',
            'description' => '',
            'specifications' => '',
            'capacity' => '',
            'price_per_day' => 75000,
            'is_active' => false,
        ])
        ->assertRedirect(route('equipment.show', $equipment))
        ->assertSessionHasNoErrors();

    $equipment->refresh();

    expect($equipment->name)->toBe('Tenda Ultralight 2P Pro')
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

test('equipment detail page lists and filters physical units and protects purchase price by role', function () {
    $owner = User::factory()->ownerManager()->create();
    $warehouse = User::factory()->warehouseStaff()->create();
    $equipment = Equipment::factory()->create();

    $matchingUnit = EquipmentUnit::factory()->for($equipment)->withPurchasePrice(1500000)->create([
        'unit_code' => 'TENT-EGR-001',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::MinorDamage,
        'is_active' => true,
        'notes' => 'Resleting luar sedikit seret',
    ]);
    EquipmentUnit::factory()->for($equipment)->rented()->withPurchasePrice(1500000)->create([
        'unit_code' => 'TENT-EGR-002',
        'unit_condition' => EquipmentUnitCondition::Good,
        'is_active' => true,
    ]);

    $this->actingAs($owner)
        ->get(route('equipment.show', [
            'equipment' => $equipment,
            'unit_search' => 'EGR-001',
            'unit_status' => EquipmentUnitStatus::Available->value,
            'unit_condition' => EquipmentUnitCondition::MinorDamage->value,
            'unit_active' => 'active',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment/show')
            ->where('canManagePurchasePrice', true)
            ->has('units', 1)
            ->where('units.0.id', $matchingUnit->id)
            ->where('units.0.purchase_price', 1500000)
            ->where('unitStats.total', 2)
            ->where('unitStats.available', 1)
            ->where('unitStats.rented', 1)
            ->where('unitStats.damaged', 1)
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
            'is_active' => true,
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
            'is_active' => true,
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
            'is_active' => true,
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
            'is_active' => true,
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
        ->and($photos[1]->sort_order)->toBe(1);

    Storage::disk('public')->assertExists($photos[0]->path);
    Storage::disk('public')->assertExists($photos[1]->path);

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
        'is_active' => true,
        'notes' => 'Perlu ganti resleting',
    ]);
    EquipmentUnit::factory()->for($carrier)->create([
        'unit_code' => 'CARR-AVL-01',
        'status' => EquipmentUnitStatus::Available,
        'unit_condition' => EquipmentUnitCondition::Good,
        'purchase_price' => 750000,
        'is_active' => true,
    ]);
    EquipmentUnit::factory()->for($carrier)->inactive()->majorDamage()->create([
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
            'condition' => 'damaged',
            'active' => 'active',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/index')
            ->where('canManagePurchasePrice', true)
            ->where('stats.total', 3)
            ->where('stats.active', 2)
            ->where('stats.available', 1)
            ->where('stats.maintenance', 1)
            ->where('stats.damaged', 2)
            ->has('units.data', 1)
            ->where('units.data.0.id', $maintenanceUnit->id)
            ->where('units.data.0.equipment_name', 'Tenda Dome 4 Orang')
            ->where('units.data.0.purchase_price', 1450000)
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
