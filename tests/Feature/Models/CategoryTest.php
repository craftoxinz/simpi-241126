<?php

use App\Models\Category;
use Database\Seeders\CategorySeeder;
use Illuminate\Database\QueryException;

test('creates a category with nullable description and icon by default', function () {
    $category = Category::create([
        'name' => 'Tenda',
        'slug' => 'tenda',
    ]);

    expect($category->name)->toBe('Tenda')
        ->and($category->slug)->toBe('tenda')
        ->and($category->description)->toBeNull()
        ->and($category->icon)->toBeNull();

    $this->assertDatabaseHas('categories', [
        'id' => $category->id,
        'name' => 'Tenda',
        'slug' => 'tenda',
        'description' => null,
        'icon' => null,
    ]);
});

test('stores description and icon attributes and supports factory withIcon state', function () {
    $category = Category::factory()->withIcon('backpack')->create([
        'name' => 'Carrier & Tas',
        'slug' => 'carrier-dan-tas',
        'description' => 'Tas carrier dan daypack pendakian.',
    ]);

    $fresh = $category->fresh();

    expect($fresh->description)->toBe('Tas carrier dan daypack pendakian.')
        ->and($fresh->icon)->toBe('backpack');

    $this->assertDatabaseHas('categories', [
        'id' => $category->id,
        'name' => 'Carrier & Tas',
        'slug' => 'carrier-dan-tas',
        'description' => 'Tas carrier dan daypack pendakian.',
        'icon' => 'backpack',
    ]);
});

test('enforces unique name and unique slug constraints', function () {
    Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak',
    ]);

    expect(fn () => Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak-2',
    ]))->toThrow(QueryException::class);

    expect(fn () => Category::factory()->create([
        'name' => 'Alat Memasak',
        'slug' => 'memasak',
    ]))->toThrow(QueryException::class);
});

test('category seeder is idempotent and seeds initial camping categories', function () {
    $this->seed(CategorySeeder::class);
    $this->seed(CategorySeeder::class);

    expect(Category::count())->toBe(6);

    $this->assertDatabaseHas('categories', [
        'name' => 'Tenda',
        'slug' => 'tenda',
        'icon' => 'tent',
    ]);
});
