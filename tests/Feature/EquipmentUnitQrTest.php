<?php

use App\Enums\EquipmentUnitStatus;
use App\Enums\UserRole;
use App\Http\Controllers\EquipmentUnitQrController;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Sequence;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when accessing unit qr endpoints', function () {
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();

    $this->get(route('equipment-units.qr.print'))->assertRedirect(route('login'));
    $this->get(route('equipment-units.qr.show', $unit))->assertRedirect(route('login'));
    $this->get(route('equipment-units.qr.download', $unit))->assertRedirect(route('login'));
});

test('non-inventory roles are forbidden from accessing unit qr endpoints', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();

    $this->actingAs($user)->get(route('equipment-units.qr.print'))->assertForbidden();
    $this->actingAs($user)->get(route('equipment-units.qr.show', $unit))->assertForbidden();
    $this->actingAs($user)->get(route('equipment-units.qr.download', $unit))->assertForbidden();
})->with([
    'cashier' => [UserRole::Cashier],
    'customer' => [UserRole::Customer],
]);

test('authorized roles can preview, download, and open printable qr labels', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $category = Category::factory()->create(['name' => 'Tenda']);
    $equipment = Equipment::factory()->for($category)->create(['name' => 'Tenda Dome 4 Orang']);
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TND-001',
        'status' => EquipmentUnitStatus::Available,
    ]);

    $showResponse = $this->actingAs($user)
        ->getJson(route('equipment-units.qr.show', $unit))
        ->assertOk()
        ->assertJsonCount(5)
        ->assertJson([
            'id' => $unit->id,
            'unit_code' => 'TND-001',
            'equipment_name' => 'Tenda Dome 4 Orang',
            'category_name' => 'Tenda',
        ])
        ->assertJsonPath('qr_svg', fn (string $svg): bool => str_starts_with($svg, '<svg'));

    expect($showResponse->headers->get('Cache-Control'))
        ->toContain('private')
        ->toContain('no-cache')
        ->and($showResponse->headers->get('ETag'))->not->toBeEmpty();

    $downloadResponse = $this->actingAs($user)
        ->get(route('equipment-units.qr.download', $unit))
        ->assertOk();

    expect($downloadResponse->headers->get('Content-Type'))->toContain('image/svg+xml')
        ->and($downloadResponse->headers->get('Content-Disposition'))->toContain('attachment; filename="qr-TND-001.svg"')
        ->and($downloadResponse->headers->get('Cache-Control'))->toContain('private')->toContain('no-cache')
        ->and($downloadResponse->headers->get('ETag'))->not->toBeEmpty()
        ->and($downloadResponse->getContent())->toStartWith('<?xml')
        ->and($downloadResponse->getContent())->toContain('<svg');

    $this->actingAs($user)
        ->get(route('equipment-units.qr.print'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 1)
            ->where('totalMatching', 1)
            ->where('maxPrintable', EquipmentUnitQrController::MAX_PRINTABLE_UNITS)
            ->where('units.0.id', $unit->id)
            ->where('units.0.unit_code', 'TND-001')
            ->where('units.0.equipment_name', 'Tenda Dome 4 Orang')
            ->where('units.0.category_name', 'Tenda')
            ->where('units.0.qr_svg', fn (string $svg): bool => str_starts_with($svg, '<svg')));
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('unit qr preview and download revalidate with etag and invalidate when unit code changes', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create(['unit_code' => 'TND-001']);

    $showResponse = $this->actingAs($staff)
        ->getJson(route('equipment-units.qr.show', $unit))
        ->assertOk();
    $showEtag = (string) $showResponse->headers->get('ETag');

    $this->actingAs($staff)
        ->withHeader('If-None-Match', $showEtag)
        ->getJson(route('equipment-units.qr.show', $unit))
        ->assertNotModified();

    $downloadResponse = $this->actingAs($staff)
        ->get(route('equipment-units.qr.download', $unit))
        ->assertOk();
    $downloadEtag = (string) $downloadResponse->headers->get('ETag');

    $this->actingAs($staff)
        ->withHeader('If-None-Match', $downloadEtag)
        ->get(route('equipment-units.qr.download', $unit))
        ->assertNotModified();

    $unit->update(['unit_code' => 'TND-009']);

    $refreshedShow = $this->actingAs($staff)
        ->withHeader('If-None-Match', $showEtag)
        ->getJson(route('equipment-units.qr.show', $unit))
        ->assertOk()
        ->assertJsonPath('unit_code', 'TND-009');

    expect($refreshedShow->headers->get('ETag'))->not->toBe($showEtag);

    $refreshedDownload = $this->actingAs($staff)
        ->withHeader('If-None-Match', $downloadEtag)
        ->get(route('equipment-units.qr.download', $unit))
        ->assertOk();

    expect($refreshedDownload->headers->get('ETag'))->not->toBe($downloadEtag)
        ->and($refreshedDownload->headers->get('Content-Disposition'))
        ->toContain('attachment; filename="qr-TND-009.svg"');
});

