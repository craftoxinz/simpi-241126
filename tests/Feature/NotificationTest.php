<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\User;
use App\Services\AppNotificationService;
use Illuminate\Support\Facades\Artisan;

test('booking notification service notifies customer and active staff', function () {
    $customer = User::factory()->create();
    $cashier = User::factory()->cashier()->create(['is_active' => true]);
    $inactiveCashier = User::factory()->cashier()->create(['is_active' => false]);
    $warehouse = User::factory()->warehouseStaff()->create(['is_active' => true]);

    $booking = Booking::factory()->create([
        'user_id' => $customer->id,
        'status' => BookingStatus::Pending,
    ]);

    $service = app(AppNotificationService::class);
    $service->notifyStaffDownPaymentUploaded($booking);
    $service->notifyCustomerBookingAccepted($booking);

    expect($cashier->notifications()->count())->toBe(1);
    expect($inactiveCashier->notifications()->count())->toBe(0);
    expect($warehouse->notifications()->count())->toBe(0);
    expect($customer->notifications()->count())->toBe(1);
    expect($customer->notifications()->first()?->data['type'])->toBe('booking_accepted');
});

test('return reminders command sends h-1 and overdue notifications idempotently', function () {
    $customerA = User::factory()->create();
    $customerB = User::factory()->create();

    Booking::factory()->create([
        'user_id' => $customerA->id,
        'status' => BookingStatus::Active,
        'start_date' => now()->subDays(2)->toDateString(),
        'end_date' => now()->addDay()->toDateString(),
    ]);

    Booking::factory()->create([
        'user_id' => $customerB->id,
        'status' => BookingStatus::Active,
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->subDay()->toDateString(),
    ]);

    Artisan::call('bookings:send-return-reminders');

    expect($customerA->notifications()->count())->toBe(1);
    expect($customerA->notifications()->first()?->data['type'])->toBe('return_reminder');
    expect($customerB->notifications()->count())->toBe(1);
    expect($customerB->notifications()->first()?->data['type'])->toBe('return_overdue');

    // Second run on the same day must not send duplicates
    Artisan::call('bookings:send-return-reminders');

    expect($customerA->notifications()->count())->toBe(1);
    expect($customerB->notifications()->count())->toBe(1);
});

test('user can mark own notifications as read and cannot mark another users notification', function () {
    $userA = User::factory()->create();
    $userB = User::factory()->create();

    $bookingA = Booking::factory()->create(['user_id' => $userA->id]);
    $bookingB = Booking::factory()->create(['user_id' => $userB->id]);

    $service = app(AppNotificationService::class);
    $service->notifyCustomerBookingAccepted($bookingA);
    $service->notifyCustomerBookingSettled($bookingA);
    $service->notifyCustomerBookingAccepted($bookingB);

    $firstA = $userA->notifications()->firstOrFail();
    $firstB = $userB->notifications()->firstOrFail();

    // User A cannot mark User B's notification
    $this->actingAs($userA)
        ->patch(route('notifications.read', $firstB->id))
        ->assertNotFound();

    // User A marks one notification as read
    $this->actingAs($userA)
        ->patch(route('notifications.read', $firstA->id))
        ->assertRedirect();

    expect($userA->unreadNotifications()->count())->toBe(1);

    // User A marks all remaining as read
    $this->actingAs($userA)
        ->patch(route('notifications.read-all'))
        ->assertRedirect();

    expect($userA->unreadNotifications()->count())->toBe(0);
    expect($userB->unreadNotifications()->count())->toBe(1);
});
