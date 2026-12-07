<?php

use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when visiting staff management', function () {
    $this->get(route('staff.index'))
        ->assertRedirect(route('login'));
});

test('non-manager roles are forbidden from accessing staff management', function (UserRole $role) {
    $user = User::factory()->create(['role' => $role]);
    $target = User::factory()->cashier()->create();

    $this->actingAs($user)
        ->get(route('staff.index'))
        ->assertForbidden();

    $this->actingAs($user)
        ->post(route('staff.store'), [
            'name' => 'Kasir Baru',
            'email' => 'kasir-baru@example.test',
            'role' => UserRole::Cashier->value,
            'password' => 'password123',
            'password_confirmation' => 'password123',
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->put(route('staff.update', $target), [
            'name' => 'Diubah',
            'email' => $target->email,
            'role' => UserRole::Cashier->value,
        ])
        ->assertForbidden();

    $this->actingAs($user)
        ->patch(route('staff.toggle-status', $target))
        ->assertForbidden();
})->with([
    'cashier' => [UserRole::Cashier],
    'warehouse staff' => [UserRole::WarehouseStaff],
    'customer' => [UserRole::Customer],
]);

test('admin sees all staff roles and never sees customers in staff management', function () {
    $admin = User::factory()->admin()->create();
    User::factory()->ownerManager()->create();
    User::factory()->cashier()->create();
    User::factory()->warehouseStaff()->create();
    User::factory()->create(); // customer

    $this->actingAs($admin)
        ->get(route('staff.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 4)
            ->has('roleOptions', 4)
            ->where('staff.total', 4)
        );
});

test('owner manager only sees and can assign cashier and warehouse staff roles', function () {
    $owner = User::factory()->ownerManager()->create();
    User::factory()->admin()->create();
    User::factory()->ownerManager()->create();
    $cashier = User::factory()->cashier()->create();
    $warehouse = User::factory()->warehouseStaff()->create();
    User::factory()->create(); // customer

    $this->actingAs($owner)
        ->get(route('staff.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 2)
            ->where('staff.data.0.id', $warehouse->id)
            ->where('staff.data.1.id', $cashier->id)
            ->has('roleOptions', 2)
            ->where('roleOptions.0.value', UserRole::Cashier->value)
            ->where('roleOptions.1.value', UserRole::WarehouseStaff->value)
        );
});

test('staff list supports searching and filtering by role and status', function () {
    $admin = User::factory()->admin()->create(['name' => 'Super Admin']);
    $matching = User::factory()->cashier()->inactive()->create([
        'name' => 'Siti Rahmawati',
        'email' => 'siti@example.test',
        'phone_number' => '081111222333',
    ]);
    User::factory()->cashier()->create([
        'name' => 'Siti Aktif',
        'email' => 'siti-aktif@example.test',
    ]);
    User::factory()->warehouseStaff()->inactive()->create([
        'name' => 'Siti Gudang',
        'email' => 'siti-gudang@example.test',
    ]);

    $this->actingAs($admin)
        ->get(route('staff.index', [
            'search' => 'Siti',
            'role' => UserRole::Cashier->value,
            'status' => 'inactive',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 1)
            ->where('staff.data.0.id', $matching->id)
            ->where('filters.search', 'Siti')
            ->where('filters.role', UserRole::Cashier->value)
            ->where('filters.status', 'inactive')
        );
});

test('staff list supports whitelisted per_page values and falls back to 10 for invalid values', function () {
    $admin = User::factory()->admin()->create();
    User::factory()->count(15)->cashier()->create();

    $this->actingAs($admin)
        ->get(route('staff.index', ['per_page' => 20]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.per_page', 20)
            ->has('staff.data', 16)
        );

    $this->actingAs($admin)
        ->get(route('staff.index', ['per_page' => 999]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->where('staff.per_page', 10)
            ->has('staff.data', 10)
        );
});

test('admin can create a new verified active staff account for any staff role', function (UserRole $role) {
    $admin = User::factory()->admin()->create();

    $response = $this->actingAs($admin)->post(route('staff.store'), [
        'name' => 'Staf Baru',
        'email' => 'staf-baru@example.test',
        'phone_number' => '081234567890',
        'role' => $role->value,
        'password' => 'secret-pass-123',
        'password_confirmation' => 'secret-pass-123',
    ]);

    $response->assertRedirect(route('staff.index'));

    $created = User::where('email', 'staf-baru@example.test')->first();

    expect($created)->not->toBeNull()
        ->and($created->name)->toBe('Staf Baru')
        ->and($created->phone_number)->toBe('081234567890')
        ->and($created->role)->toBe($role)
        ->and($created->is_active)->toBeTrue()
        ->and($created->email_verified_at)->not->toBeNull()
        ->and(Hash::check('secret-pass-123', $created->password))->toBeTrue();
})->with([
    'admin' => [UserRole::Admin],
    'owner manager' => [UserRole::OwnerManager],
    'cashier' => [UserRole::Cashier],
    'warehouse staff' => [UserRole::WarehouseStaff],
]);

test('owner manager can create cashier and warehouse staff but not admin or owner manager', function () {
    $owner = User::factory()->ownerManager()->create();

    $this->actingAs($owner)
        ->post(route('staff.store'), [
            'name' => 'Kasir Baru',
            'email' => 'kasir-baru@example.test',
            'role' => UserRole::Cashier->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertRedirect(route('staff.index'));

    $this->assertDatabaseHas('users', [
        'email' => 'kasir-baru@example.test',
        'role' => UserRole::Cashier->value,
    ]);

    $this->actingAs($owner)
        ->post(route('staff.store'), [
            'name' => 'Admin Ilegal',
            'email' => 'admin-ilegal@example.test',
            'role' => UserRole::Admin->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($owner)
        ->post(route('staff.store'), [
            'name' => 'Owner Ilegal',
            'email' => 'owner-ilegal@example.test',
            'role' => UserRole::OwnerManager->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertSessionHasErrors('role');
});

test('staff creation rejects customer role and duplicate email', function () {
    $admin = User::factory()->admin()->create();
    $existing = User::factory()->cashier()->create();

    $this->actingAs($admin)
        ->post(route('staff.store'), [
            'name' => 'Customer Ilegal',
            'email' => 'customer-baru@example.test',
            'role' => UserRole::Customer->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($admin)
        ->post(route('staff.store'), [
            'name' => 'Duplikat',
            'email' => $existing->email,
            'role' => UserRole::Cashier->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertSessionHasErrors('email');
});

test('admin can update staff details without changing password and optionally change password', function () {
    $admin = User::factory()->admin()->create();
    $staff = User::factory()->cashier()->create([
        'name' => 'Kasir Lama',
        'password' => 'old-password-123',
    ]);
    $originalHash = $staff->password;

    $this->actingAs($admin)
        ->put(route('staff.update', $staff), [
            'name' => 'Kasir Diperbarui',
            'email' => 'kasir-baru@example.test',
            'phone_number' => '081999888777',
            'role' => UserRole::WarehouseStaff->value,
            'password' => '',
            'password_confirmation' => '',
        ])
        ->assertRedirect();

    $staff->refresh();

    expect($staff->name)->toBe('Kasir Diperbarui')
        ->and($staff->email)->toBe('kasir-baru@example.test')
        ->and($staff->phone_number)->toBe('081999888777')
        ->and($staff->role)->toBe(UserRole::WarehouseStaff)
        ->and($staff->password)->toBe($originalHash);

    $this->actingAs($admin)
        ->put(route('staff.update', $staff), [
            'name' => $staff->name,
            'email' => $staff->email,
            'phone_number' => $staff->phone_number,
            'role' => $staff->role->value,
            'password' => 'new-password-456',
            'password_confirmation' => 'new-password-456',
        ])
        ->assertRedirect();

    expect(Hash::check('new-password-456', $staff->fresh()->password))->toBeTrue();
});

test('owner manager can not update admin or escalate staff role to admin', function () {
    $owner = User::factory()->ownerManager()->create();
    $admin = User::factory()->admin()->create();
    $cashier = User::factory()->cashier()->create();

    $this->actingAs($owner)
        ->put(route('staff.update', $admin), [
            'name' => 'Hacked Admin',
            'email' => $admin->email,
            'role' => UserRole::Cashier->value,
        ])
        ->assertForbidden();

    $this->actingAs($owner)
        ->put(route('staff.update', $cashier), [
            'name' => $cashier->name,
            'email' => $cashier->email,
            'role' => UserRole::Admin->value,
        ])
        ->assertSessionHasErrors('role');
});

test('admin can not change their own role or update customer through staff endpoints', function () {
    $admin = User::factory()->admin()->create();
    $customer = User::factory()->create();

    $this->actingAs($admin)
        ->put(route('staff.update', $admin), [
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => UserRole::Cashier->value,
        ])
        ->assertSessionHasErrors('role');

    $this->actingAs($admin)
        ->put(route('staff.update', $customer), [
            'name' => 'Customer Diubah',
            'email' => $customer->email,
            'role' => UserRole::Cashier->value,
        ])
        ->assertForbidden();
});

test('admin and owner manager can toggle status within their scope and cannot deactivate themselves', function () {
    $admin = User::factory()->admin()->create();
    $owner = User::factory()->ownerManager()->create();
    $cashier = User::factory()->cashier()->create();
    $customer = User::factory()->create();

    // Owner can deactivate & reactivate cashier
    $this->actingAs($owner)
        ->patch(route('staff.toggle-status', $cashier))
        ->assertRedirect();

    expect($cashier->fresh()->is_active)->toBeFalse();

    $this->actingAs($owner)
        ->patch(route('staff.toggle-status', $cashier))
        ->assertRedirect();

    expect($cashier->fresh()->is_active)->toBeTrue();

    // Owner cannot toggle admin status
    $this->actingAs($owner)
        ->patch(route('staff.toggle-status', $admin))
        ->assertForbidden();

    // Admin can deactivate owner
    $this->actingAs($admin)
        ->patch(route('staff.toggle-status', $owner))
        ->assertRedirect();

    expect($owner->fresh()->is_active)->toBeFalse();

    // Admin cannot deactivate themselves
    $this->actingAs($admin)
        ->patch(route('staff.toggle-status', $admin))
        ->assertForbidden();

    expect($admin->fresh()->is_active)->toBeTrue();

    // Admin cannot toggle customer via staff endpoint
    $this->actingAs($admin)
        ->patch(route('staff.toggle-status', $customer))
        ->assertNotFound();
});

test('staff creation and update normalize email to lowercase and blank phone number to null', function () {
    $admin = User::factory()->admin()->create();

    $this->actingAs($admin)
        ->post(route('staff.store'), [
            'name' => 'Budi Santoso',
            'email' => '  Budi.Santoso@Example.TEST  ',
            'phone_number' => '   ',
            'role' => UserRole::Cashier->value,
            'password' => 'secret-pass-123',
            'password_confirmation' => 'secret-pass-123',
        ])
        ->assertRedirect(route('staff.index'));

    $staff = User::where('email', 'budi.santoso@example.test')->first();

    expect($staff)->not->toBeNull()
        ->and($staff->phone_number)->toBeNull();

    $this->actingAs($admin)
        ->put(route('staff.update', $staff), [
            'name' => 'Budi Diperbarui',
            'email' => '  BUDI.BARU@Example.TEST ',
            'phone_number' => '   ',
            'role' => UserRole::WarehouseStaff->value,
        ])
        ->assertRedirect();

    $staff->refresh();

    expect($staff->email)->toBe('budi.baru@example.test')
        ->and($staff->phone_number)->toBeNull();
});

test('staff index omits unused created_at field and supports inertia partial reloads', function () {
    $admin = User::factory()->admin()->create();
    $cashier = User::factory()->cashier()->create();

    $this->actingAs($admin)
        ->get(route('staff.index', ['role' => UserRole::Cashier->value]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/index')
            ->has('staff.data', 1)
            ->where('staff.data.0.id', $cashier->id)
            ->missing('staff.data.0.created_at')
            ->reloadOnly(['staff', 'filters'], fn (Assert $reload) => $reload
                ->has('staff.data', 1)
                ->has('filters')
                ->missing('roleOptions')
            )
        );
});

test('deactivating a staff account revokes their remember token and database sessions', function () {
    config()->set('session.driver', 'database');

    $admin = User::factory()->admin()->create(['remember_token' => 'admin-remember-token']);
    $cashier = User::factory()->cashier()->create(['remember_token' => 'cashier-remember-token']);

    DB::table('sessions')->insert([
        [
            'id' => 'admin-session-1',
            'user_id' => $admin->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Pest',
            'payload' => 'payload',
            'last_activity' => now()->timestamp,
        ],
        [
            'id' => 'cashier-session-1',
            'user_id' => $cashier->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Pest',
            'payload' => 'payload',
            'last_activity' => now()->timestamp,
        ],
    ]);

    $this->actingAs($admin)
        ->patch(route('staff.toggle-status', $cashier))
        ->assertRedirect();

    expect($cashier->fresh()->is_active)->toBeFalse()
        ->and($cashier->fresh()->remember_token)->toBeNull()
        ->and($admin->fresh()->remember_token)->toBe('admin-remember-token');

    $this->assertDatabaseMissing('sessions', ['id' => 'cashier-session-1']);
    $this->assertDatabaseHas('sessions', ['id' => 'admin-session-1']);
});

test('resetting another staff password revokes their sessions and remember token without affecting self password updates', function () {
    config()->set('session.driver', 'database');

    $admin = User::factory()->admin()->create(['remember_token' => 'admin-remember-token']);
    $cashier = User::factory()->cashier()->create(['remember_token' => 'cashier-remember-token']);

    DB::table('sessions')->insert([
        [
            'id' => 'admin-session-2',
            'user_id' => $admin->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Pest',
            'payload' => 'payload',
            'last_activity' => now()->timestamp,
        ],
        [
            'id' => 'cashier-session-2',
            'user_id' => $cashier->id,
            'ip_address' => '127.0.0.1',
            'user_agent' => 'Pest',
            'payload' => 'payload',
            'last_activity' => now()->timestamp,
        ],
    ]);

    // Updating another staff's password revokes their sessions & remember_token
    $this->actingAs($admin)
        ->put(route('staff.update', $cashier), [
            'name' => $cashier->name,
            'email' => $cashier->email,
            'role' => $cashier->role->value,
            'password' => 'reset-secret-123',
            'password_confirmation' => 'reset-secret-123',
        ])
        ->assertRedirect();

    expect($cashier->fresh()->remember_token)->toBeNull();
    $this->assertDatabaseMissing('sessions', ['id' => 'cashier-session-2']);
    $this->assertDatabaseHas('sessions', ['id' => 'admin-session-2']);

    // Updating own password preserves own session & remember_token
    $this->actingAs($admin)
        ->put(route('staff.update', $admin), [
            'name' => $admin->name,
            'email' => $admin->email,
            'role' => $admin->role->value,
            'password' => 'admin-new-secret-123',
            'password_confirmation' => 'admin-new-secret-123',
        ])
        ->assertRedirect();

    expect($admin->fresh()->remember_token)->toBe('admin-remember-token');
    $this->assertDatabaseHas('sessions', ['id' => 'admin-session-2']);
});
