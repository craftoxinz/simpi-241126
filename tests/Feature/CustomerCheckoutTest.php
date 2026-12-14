<?php

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use Carbon\CarbonImmutable;
use Inertia\Testing\AssertableInertia as Assert;

test('guests are redirected to login when visiting customer checkout', function () {
    $this->get(route('customer.checkout.show'))
        ->assertRedirect(route('login'));
});

test('staff roles are forbidden from customer checkout endpoints', function (UserRole $role) {
    $staff = User::factory()->create(['role' => $role]);
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($equipment)->create();

    $startDate = now()->addDays(2)->toDateString();
    $endDate = now()->addDays(4)->toDateString();

    $this->actingAs($staff)
        ->get(route('customer.checkout.show'))
        ->assertForbidden();

    $this->actingAs($staff)
        ->postJson(route('customer.checkout.preview'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [['equipment_id' => $equipment->id, 'quantity' => 1]],
        ])
        ->assertForbidden();

    $this->actingAs($staff)
        ->post(route('customer.checkout.store'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [['equipment_id' => $equipment->id, 'quantity' => 1]],
        ])
        ->assertForbidden();
})->with([
    'admin' => UserRole::Admin,
    'owner manager' => UserRole::OwnerManager,
    'cashier' => UserRole::Cashier,
    'warehouse staff' => UserRole::WarehouseStaff,
]);

test('verified customer can view the checkout page with profile details', function () {
    $customer = User::factory()->create([
        'name' => 'Rina Pendaki',
        'phone_number' => '0812-1111-2222',
    ]);

    $this->actingAs($customer)
        ->get(route('customer.checkout.show'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/checkout')
            ->where('customer.name', 'Rina Pendaki')
            ->where('customer.phone_number', '0812-1111-2222')
            ->where('policy.down_payment_rate', 0.5)
            ->where('policy.self_cancel_window_hours', 6));
});

test('checkout preview returns server-authoritative prices and live stock availability', function () {
    $customer = User::factory()->create();
    $tent = Equipment::factory()->create([
        'name' => 'Tenda Dome 4P',
        'price_per_day' => 50000,
    ]);
    EquipmentUnit::factory()->count(2)->for($tent)->create();

    $inactiveItem = Equipment::factory()->inactive()->create([
        'name' => 'Sleeping Bag Nonaktif',
        'price_per_day' => 25000,
    ]);
    EquipmentUnit::factory()->for($inactiveItem)->create();

    $startDate = now()->addDays(10)->toDateString();
    $endDate = now()->addDays(12)->toDateString();

    $existingBooking = Booking::factory()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
    ]);
    BookingItem::factory()->create([
        'booking_id' => $existingBooking->id,
        'equipment_id' => $tent->id,
        'quantity' => 1,
    ]);

    $response = $this->actingAs($customer)
        ->postJson(route('customer.checkout.preview'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [
                ['equipment_id' => $tent->id, 'quantity' => 2],
                ['equipment_id' => $inactiveItem->id, 'quantity' => 1],
            ],
        ]);

    $response
        ->assertOk()
        ->assertJsonPath('duration_days', 2)
        ->assertJsonPath('can_checkout', false)
        ->assertJsonPath('items.0.available_quantity', 1)
        ->assertJsonPath('items.0.price_per_day', 50000)
        ->assertJsonPath('items.1.is_active', false);

    expect($response->json('items.0.issue'))->toContain('1 unit');
    expect($response->json('items.1.issue'))->not->toBeNull();
});

