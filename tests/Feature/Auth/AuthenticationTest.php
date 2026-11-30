<?php

use App\Enums\UserRole;
use App\Models\User;
use Database\Seeders\UserSeeder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\RateLimiter;
use Laravel\Fortify\Features;
use Laravel\Passkeys\Passkey;
use Laravel\Passkeys\Passkeys;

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

test('inactive users can not authenticate with password', function (UserRole $role) {
    $user = User::factory()->inactive()->create([
        'role' => $role,
    ]);

    $response = $this->from(route('login'))->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertGuest();
    $response->assertRedirect(route('login'));
    $response->assertSessionHasErrors([
        'email' => 'Akun Anda telah dinonaktifkan. Silakan hubungi administrator.',
    ]);
})->with([
    'cashier' => [UserRole::Cashier],
    'warehouse staff' => [UserRole::WarehouseStaff],
    'owner manager' => [UserRole::OwnerManager],
    'customer' => [UserRole::Customer],
]);

test('inactive users with two factor enabled are blocked before two factor challenge', function () {
    $this->skipUnlessFortifyHas(Features::twoFactorAuthentication());

    Features::twoFactorAuthentication([
        'confirm' => true,
        'confirmPassword' => true,
    ]);

    $user = User::factory()->withTwoFactor()->inactive()->cashier()->create();

    $response = $this->from(route('login'))->post(route('login.store'), [
        'email' => $user->email,
        'password' => 'password',
    ]);

    $this->assertGuest();
    $response->assertRedirect(route('login'));
    $response->assertSessionMissing('login.id');
    $response->assertSessionHasErrors('email');
});

test('passkey login authorization blocks inactive users and allows active users', function () {
    $activeUser = User::factory()->cashier()->create();
    $inactiveUser = User::factory()->cashier()->inactive()->create();

    $activePasskey = new Passkey;
    $activePasskey->setRelation('user', $activeUser);

    $inactivePasskey = new Passkey;
    $inactivePasskey->setRelation('user', $inactiveUser);

    $request = Request::create('/passkeys/login', 'POST');

    expect(Passkeys::allowsLogin($request, $activePasskey))->toBeTrue()
        ->and(Passkeys::allowsLogin($request, $inactivePasskey))->toBeFalse();
});

test('authenticated users whose account is deactivated are logged out on next request', function () {
    $user = User::factory()->cashier()->create();

    $this->actingAs($user)
        ->get(route('staff.cashier.dashboard'))
        ->assertOk();

    $user->update(['is_active' => false]);

    $response = $this->actingAs($user->fresh())
        ->get(route('staff.cashier.dashboard'));

    $this->assertGuest();
    $response->assertRedirect(route('login'));
    $response->assertSessionHasErrors([
        'email' => 'Akun Anda telah dinonaktifkan. Silakan hubungi administrator.',
    ]);
});
