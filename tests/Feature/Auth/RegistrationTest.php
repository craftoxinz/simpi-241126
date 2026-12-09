<?php

use App\Enums\UserRole;
use App\Models\User;
use Laravel\Fortify\Features;

beforeEach(function () {
    $this->skipUnlessFortifyHas(Features::registration());
});

test('registration screen can be rendered', function () {
    $response = $this->get(route('register'));

    $response->assertOk();
});

test('new users can register with a whatsapp number', function () {
    $response = $this->post(route('register.store'), [
        'name' => 'Test User',
        'email' => 'test@example.com',
        'phone_number' => '0812-3456-7890',
        'password' => 'password',
        'password_confirmation' => 'password',
    ]);

    $this->assertAuthenticated();
    $response->assertRedirect(route('customer.dashboard', absolute: false));

    $user = User::query()->where('email', 'test@example.com')->first();

    expect($user)->not->toBeNull()
        ->and($user->phone_number)->toBe('0812-3456-7890')
        ->and($user->role)->toBe(UserRole::Customer);
});

test('registration requires a valid whatsapp number', function () {
    $this->from(route('register'))
        ->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'test@example.com',
            'phone_number' => '',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])
        ->assertSessionHasErrors('phone_number')
        ->assertRedirect(route('register'));

    $this->from(route('register'))
        ->post(route('register.store'), [
            'name' => 'Test User',
            'email' => 'test2@example.com',
            'phone_number' => 'not-a-phone',
            'password' => 'password',
            'password_confirmation' => 'password',
        ])
        ->assertSessionHasErrors('phone_number')
        ->assertRedirect(route('register'));

    $this->assertGuest();
});