test('customer can create a multi-item booking with sequential invoice number, 50 percent down payment, and distant 7-day expiration', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-10 10:00:00'));

    $customer = User::factory()->create();
    $tent = Equipment::factory()->create(['price_per_day' => 45000]);
    $carrier = Equipment::factory()->create(['price_per_day' => 30000]);

    EquipmentUnit::factory()->count(3)->for($tent)->create();
    EquipmentUnit::factory()->count(2)->for($carrier)->create();

    $startDate = '2026-12-25';
    $endDate = '2026-12-28'; // 3 days

    $response = $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [
                ['equipment_id' => $tent->id, 'quantity' => 2],
                ['equipment_id' => $carrier->id, 'quantity' => 1],
            ],
            'notes' => 'Ambil pukul 15.00 WIB.',
        ]);

    $booking = Booking::query()->with(['items', 'downPayment'])->first();

    expect($booking)->not->toBeNull();
    $response->assertRedirect(route('customer.bookings.show', $booking));

    // (2 * 45,000 + 1 * 30,000) * 3 days = 360,000; DP 50% = 180,000
    expect($booking->invoice_no)->toBe('INV-20261210-0001')
        ->and($booking->user_id)->toBe($customer->id)
        ->and($booking->status)->toBe(BookingStatus::Pending)
        ->and($booking->payment_status)->toBe(BookingPaymentStatus::Unsettled)
        ->and((float) $booking->total_price)->toBe(360000.0)
        ->and($booking->notes)->toBe('Ambil pukul 15.00 WIB.')
        ->and($booking->expires_at->toDateTimeString())->toBe('2026-12-17 10:00:00')
        ->and($booking->items)->toHaveCount(2)
        ->and($booking->downPayment)->not->toBeNull()
        ->and((float) $booking->downPayment->amount)->toBe(180000.0)
        ->and($booking->downPayment->status)->toBe(DownPaymentStatus::Unpaid);

    // Second booking on the same day increments sequence to 0002
    $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [
                ['equipment_id' => $tent->id, 'quantity' => 1],
            ],
        ])
        ->assertRedirect();

    $secondBooking = Booking::query()->orderByDesc('id')->first();
    expect($secondBooking->invoice_no)->toBe('INV-20261210-0002');
});

test('near-term booking caps expires_at at the end of start_date instead of 7 days after creation', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-10 14:30:00'));

    $customer = User::factory()->create();
    $tent = Equipment::factory()->create(['price_per_day' => 50000]);
    EquipmentUnit::factory()->for($tent)->create();

    $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => '2026-12-12',
            'end_date' => '2026-12-14',
            'items' => [
                ['equipment_id' => $tent->id, 'quantity' => 1],
            ],
        ])
        ->assertRedirect();

    $booking = Booking::query()->firstOrFail();

    expect($booking->expires_at->toDateTimeString())->toBe('2026-12-12 23:59:59');
});

test('checkout rejects booking when overlapping reservation exhausts available stock', function () {
    $customer = User::factory()->create();
    $tent = Equipment::factory()->create(['name' => 'Tenda Ultralight', 'price_per_day' => 60000]);
    EquipmentUnit::factory()->count(2)->for($tent)->create();

    $startDate = now()->addDays(5)->toDateString();
    $endDate = now()->addDays(7)->toDateString();

    $existing = Booking::factory()->accepted()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
    ]);
    BookingItem::factory()->create([
        'booking_id' => $existing->id,
        'equipment_id' => $tent->id,
        'quantity' => 2,
    ]);

    $this->actingAs($customer)
        ->from(route('customer.checkout.show'))
        ->post(route('customer.checkout.store'), [
            'start_date' => $startDate,
            'end_date' => $endDate,
            'items' => [
                ['equipment_id' => $tent->id, 'quantity' => 1],
            ],
        ])
        ->assertRedirect(route('customer.checkout.show'))
        ->assertSessionHasErrors('items');

    expect(Booking::query()->count())->toBe(1);
});

test('checkout validates dates and rejects inactive equipment', function () {
    $customer = User::factory()->create();
    $inactive = Equipment::factory()->inactive()->create();
    EquipmentUnit::factory()->for($inactive)->create();

    $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => now()->subDay()->toDateString(),
            'end_date' => now()->toDateString(),
            'items' => [
                ['equipment_id' => $inactive->id, 'quantity' => 1],
            ],
        ])
        ->assertSessionHasErrors('start_date');

    $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => now()->addDays(2)->toDateString(),
            'end_date' => now()->addDays(2)->toDateString(),
            'items' => [
                ['equipment_id' => $inactive->id, 'quantity' => 1],
            ],
        ])
        ->assertSessionHasErrors('end_date');

    $this->actingAs($customer)
        ->post(route('customer.checkout.store'), [
            'start_date' => now()->addDays(2)->toDateString(),
            'end_date' => now()->addDays(4)->toDateString(),
            'items' => [
                ['equipment_id' => $inactive->id, 'quantity' => 1],
            ],
        ])
        ->assertSessionHasErrors('items');
});