test('unit qr download sanitizes special characters in unit code for the filename', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TND/001 #A',
    ]);

    $response = $this->actingAs($staff)
        ->get(route('equipment-units.qr.download', $unit))
        ->assertOk();

    expect($response->headers->get('Content-Disposition'))
        ->toContain('attachment; filename="qr-TND-001-A.svg"');
});

test('unit qr preview and download return 404 for archived units or units of archived equipment', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);

    $activeEquipment = Equipment::factory()->create();
    $deletedUnit = EquipmentUnit::factory()->for($activeEquipment)->create();
    $deletedUnit->delete();

    $archivedEquipment = Equipment::factory()->create();
    $orphanedUnit = EquipmentUnit::factory()->for($archivedEquipment)->create();
    $archivedEquipment->delete();

    $this->actingAs($staff)->getJson(route('equipment-units.qr.show', $deletedUnit))->assertNotFound();
    $this->actingAs($staff)->get(route('equipment-units.qr.download', $deletedUnit))->assertNotFound();

    $this->actingAs($staff)->getJson(route('equipment-units.qr.show', $orphanedUnit))->assertNotFound();
    $this->actingAs($staff)->get(route('equipment-units.qr.download', $orphanedUnit))->assertNotFound();
});

test('printable qr page prioritizes manual unit ids over other filters and excludes archived records', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $carrierCategory = Category::factory()->create(['name' => 'Carrier']);
    $tendaCategory = Category::factory()->create(['name' => 'Tenda']);

    $carrier = Equipment::factory()->for($carrierCategory)->create(['name' => 'Carrier 60L']);
    $tenda = Equipment::factory()->for($tendaCategory)->create(['name' => 'Tenda Ultralight']);

    $unitA = EquipmentUnit::factory()->for($carrier)->create(['unit_code' => 'CAR-001']);
    EquipmentUnit::factory()->for($carrier)->create(['unit_code' => 'CAR-002']);
    $unitC = EquipmentUnit::factory()->for($tenda)->create(['unit_code' => 'TND-001']);

    $deletedUnit = EquipmentUnit::factory()->for($carrier)->create(['unit_code' => 'CAR-999']);
    $deletedUnit->delete();

    $archivedEquipment = Equipment::factory()->for($carrierCategory)->create(['name' => 'Archived Gear']);
    $orphanedUnit = EquipmentUnit::factory()->for($archivedEquipment)->create(['unit_code' => 'ARC-001']);
    $archivedEquipment->delete();

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', [
            'units' => implode(',', [$unitA->id, $unitC->id, $unitA->id, $deletedUnit->id, $orphanedUnit->id, 'invalid']),
            'category_id' => $carrierCategory->id,
            'equipment_id' => $carrier->id,
            'search' => 'ignored',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 2)
            ->where('totalMatching', 2)
            ->where('units.0.unit_code', 'CAR-001')
            ->where('units.1.unit_code', 'TND-001')
            ->where('filters.units', "{$unitA->id},{$unitC->id}")
            ->where('filters.category_id', '')
            ->where('filters.equipment_id', '')
            ->where('filters.search', ''));
});

