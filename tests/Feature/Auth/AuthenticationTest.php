<?php

use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\UserSeeder;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;

test('login screen can be rendered', function () {
    $response = $this->get(route('login'));

    $response->assertOk();
});

test('users are redirected to their role destination after authenticating', function (UserRole $role, string $expectedRoute) {
    $user = User::factory()->create(['role' => $role]);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertAuthenticatedAs($user);
    $response->assertRedirect(route($expectedRoute, absolute: false));
})->with([
    'admin' => [UserRole::Admin, 'admin.dashboard'],
    'warehouse staff' => [UserRole::WarehouseStaff, 'staff.warehouse.dashboard'],
    'cashier' => [UserRole::Cashier, 'staff.cashier.dashboard'],
    'owner manager' => [UserRole::OwnerManager, 'staff.owner.dashboard'],
    'customer' => [UserRole::Customer, 'customer.dashboard'],
]);

test('authenticated users visiting login are redirected to their role destination', function (UserRole $role, string $expectedRoute) {
    $user = User::factory()->create(['role' => $role]);

    $response = $this->actingAs($user)->get(route('login'));

    $response->assertRedirect(route($expectedRoute, absolute: false));
})->with([
    'admin' => [UserRole::Admin, 'admin.dashboard'],
    'warehouse staff' => [UserRole::WarehouseStaff, 'staff.warehouse.dashboard'],
    'cashier' => [UserRole::Cashier, 'staff.cashier.dashboard'],
    'owner manager' => [UserRole::OwnerManager, 'staff.owner.dashboard'],
    'customer' => [UserRole::Customer, 'customer.dashboard'],
]);

test('seeded accounts can authenticate and land on their respective dashboards', function (string $email, string $expectedRoute) {
    $this->seed(UserSeeder::class);
    $this->seed(UserSeeder::class);

    $response = $this->post(route('login.store'), [
        'email' => $email,
        'password' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route($expectedRoute, absolute: false));
    $this->get($response->headers->get('Location'))->assertOk();
})->with([
    'admin' => ['admin@example.test', 'admin.dashboard'],
    'warehouse staff' => ['gudang@example.test', 'staff.warehouse.dashboard'],
    'cashier' => ['kasir@example.test', 'staff.cashier.dashboard'],
    'owner manager' => ['owner@example.test', 'staff.owner.dashboard'],
    'customer' => ['penyewa@example.test', 'customer.dashboard'],
]);

test('users with two factor enabled are redirected to two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->create();

    $response = $this->post(route('login'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $response->assertRedirect(route('two-factor.login'));
    $response->assertSessionHas('login.id', $user->id);
    $this->assertGuest();
});

test('users can not authenticate with invalid password', function () {
    $user = User::factory()->create();

    $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $this->assertGuest();
});

test('users can logout', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->post(route('logout'));

    $response->assertRedirect(route('home'));

    $this->assertGuest();
});

test('users are rate limited', function () {
    $user = User::factory()->create();

    RateLimiter::increment(md5('login'.implode('|', [$user->email, '127.0.0.1'])), amount: 5);

    $response = $this->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'wrong-password',
    ]);

    $response->assertTooManyRequests();
});
