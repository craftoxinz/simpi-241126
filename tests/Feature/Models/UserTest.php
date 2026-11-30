<?php

use App\Enums\UserRole;
use App\Models\User;

test('defaults to an active customer with nullable phone number when created without those attributes', function () {
    $user = User::create([
        'name' => 'Budi Santoso',
        'email' => 'budi@example.com',
        'password' => 'password',
    ]);

    expect($user->role)->toBe(UserRole::Customer)
        ->and($user->is_active)->toBeTrue()
        ->and($user->phone_number)->toBeNull();

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'phone_number' => null,
        'role' => 'customer',
        'is_active' => true,
    ]);
});

test('stores and casts each user role and phone number', function (UserRole $role, string $expectedDatabaseValue) {
    $user = User::factory()->create([
        'phone_number' => '081234567890',
        'role' => $role,
        'is_active' => false,
    ]);

    $freshUser = $user->fresh();

    expect($freshUser->role)->toBe($role)
        ->and($freshUser->is_active)->toBeFalse()
        ->and($freshUser->phone_number)->toBe('081234567890');

    $this->assertDatabaseHas('users', [
        'id' => $user->id,
        'phone_number' => '081234567890',
        'role' => $expectedDatabaseValue,
        'is_active' => false,
    ]);
})->with([
    'admin' => [UserRole::Admin, 'admin'],
    'cashier' => [UserRole::Cashier, 'cashier'],
    'warehouse staff' => [UserRole::WarehouseStaff, 'warehouse_staff'],
    'owner manager' => [UserRole::OwnerManager, 'owner_manager'],
    'customer' => [UserRole::Customer, 'customer'],
]);

test('factory states assign staff roles and inactive status', function () {
    $admin = User::factory()->admin()->create();
    $cashier = User::factory()->cashier()->create();
    $warehouseStaff = User::factory()->warehouseStaff()->create();
    $ownerManager = User::factory()->ownerManager()->inactive()->create();

    expect($admin->role)->toBe(UserRole::Admin)
        ->and($cashier->role)->toBe(UserRole::Cashier)
        ->and($warehouseStaff->role)->toBe(UserRole::WarehouseStaff)
        ->and($ownerManager->role)->toBe(UserRole::OwnerManager)
        ->and($ownerManager->is_active)->toBeFalse();
});
