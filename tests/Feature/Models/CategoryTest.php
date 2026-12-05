<?php

use App\Models\Category;
use Database\Seeders\CategorySeeder;
use Illuminate\Database\QueryException;

test('enforces unique name and unique slug constraints', function () {
    Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak',
    ]);

    expect(fn () => Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak-2',
    ]))->toThrow(QueryException::class)
        ->and(fn () => Category::factory()->create([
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
