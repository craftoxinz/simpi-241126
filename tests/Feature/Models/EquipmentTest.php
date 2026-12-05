<?php

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use Database\Seeders\CategorySeeder;
use Database\Seeders\EquipmentSeeder;

test('equipment belongs to a category and relates to units and ordered photos', function () {
    $category = Category::factory()->create();
    $equipment = Equipment::factory()->for($category)->create([
        'price_per_day' => 45000,
    ]);

    $unit = EquipmentUnit::factory()->for($equipment)->create();
    $secondPhoto = EquipmentPhoto::factory()->for($equipment)->create(['sort_order' => 2, 'is_primary' => false]);
    $firstPhoto = EquipmentPhoto::factory()->for($equipment)->primary()->create(['sort_order' => 1]);

    expect($equipment->category->is($category))->toBeTrue()
        ->and($equipment->units)->toHaveCount(1)
        ->and($equipment->units->first()->is($unit))->toBeTrue()
        ->and($equipment->photos->pluck('id')->all())->toBe([$firstPhoto->id, $secondPhoto->id])
        ->and($equipment->primaryPhoto->is($firstPhoto))->toBeTrue()
        ->and($equipment->price_per_day)->toBe('45000.00')
        ->and($equipment->is_active)->toBeTrue();
});

test('equipment unit defaults to available status, good condition, and active rotation', function () {
    $equipment = Equipment::factory()->create();

    $unit = EquipmentUnit::create([
        'equipment_id' => $equipment->id,
        'unit_code' => 'TENT-DEF-001',
    ]);

    expect($unit->status)->toBe(EquipmentUnitStatus::Available)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::Good)
        ->and($unit->is_active)->toBeTrue()
        ->and($unit->purchase_price)->toBeNull();
});

test('equipment seeder is idempotent and seeds initial camping gear and physical units', function () {
    $this->seed(CategorySeeder::class);
    $this->seed(EquipmentSeeder::class);
    $this->seed(EquipmentSeeder::class);

    expect(Equipment::count())->toBe(5)
        ->and(EquipmentUnit::count())->toBe(12);

    $this->assertDatabaseHas('equipment', [
        'slug' => 'tenda-dome-eiger-4-orang',
    ]);
    $this->assertDatabaseHas('equipment_units', [
        'unit_code' => 'TENT-EGR-001',
    ]);
});
