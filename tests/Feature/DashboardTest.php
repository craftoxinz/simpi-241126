<?php

use App\Enums\UserRole;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to the login page from dashboards', function (string $routeName) {
    $response = $this->get(route($routeName));

    $response->assertRedirect(route('login'));
})->with([
    'admin dashboard' => 'admin.dashboard',
    'warehouse dashboard' => 'staff.warehouse.dashboard',
    'cashier dashboard' => 'staff.cashier.dashboard',
    'owner dashboard' => 'staff.owner.dashboard',
    'customer dashboard' => 'customer.dashboard',
]);

test('unverified users are redirected to verification notice from dashboards', function (UserRole $role, string $routeName) {
    $user = User::factory()->unverified()->create(['role' => $role]);

    $response = $this->actingAs($user)->get(route($routeName));

    $response->assertRedirect(route('verification.notice'));
})->with([
    'admin dashboard' => [UserRole::Admin, 'admin.dashboard'],
    'warehouse dashboard' => [UserRole::WarehouseStaff, 'staff.warehouse.dashboard'],
    'cashier dashboard' => [UserRole::Cashier, 'staff.cashier.dashboard'],
    'owner dashboard' => [UserRole::OwnerManager, 'staff.owner.dashboard'],
    'customer dashboard' => [UserRole::Customer, 'customer.dashboard'],
]);

test('authorized users can visit their respective dashboard with their role shared to Inertia', function (UserRole $role, string $routeName, string $component) {
    $user = User::factory()->create(['role' => $role]);

    $response = $this->actingAs($user)->get(route($routeName));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component($component)
            ->where('auth.user.role', $role->value));
})->with([
    'admin visiting admin dashboard' => [UserRole::Admin, 'admin.dashboard', 'admin/dashboard'],
    'warehouse staff visiting warehouse dashboard' => [UserRole::WarehouseStaff, 'staff.warehouse.dashboard', 'staff/dashboard/warehouse'],
    'cashier visiting cashier dashboard' => [UserRole::Cashier, 'staff.cashier.dashboard', 'staff/dashboard/cashier'],
    'owner manager visiting owner dashboard' => [UserRole::OwnerManager, 'staff.owner.dashboard', 'staff/dashboard/owner'],
    'customer visiting customer dashboard' => [UserRole::Customer, 'customer.dashboard', 'customer/dashboard'],
]);

test('super admin can visit all role dashboards', function (string $routeName, string $component) {
    $admin = User::factory()->admin()->create();

    $response = $this->actingAs($admin)->get(route($routeName));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component($component)
            ->where('auth.user.role', UserRole::Admin->value));
})->with([
    'warehouse dashboard' => ['staff.warehouse.dashboard', 'staff/dashboard/warehouse'],
    'cashier dashboard' => ['staff.cashier.dashboard', 'staff/dashboard/cashier'],
    'owner dashboard' => ['staff.owner.dashboard', 'staff/dashboard/owner'],
    'customer dashboard' => ['customer.dashboard', 'customer/dashboard'],
]);

test('users without the required role receive 403 on dashboards', function (UserRole $role, string $routeName) {
    $user = User::factory()->create(['role' => $role]);

    $response = $this->actingAs($user)->get(route($routeName));

    $response->assertForbidden();
})->with([
    'warehouse staff visiting admin dashboard' => [UserRole::WarehouseStaff, 'admin.dashboard'],
    'cashier visiting admin dashboard' => [UserRole::Cashier, 'admin.dashboard'],
    'owner manager visiting admin dashboard' => [UserRole::OwnerManager, 'admin.dashboard'],
    'customer visiting admin dashboard' => [UserRole::Customer, 'admin.dashboard'],
    'cashier visiting warehouse dashboard' => [UserRole::Cashier, 'staff.warehouse.dashboard'],
    'owner manager visiting warehouse dashboard' => [UserRole::OwnerManager, 'staff.warehouse.dashboard'],
    'customer visiting warehouse dashboard' => [UserRole::Customer, 'staff.warehouse.dashboard'],
    'warehouse staff visiting cashier dashboard' => [UserRole::WarehouseStaff, 'staff.cashier.dashboard'],
    'owner manager visiting cashier dashboard' => [UserRole::OwnerManager, 'staff.cashier.dashboard'],
    'customer visiting cashier dashboard' => [UserRole::Customer, 'staff.cashier.dashboard'],
    'warehouse staff visiting owner dashboard' => [UserRole::WarehouseStaff, 'staff.owner.dashboard'],
    'cashier visiting owner dashboard' => [UserRole::Cashier, 'staff.owner.dashboard'],
    'customer visiting owner dashboard' => [UserRole::Customer, 'staff.owner.dashboard'],
    'warehouse staff visiting customer dashboard' => [UserRole::WarehouseStaff, 'customer.dashboard'],
    'cashier visiting customer dashboard' => [UserRole::Cashier, 'customer.dashboard'],
    'owner manager visiting customer dashboard' => [UserRole::OwnerManager, 'customer.dashboard'],
]);