test('printable qr page filters by category and equipment and scopes equipment options to the selected category', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $carrierCategory = Category::factory()->create(['name' => 'Carrier']);
    $tendaCategory = Category::factory()->create(['name' => 'Tenda']);

    $carrier = Equipment::factory()->for($carrierCategory)->create(['name' => 'Carrier 60L']);
    $tenda = Equipment::factory()->for($tendaCategory)->create(['name' => 'Tenda Ultralight']);

    $carrierUnit = EquipmentUnit::factory()->for($carrier)->create([
        'unit_code' => 'CAR-001',
        'status' => EquipmentUnitStatus::Maintenance,
    ]);
    EquipmentUnit::factory()->for($tenda)->create(['unit_code' => 'TND-001']);

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', [
            'category_id' => $carrierCategory->id,
            'equipment_id' => $carrier->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 1)
            ->where('totalMatching', 1)
            ->where('units.0.id', $carrierUnit->id)
            ->has('equipmentOptions', 1)
            ->where('equipmentOptions.0.value', (string) $carrier->id)
            ->where('filters.units', '')
            ->where('filters.category_id', (string) $carrierCategory->id)
            ->where('filters.equipment_id', (string) $carrier->id));
});

test('printable qr page searches by both unit code and equipment name', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $carrier = Equipment::factory()->create(['name' => 'Carrier Consina 60L']);
    $tenda = Equipment::factory()->create(['name' => 'Tenda Ultralight']);

    $carrierUnit = EquipmentUnit::factory()->for($carrier)->create(['unit_code' => 'CAR-001']);
    $tendaUnit = EquipmentUnit::factory()->for($tenda)->create(['unit_code' => 'TND-001']);

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', ['search' => 'TND-001']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 1)
            ->where('units.0.id', $tendaUnit->id)
            ->where('filters.search', 'TND-001'));

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', ['search' => 'Consina']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 1)
            ->where('units.0.id', $carrierUnit->id)
            ->where('filters.search', 'Consina'));
});

test('printable qr page resets incompatible or invalid category and equipment filters', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $carrierCategory = Category::factory()->create(['name' => 'Carrier']);
    $tendaCategory = Category::factory()->create(['name' => 'Tenda']);

    $carrier = Equipment::factory()->for($carrierCategory)->create(['name' => 'Carrier 60L']);
    $tenda = Equipment::factory()->for($tendaCategory)->create(['name' => 'Tenda Ultralight']);

    EquipmentUnit::factory()->for($carrier)->create(['unit_code' => 'CAR-001']);
    $tendaUnit = EquipmentUnit::factory()->for($tenda)->create(['unit_code' => 'TND-001']);

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', [
            'category_id' => $tendaCategory->id,
            'equipment_id' => $carrier->id,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 1)
            ->where('units.0.id', $tendaUnit->id)
            ->where('filters.category_id', (string) $tendaCategory->id)
            ->where('filters.equipment_id', ''));

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print', [
            'category_id' => 999999,
            'equipment_id' => 999999,
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', 2)
            ->where('totalMatching', 2)
            ->where('filters.category_id', '')
            ->where('filters.equipment_id', ''));
});

test('printable qr page caps rendered labels at the maximum printable limit while reporting total matching units', function () {
    $staff = User::factory()->create(['role' => UserRole::WarehouseStaff]);
    $equipment = Equipment::factory()->create(['name' => 'Matras Gunung']);
    $totalUnits = EquipmentUnitQrController::MAX_PRINTABLE_UNITS + 2;

    EquipmentUnit::factory()
        ->count($totalUnits)
        ->for($equipment)
        ->sequence(fn (Sequence $sequence): array => [
            'unit_code' => sprintf('MTR-%03d', $sequence->index + 1),
        ])
        ->create();

    $this->actingAs($staff)
        ->get(route('equipment-units.qr.print'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('equipment-units/print-qr')
            ->has('units', EquipmentUnitQrController::MAX_PRINTABLE_UNITS)
            ->where('totalMatching', $totalUnits)
            ->where('maxPrintable', EquipmentUnitQrController::MAX_PRINTABLE_UNITS)
            ->where('units.0.unit_code', 'MTR-001')
            ->where('units.99.unit_code', 'MTR-100'));
});
