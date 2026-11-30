<?php

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when accessing category management', function () {
    $category = Category::factory()->create();

    $this->get(route('categories.index'))
        ->assertRedirect(route('login'));

    $this->post(route('categories.store'), [
        'name' => 'Tenda',
        'slug' => 'tenda',
    ])->assertRedirect(route('login'));

    $this->put(route('categories.update', $category), [
        'name' => 'Tenda Baru',
        'slug' => 'tenda-baru',
    ])->assertRedirect(route('login'));

    $this->delete(route('categories.destroy', $category))
        ->assertRedirect(route('login'));
});

test('non-inventory roles are forbidden from managing categories', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $category = Category::factory()->create();

    $this->actingAs($user)
        ->get(route('categories.index'))
        ->assertForbidden();

    $this->actingAs($user)
        ->post(route('categories.store'), [
            'name' => 'Tenda',
            'slug' => 'tenda',
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->put(route('categories.update', $category), [
            'name' => 'Tenda Baru',
            'slug' => 'tenda-baru',
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->delete(route('categories.destroy', $category))
        ->assertForbidden();
})->with([
    'cashier' => [UserRole::Cashier],
    'customer' => [UserRole::Customer],
]);

test('authorized roles can view categories ordered alphabetically', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $tenda = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);
    $carrier = Category::factory()->create(['name' => 'Carrier & Tas', 'slug' => 'carrier-dan-tas']);

    $this->actingAs($user)
        ->get(route('categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->has('categories.data', 2)
            ->where('categories.data.0.id', $carrier->id)
            ->where('categories.data.1.id', $tenda->id)
            ->where('categories.total', 2)
            ->where('filters.search', '')
        );
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('categories list supports searching across name, slug, and description', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $matchingByName = Category::factory()->create([
        'name' => 'Tenda Dome',
        'slug' => 'tenda-dome',
        'description' => 'Kapasitas 4 orang.',
    ]);
    $matchingByDescription = Category::factory()->create([
        'name' => 'Penerangan',
        'slug' => 'penerangan',
        'description' => 'Lampu gantung untuk tenda camping.',
    ]);
    Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak',
        'description' => 'Kompor dan nesting.',
    ]);

    $this->actingAs($warehouse)
        ->get(route('categories.index', ['search' => 'tenda']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->has('categories.data', 2)
            ->where('categories.data.0.id', $matchingByDescription->id)
            ->where('categories.data.1.id', $matchingByName->id)
            ->where('filters.search', 'tenda')
        );
});

test('categories list supports whitelisted per_page values and falls back to 10 for invalid values', function () {
    $owner = User::factory()->ownerManager()->create();
    Category::factory()->count(15)->create();

    $this->actingAs($owner)
        ->get(route('categories.index', ['per_page' => 20]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->where('categories.per_page', 20)
            ->has('categories.data', 15)
        );

    $this->actingAs($owner)
        ->get(route('categories.index', ['per_page' => 999]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->where('categories.per_page', 10)
            ->has('categories.data', 10)
        );
});

test('authorized roles can create a category with auto-generated slug and optional fields', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);

    $this->actingAs($user)
        ->post(route('categories.store'), [
            'name' => '  Alat Tidur  ',
            'slug' => '',
            'description' => '  Sleeping bag dan matras.  ',
            'icon' => '  BED  ',
        ])
        ->assertRedirect(route('categories.index'));

    $this->assertDatabaseHas('categories', [
        'name' => 'Alat Tidur',
        'slug' => 'alat-tidur',
        'description' => 'Sleeping bag dan matras.',
        'icon' => 'bed',
    ]);
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('creating a category validates required fields, max lengths, uniqueness, and icon format', function () {
    $admin = User::factory()->admin()->create();
    Category::factory()->create([
        'name' => 'Tenda',
        'slug' => 'tenda',
    ]);

    $this->actingAs($admin)
        ->post(route('categories.store'), [
            'name' => '',
            'slug' => '',
        ])
        ->assertSessionHasErrors(['name', 'slug']);

    $this->actingAs($admin)
        ->post(route('categories.store'), [
            'name' => 'Tenda',
            'slug' => 'tenda',
        ])
        ->assertSessionHasErrors(['name', 'slug']);

    $this->actingAs($admin)
        ->post(route('categories.store'), [
            'name' => str_repeat('a', 101),
            'slug' => str_repeat('b', 121),
            'description' => str_repeat('c', 501),
            'icon' => 'invalid icon!',
        ])
        ->assertSessionHasErrors(['name', 'slug', 'description', 'icon']);
});

test('authorized user can update a category while preserving its own unique name and slug', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $category = Category::factory()->withIcon('tent')->create([
        'name' => 'Tenda',
        'slug' => 'tenda',
        'description' => 'Deskripsi lama',
    ]);
    $other = Category::factory()->create([
        'name' => 'Memasak',
        'slug' => 'memasak',
    ]);

    $this->actingAs($warehouse)
        ->from(route('categories.index'))
        ->put(route('categories.update', $category), [
            'name' => 'Tenda',
            'slug' => 'tenda',
            'description' => '',
            'icon' => '',
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasNoErrors();

    $category->refresh();

    expect($category->description)->toBeNull()
        ->and($category->icon)->toBeNull();

    $this->actingAs($warehouse)
        ->put(route('categories.update', $category), [
            'name' => $other->name,
            'slug' => $other->slug,
        ])
        ->assertSessionHasErrors(['name', 'slug']);
});

test('authorized roles can delete a category', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $category = Category::factory()->create();

    $this->actingAs($user)
        ->from(route('categories.index'))
        ->delete(route('categories.destroy', $category))
        ->assertRedirect(route('categories.index'));

    $this->assertDatabaseMissing('categories', [
        'id' => $category->id,
    ]);
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('categories index returns accurate summary stats unaffected by search filter', function () {
    $owner = User::factory()->ownerManager()->create();

    Category::factory()->create([
        'name' => 'Tenda',
        'slug' => 'tenda',
        'description' => 'Tenda dome dan flysheet.',
        'icon' => 'tent',
        'created_at' => now(),
    ]);

    Category::factory()->create([
        'name' => 'Carrier',
        'slug' => 'carrier',
        'description' => 'Tas gunung berbagai kapasitas.',
        'icon' => null,
        'created_at' => now()->subMonthNoOverflow(),
    ]);

    Category::factory()->create([
        'name' => 'Penerangan',
        'slug' => 'penerangan',
        'description' => null,
        'icon' => 'flashlight',
        'created_at' => now()->subMonthsNoOverflow(2),
    ]);

    Category::factory()->create([
        'name' => 'Aksesoris',
        'slug' => 'aksesoris',
        'description' => null,
        'icon' => null,
        'created_at' => now(),
    ]);

    $this->actingAs($owner)
        ->get(route('categories.index', ['search' => 'tenda']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->has('categories.data', 1)
            ->where('stats.total', 4)
            ->where('stats.with_description', 2)
            ->where('stats.with_icon', 2)
            ->where('stats.complete', 1)
            ->where('stats.added_this_month', 2)
        );
});

test('categories index returns zeroed summary stats when no categories exist', function () {
    $owner = User::factory()->ownerManager()->create();

    $this->actingAs($owner)
        ->get(route('categories.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->where('stats.total', 0)
            ->where('stats.with_description', 0)
            ->where('stats.with_icon', 0)
            ->where('stats.complete', 0)
            ->where('stats.added_this_month', 0)
        );
});
