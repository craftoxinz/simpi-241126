<?php

use App\Enums\UserRole;
use App\Http\Controllers\CategoryController;
use App\Http\Requests\Category\DestroyCategoryRequest;
use App\Models\Category;
use App\Models\Equipment;
use App\Models\User;
use Illuminate\Validation\ValidationException;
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

test('authorized user can create a category with auto-generated slug and optional fields', function () {
    $warehouse = User::factory()->warehouseStaff()->create();

    $this->actingAs($warehouse)
        ->post(route('categories.store'), [
            'name' => '  Carrier & Tas  ',
            'slug' => '',
            'description' => '  Tas carrier dan daypack.  ',
            'icon' => '  BACKPACK  ',
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseHas('categories', [
        'name' => 'Carrier & Tas',
        'slug' => 'carrier-dan-tas',
        'description' => 'Tas carrier dan daypack.',
        'icon' => 'backpack',
    ]);
});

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

    $this->post(route('categories.store'), [
        'name' => 'Tenda',
        'slug' => 'tenda',
    ])->assertSessionHasErrors(['name', 'slug']);

    $this->post(route('categories.store'), [
        'name' => str_repeat('a', 101),
        'slug' => str_repeat('b', 121),
        'description' => str_repeat('c', 501),
        'icon' => 'invalid icon!',
    ])->assertSessionHasErrors(['name', 'slug', 'description', 'icon']);
});

test('authorized user can update a category, auto-generate slug, and validate uniqueness', function () {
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

    $this->from(route('categories.index'))
        ->put(route('categories.update', $category), [
            'name' => 'Tidur & Matras',
            'slug' => '',
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasNoErrors();

    expect($category->fresh()->slug)->toBe('tidur-dan-matras');

    $this->put(route('categories.update', $category), [
        'name' => $other->name,
        'slug' => $other->slug,
    ])->assertSessionHasErrors(['name', 'slug']);
});

test('authorized user can delete an unused category', function () {
    $owner = User::factory()->ownerManager()->create();
    $category = Category::factory()->create();

    $this->actingAs($owner)
        ->from(route('categories.index'))
        ->delete(route('categories.destroy', $category))
        ->assertRedirect(route('categories.index'));

    $this->assertDatabaseMissing('categories', [
        'id' => $category->id,
    ]);
});

test('categories index includes equipment counts, omits unused timestamps, and supports partial reloads', function () {
    $owner = User::factory()->ownerManager()->create();

    $tenda = Category::factory()->create([
        'name' => 'Tenda',
        'slug' => 'tenda',
    ]);
    $carrier = Category::factory()->create([
        'name' => 'Carrier',
        'slug' => 'carrier',
    ]);

    Equipment::factory()->for($tenda)->count(2)->create();
    $deletedEquipment = Equipment::factory()->for($tenda)->create();
    $deletedEquipment->delete();

    $this->actingAs($owner)
        ->get(route('categories.index', ['search' => 'tenda']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('categories/index')
            ->has('categories.data', 1)
            ->where('categories.data.0.id', $tenda->id)
            ->where('categories.data.0.equipment_count', 2)
            ->where('categories.data.0.archived_equipment_count', 1)
            ->missing('categories.data.0.created_at')
            ->missing('categories.data.0.updated_at')
            ->missing('categoryOptions')
            ->reloadOnly(['categories', 'filters'], fn (Assert $reload) => $reload
                ->has('categories.data', 1)
                ->where('filters.search', 'tenda')
                ->missing('categoryOptions')
            )
            ->reloadOnly('categoryOptions', fn (Assert $reload) => $reload
                ->missing('categories')
                ->has('categoryOptions', 2)
                ->where('categoryOptions.0.id', $carrier->id)
                ->where('categoryOptions.1.id', $tenda->id)
            )
        );
});

test('deleting a referenced category reassigns active and archived equipment to the replacement category', function () {
    $warehouse = User::factory()->warehouseStaff()->create();

    $source = Category::factory()->create(['name' => 'Tenda Lama', 'slug' => 'tenda-lama']);
    $target = Category::factory()->create(['name' => 'Tenda Baru', 'slug' => 'tenda-baru']);

    $activeEquipment = Equipment::factory()->for($source)->create();
    $archivedEquipment = Equipment::factory()->for($source)->create();
    $archivedEquipment->delete();

    $this->actingAs($warehouse)
        ->from(route('categories.index'))
        ->delete(route('categories.destroy', $source), [
            'replacement_category_id' => $target->id,
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasNoErrors();

    $this->assertDatabaseMissing('categories', ['id' => $source->id]);
    expect($activeEquipment->fresh()->category_id)->toBe($target->id)
        ->and($archivedEquipment->fresh()->category_id)->toBe($target->id)
        ->and($archivedEquipment->fresh()->trashed())->toBeTrue();
});

test('deleting a referenced category validates replacement category presence, difference, and existence', function () {
    $owner = User::factory()->ownerManager()->create();

    $category = Category::factory()->create(['name' => 'Carrier', 'slug' => 'carrier']);
    $archivedEquipment = Equipment::factory()->for($category)->create();
    $archivedEquipment->delete();

    $this->actingAs($owner)
        ->from(route('categories.index'))
        ->delete(route('categories.destroy', $category))
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasErrors(['replacement_category_id']);

    $this->from(route('categories.index'))
        ->delete(route('categories.destroy', $category), [
            'replacement_category_id' => $category->id,
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasErrors(['replacement_category_id']);

    $this->from(route('categories.index'))
        ->delete(route('categories.destroy', $category), [
            'replacement_category_id' => 999999,
        ])
        ->assertRedirect(route('categories.index'))
        ->assertSessionHasErrors(['replacement_category_id']);

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});

test('destroy transaction throws a validation exception when a referenced category lacks a valid replacement', function () {
    $category = Category::factory()->create(['name' => 'Tenda', 'slug' => 'tenda']);
    Equipment::factory()->for($category)->create();

    $missingReplacementRequest = DestroyCategoryRequest::create(
        route('categories.destroy', $category),
        'DELETE',
    );

    expect(fn () => app(CategoryController::class)->destroy($missingReplacementRequest, $category))
        ->toThrow(ValidationException::class, 'Pilih kategori pengganti sebelum menghapus kategori yang masih digunakan.');

    $missingTargetRequest = DestroyCategoryRequest::create(
        route('categories.destroy', $category),
        'DELETE',
        ['replacement_category_id' => 999999],
    );

    expect(fn () => app(CategoryController::class)->destroy($missingTargetRequest, $category))
        ->toThrow(ValidationException::class, 'Kategori pengganti yang dipilih tidak ditemukan.');

    $this->assertDatabaseHas('categories', ['id' => $category->id]);
});
