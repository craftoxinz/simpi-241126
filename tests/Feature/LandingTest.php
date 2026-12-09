<?php

use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('guests can visit the landing page', function () {
    $response = $this->get(route('home'));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('landing')
            ->where('auth.user', null)
            ->has('featuredEquipment'),
        );
});

test('authenticated users can visit the landing page', function () {
    $user = User::factory()->create();

    $response = $this->actingAs($user)->get(route('home'));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('landing')
            ->where('auth.user.id', $user->id),
        );
});

test('landing page displays up to 3 active equipment items and excludes inactive or deleted items', function () {
    $activeItems = Equipment::factory()->count(4)->create(['is_active' => true]);

    foreach ($activeItems as $equipment) {
        EquipmentUnit::factory()->for($equipment)->create();
    }

    $inactive = Equipment::factory()->create(['is_active' => false]);
    $deleted = Equipment::factory()->create(['is_active' => true]);
    $deleted->delete();

    $response = $this->get(route('home'));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('landing')
            ->has('featuredEquipment', 3)
            ->where('featuredEquipment', function ($items) use ($inactive, $deleted): bool {
                $ids = collect($items)->pluck('id')->all();

                return ! in_array($inactive->id, $ids, true)
                    && ! in_array($deleted->id, $ids, true);
            }),
        );
});

test('landing page prioritizes best-selling equipment from returned bookings only', function () {
    $customer = User::factory()->create();

    $popular = Equipment::factory()->create(['name' => 'Z-Popular Tent', 'is_active' => true]);
    $runnerUp = Equipment::factory()->create(['name' => 'Y-RunnerUp Carrier', 'is_active' => true]);
    $cancelledOnly = Equipment::factory()->create(['name' => 'A-Cancelled Stove', 'is_active' => true]);
    $unrented = Equipment::factory()->create(['name' => 'B-Unrented Mat', 'is_active' => true]);

    foreach ([$popular, $runnerUp, $cancelledOnly, $unrented] as $item) {
        EquipmentUnit::factory()->for($item)->create();
    }

    $returnedBooking = Booking::factory()->for($customer)->returned()->create();
    BookingItem::factory()->for($returnedBooking)->for($popular)->create(['quantity' => 5]);
    BookingItem::factory()->for($returnedBooking)->for($runnerUp)->create(['quantity' => 2]);

    $cancelledBooking = Booking::factory()->for($customer)->cancelled()->create();
    BookingItem::factory()->for($cancelledBooking)->for($cancelledOnly)->create(['quantity' => 10]);

    $response = $this->get(route('home'));

    $response
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('landing')
            ->has('featuredEquipment', 3)
            ->where('featuredEquipment.0.id', $popular->id)
            ->where('featuredEquipment.1.id', $runnerUp->id),
        );
});
