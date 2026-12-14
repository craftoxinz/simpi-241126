<?php

use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\Review;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('catalog, equipment detail, and landing page compute ratings and display only visible reviews (BR-16)', function () {
    $equipment = Equipment::factory()->create([
        'name' => 'Tenda Ultralight 2P',
        'is_active' => true,
    ]);

    $customer1 = User::factory()->create(['name' => 'Andi']);
    $customer2 = User::factory()->create(['name' => 'Budi']);
    $customer3 = User::factory()->create(['name' => 'Citra']);

    $booking1 = Booking::factory()->for($customer1)->returned()->create();
    $item1 = BookingItem::factory()->for($booking1)->for($equipment)->create();
    Review::factory()->for($item1)->for($equipment)->for($customer1)->create([
        'rating' => 5,
        'comment' => 'Sangat ringan dan tahan hujan.',
        'is_hidden' => false,
    ]);

    $booking2 = Booking::factory()->for($customer2)->returned()->create();
    $item2 = BookingItem::factory()->for($booking2)->for($equipment)->create();
    Review::factory()->for($item2)->for($equipment)->for($customer2)->create([
        'rating' => 4,
        'comment' => 'Cukup nyaman untuk dua orang.',
        'is_hidden' => false,
    ]);

    // Hidden review must be excluded from average rating and public lists
    $booking3 = Booking::factory()->for($customer3)->returned()->create();
    $item3 = BookingItem::factory()->for($booking3)->for($equipment)->create();
    Review::factory()->for($item3)->for($equipment)->for($customer3)->hidden()->create([
        'rating' => 1,
        'comment' => 'Ulasan tidak pantas yang disembunyikan.',
    ]);

    // Catalog index card shows average 4.5 and count 2
    $this->get(route('catalog.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/index')
            ->where('equipment.data.0.reviews_count', 2)
            ->where('equipment.data.0.average_rating', 4.5));

    // Equipment detail shows summary, distribution, and only 2 visible reviews
    $this->get(route('catalog.show', $equipment))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('catalog/show')
            ->where('reviewSummary.average_rating', 4.5)
            ->where('reviewSummary.total_reviews', 2)
            ->has('reviews', 2));

    // Landing page shows only visible reviews
    $this->get(route('home'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('landing')
            ->has('featuredReviews', 2)
            ->where('featuredReviews.0.customer_name', 'Andi'));
});
