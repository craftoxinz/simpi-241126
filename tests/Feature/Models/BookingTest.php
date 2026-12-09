<?php

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\DownPaymentStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\DownPayment;
use App\Models\Equipment;
use App\Models\User;
use Illuminate\Database\QueryException;

test('booking persists relationships, enum casts, and hotel-style rental duration', function () {
    $customer = User::factory()->create();
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create(['price_per_day' => 60000]);

    $booking = Booking::factory()->for($customer)->accepted($cashier)->create([
        'start_date' => '2026-12-10',
        'end_date' => '2026-12-12',
        'total_price' => 240000,
    ]);

    $item = BookingItem::factory()->for($booking)->for($equipment)->create([
        'quantity' => 2,
        'price_per_day' => 60000,
    ]);

    $downPayment = DownPayment::factory()->for($booking)->confirmed($cashier)->create([
        'amount' => 120000,
    ]);

    $cancellationRequest = CancellationRequest::factory()->for($booking)->create([
        'previous_status' => BookingStatus::Accepted,
    ]);

    $loaded = Booking::query()
        ->with(['user', 'decidedBy', 'items.equipment', 'downPayment.confirmedBy', 'cancellationRequests'])
        ->findOrFail($booking->id);

    expect($loaded->status)->toBe(BookingStatus::Accepted)
        ->and($loaded->payment_status)->toBe(BookingPaymentStatus::Unsettled)
        ->and($loaded->durationDays())->toBe(2)
        ->and($loaded->user->is($customer))->toBeTrue()
        ->and($loaded->decidedBy?->is($cashier))->toBeTrue()
        ->and($loaded->items)->toHaveCount(1)
        ->and($loaded->items->first()?->is($item))->toBeTrue()
        ->and($loaded->items->first()?->equipment->is($equipment))->toBeTrue()
        ->and($loaded->downPayment?->is($downPayment))->toBeTrue()
        ->and($loaded->downPayment?->status)->toBe(DownPaymentStatus::Confirmed)
        ->and($loaded->downPayment?->confirmedBy?->is($cashier))->toBeTrue()
        ->and($loaded->cancellationRequests)->toHaveCount(1)
        ->and($loaded->cancellationRequests->first()?->is($cancellationRequest))->toBeTrue()
        ->and($loaded->cancellationRequests->first()?->status)->toBe(CancellationRequestStatus::Pending)
        ->and($customer->bookings()->count())->toBe(1)
        ->and($equipment->bookingItems()->count())->toBe(1);
});

test('booking enforces unique invoice numbers, unique equipment per booking, and one down payment per booking', function () {
    $booking = Booking::factory()->create(['invoice_no' => 'INV-20261210-0001']);
    $equipment = Equipment::factory()->create();

    BookingItem::factory()->for($booking)->for($equipment)->create();
    DownPayment::factory()->for($booking)->create();

    expect(fn () => Booking::factory()->create(['invoice_no' => 'INV-20261210-0001']))
        ->toThrow(QueryException::class);

    expect(fn () => BookingItem::factory()->for($booking)->for($equipment)->create())
        ->toThrow(QueryException::class);

    expect(fn () => DownPayment::factory()->for($booking)->create())
        ->toThrow(QueryException::class);
});

test('booking enforces the 6-hour self-cancellation boundary and locking scope', function () {
    $createdAt = now()->startOfMinute();
    $pending = Booking::factory()->create([
        'status' => BookingStatus::Pending,
        'created_at' => $createdAt,
    ]);
    $accepted = Booking::factory()->accepted()->create([
        'created_at' => $createdAt,
    ]);
    $active = Booking::factory()->active()->create([
        'created_at' => $createdAt,
    ]);
    $cancelRequested = Booking::factory()->cancelRequested()->create();
    $returned = Booking::factory()->returned()->create();
    $cancelled = Booking::factory()->cancelled()->create();
    $rejected = Booking::factory()->rejected()->create();
    $expired = Booking::factory()->expired()->create();

    expect($pending->canSelfCancel($createdAt->addHours(6)))->toBeTrue()
        ->and($pending->canRequestCancellation($createdAt->addHours(6)))->toBeFalse()
        ->and($pending->canSelfCancel($createdAt->addHours(6)->addSecond()))->toBeFalse()
        ->and($pending->canRequestCancellation($createdAt->addHours(6)->addSecond()))->toBeTrue()
        ->and($accepted->canSelfCancel($createdAt->addHours(2)))->toBeTrue()
        ->and($active->canSelfCancel($createdAt->addMinute()))->toBeFalse()
        ->and($active->canRequestCancellation($createdAt->addHours(10)))->toBeFalse();

    $lockingIds = Booking::query()->lockingAvailability()->pluck('id')->all();

    expect($lockingIds)->toEqualCanonicalizing([
        $pending->id,
        $accepted->id,
        $active->id,
        $cancelRequested->id,
    ])->not->toContain($returned->id, $cancelled->id, $rejected->id, $expired->id);
});
