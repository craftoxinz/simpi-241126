<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\Review;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

function createModerationReview(
    Equipment $equipment,
    int $rating,
    ?string $comment = null,
    bool $isHidden = false,
): Review {
    $customer = User::factory()->create();
    $booking = Booking::factory()->create([
        'user_id' => $customer->id,
        'status' => BookingStatus::Returned,
    ]);

    $item = BookingItem::query()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
        'price_per_day' => $equipment->price_per_day,
        'subtotal' => $equipment->price_per_day,
    ]);

    return Review::factory()->create([
        'booking_item_id' => $item->id,
        'equipment_id' => $equipment->id,
        'user_id' => $customer->id,
        'rating' => $rating,
        'comment' => $comment,
        'is_hidden' => $isHidden,
    ]);
}

test('admin and owner manager can view and filter moderation list', function () {
    $admin = User::factory()->admin()->create();
    $owner = User::factory()->ownerManager()->create();
    $equipment = Equipment::factory()->create(['name' => 'Tenda Ultralight 2P']);

    createModerationReview($equipment, 5, 'Sangat ringan dan tahan hujan', false);
    createModerationReview($equipment, 2, 'Ulasan tidak pantas', true);

    $this->actingAs($admin)
        ->get(route('staff.reviews.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/reviews/index')
            ->where('counts.all', 2)
            ->where('counts.visible', 1)
            ->where('counts.hidden', 1)
            ->has('reviews.data', 2)
        );

    $this->actingAs($owner)
        ->get(route('staff.reviews.index', [
            'visibility' => 'hidden',
            'rating' => '2',
            'search' => 'pantas',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/reviews/index')
            ->has('reviews.data', 1)
            ->where('reviews.data.0.is_hidden', true)
            ->where('reviews.data.0.rating', 2)
        );
});

test('hiding and unhiding a review recalculates public equipment rating', function () {
    $owner = User::factory()->ownerManager()->create();
    $equipment = Equipment::factory()->create();

    createModerationReview($equipment, 5, 'Bagus sekali', false);
    $lowReview = createModerationReview($equipment, 1, 'Spam komentar', false);

    $this->get(route('catalog.show', $equipment->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reviewSummary.total_reviews', 2)
            ->where('reviewSummary.average_rating', 3)
        );

    $this->actingAs($owner)
        ->patch(route('staff.reviews.toggle-visibility', $lowReview))
        ->assertRedirect();

    expect($lowReview->fresh()->is_hidden)->toBeTrue();

    $this->get(route('catalog.show', $equipment->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reviewSummary.total_reviews', 1)
            ->where('reviewSummary.average_rating', 5)
        );

    $this->actingAs($owner)
        ->patch(route('staff.reviews.toggle-visibility', $lowReview))
        ->assertRedirect();

    expect($lowReview->fresh()->is_hidden)->toBeFalse();

    $this->get(route('catalog.show', $equipment->slug))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->where('reviewSummary.total_reviews', 2)
            ->where('reviewSummary.average_rating', 3)
        );
});

test('cashier warehouse staff and customer cannot access review moderation', function () {
    $equipment = Equipment::factory()->create();
    $review = createModerationReview($equipment, 4, 'Cukup baik', false);

    $unauthorizedUsers = [
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('staff.reviews.index'))
            ->assertForbidden();

        $this->actingAs($user)
            ->patch(route('staff.reviews.toggle-visibility', $review))
            ->assertForbidden();
    }

    expect($review->fresh()->is_hidden)->toBeFalse();
});
