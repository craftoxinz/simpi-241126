<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\Review;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('customer can submit one review per equipment item on a returned booking', function () {
    $customer = User::factory()->create();
    $equipment = Equipment::factory()->create(['name' => 'Tenda Dome 4P']);

    $booking = Booking::factory()->for($customer)->returned()->create();
    $item = BookingItem::factory()->for($booking)->for($equipment)->create();

    $this->actingAs($customer)
        ->post(route('customer.bookings.reviews.store', [$booking, $item]), [
            'rating' => 5,
            'comment' => 'Tenda bersih, wangi, dan mudah dipasang.',
        ])
        ->assertRedirect(route('customer.bookings.show', $booking));

    $review = Review::query()->where('booking_item_id', $item->id)->first();

    expect($review)->not->toBeNull()
        ->and($review->equipment_id)->toBe($equipment->id)
        ->and($review->user_id)->toBe($customer->id)
        ->and($review->rating)->toBe(5)
        ->and($review->comment)->toBe('Tenda bersih, wangi, dan mudah dipasang.')
        ->and($review->is_hidden)->toBeFalse();

    // Duplicate review for same booking item is forbidden (BR-15)
    $this->actingAs($customer)
        ->post(route('customer.bookings.reviews.store', [$booking, $item]), [
            'rating' => 4,
            'comment' => 'Mencoba kirim ulasan kedua.',
        ])
        ->assertForbidden();

    // Customer invoice page exposes submitted review and disables can_review
    $this->actingAs($customer)
        ->get(route('customer.bookings.show', $booking))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/bookings/show')
            ->where('booking.items.0.can_review', false)
            ->where('booking.items.0.review.rating', 5)
            ->where('booking.items.0.review.comment', 'Tenda bersih, wangi, dan mudah dipasang.'));
});

test('customer cannot review bookings that are not returned or belong to another customer', function () {
    $owner = User::factory()->create();
    $intruder = User::factory()->create();
    $equipment = Equipment::factory()->create();

    $activeBooking = Booking::factory()->for($owner)->create([
        'status' => BookingStatus::Active,
    ]);
    $activeItem = BookingItem::factory()->for($activeBooking)->for($equipment)->create();

    $returnedBooking = Booking::factory()->for($owner)->returned()->create();
    $returnedItem = BookingItem::factory()->for($returnedBooking)->for($equipment)->create();

    // Active booking cannot be reviewed yet (BR-15)
    $this->actingAs($owner)
        ->post(route('customer.bookings.reviews.store', [$activeBooking, $activeItem]), [
            'rating' => 5,
        ])
        ->assertForbidden();

    // Another customer cannot review owner's returned booking
    $this->actingAs($intruder)
        ->post(route('customer.bookings.reviews.store', [$returnedBooking, $returnedItem]), [
            'rating' => 5,
        ])
        ->assertForbidden();
});

test('review rating must be between 1 and 5', function () {
    $customer = User::factory()->create();
    $booking = Booking::factory()->for($customer)->returned()->create();
    $item = BookingItem::factory()->for($booking)->create();

    $this->actingAs($customer)
        ->post(route('customer.bookings.reviews.store', [$booking, $item]), [
            'rating' => 6,
        ])
        ->assertSessionHasErrors('rating');

    $this->actingAs($customer)
        ->post(route('customer.bookings.reviews.store', [$booking, $item]), [
            'rating' => 0,
        ])
        ->assertSessionHasErrors('rating');
});
