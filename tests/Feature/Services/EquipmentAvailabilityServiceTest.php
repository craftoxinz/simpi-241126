<?php

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Services\EquipmentAvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

test('availability service calculates hotel-style duration and rejects invalid date ranges', function () {
    $service = app(EquipmentAvailabilityService::class);

    expect($service->durationDays('2026-12-10', '2026-12-11'))->toBe(1)
        ->and($service->durationDays('2026-12-10', '2026-12-12'))->toBe(2)
        ->and($service->durationDays('2026-12-10', '2026-12-15'))->toBe(5);

    expect(fn () => $service->durationDays('2026-12-10', '2026-12-10'))
        ->toThrow(InvalidArgumentException::class);

    expect(fn () => $service->durationDays('2026-12-12', '2026-12-10'))
        ->toThrow(InvalidArgumentException::class);
});

test('operational stock includes available and rented units while excluding maintenance, inactive, and soft-deleted units', function () {
    $equipment = Equipment::factory()->create();
    $emptyEquipment = Equipment::factory()->create();

    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($equipment)->rented()->create();
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Maintenance]);
    EquipmentUnit::factory()->for($equipment)->inactive()->create();
    $retiredUnit = EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Available]);
    $retiredUnit->delete();

    $service = app(EquipmentAvailabilityService::class);

    expect($service->operationalStockMap([$equipment->id, $emptyEquipment->id]))->toBe([
        $equipment->id => 2,
        $emptyEquipment->id => 0,
    ]);
});

test('available stock deducts only overlapping locking bookings and releases non-locking statuses', function () {
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(5)->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    $lockingStatuses = [
        BookingStatus::Pending,
        BookingStatus::Accepted,
        BookingStatus::Active,
        BookingStatus::CancelRequested,
    ];

    foreach ($lockingStatuses as $status) {
        $booking = Booking::factory()->create([
            'status' => $status,
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-12',
        ]);

        BookingItem::factory()->for($booking)->for($equipment)->create([
            'quantity' => 1,
        ]);
    }

    $nonLockingStatuses = [
        BookingStatus::Cancelled,
        BookingStatus::Rejected,
        BookingStatus::Expired,
        BookingStatus::Returned,
    ];

    foreach ($nonLockingStatuses as $status) {
        $booking = Booking::factory()->create([
            'status' => $status,
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-12',
        ]);

        BookingItem::factory()->for($booking)->for($equipment)->create([
            'quantity' => 2,
        ]);
    }

    $service = app(EquipmentAvailabilityService::class);
    $today = CarbonImmutable::parse('2026-12-07');

    // Exact overlap: 5 operational - 4 locking = 1 available.
    expect($service->availableStockForEquipment($equipment->id, '2026-12-10', '2026-12-12', today: $today))->toBe(1)
        // Touching end boundary (Dec 12) overlaps inclusively per DATABASE.md §4.2.
        ->and($service->availableStockForEquipment($equipment->id, '2026-12-12', '2026-12-14', today: $today))->toBe(1)
        // Touching start boundary (Dec 10) overlaps inclusively per DATABASE.md §4.2.
        ->and($service->availableStockForEquipment($equipment->id, '2026-12-08', '2026-12-10', today: $today))->toBe(1)
        // Adjacent non-overlapping ranges have all 5 operational units available.
        ->and($service->availableStockForEquipment($equipment->id, '2026-12-13', '2026-12-15', today: $today))->toBe(5)
        ->and($service->availableStockForEquipment($equipment->id, '2026-12-08', '2026-12-09', today: $today))->toBe(5);
});

test('overdue active bookings continue locking stock until returned while on-time active bookings do not block non-overlapping future dates', function () {
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(3)->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    // Overdue active booking (ended Dec 5, still active on Dec 7).
    $overdueActive = Booking::factory()->active()->create([
        'start_date' => '2026-12-01',
        'end_date' => '2026-12-05',
    ]);
    BookingItem::factory()->for($overdueActive)->for($equipment)->create(['quantity' => 1]);

    // On-time active booking (Dec 6 - Dec 9, today is Dec 7).
    $onTimeActive = Booking::factory()->active()->create([
        'start_date' => '2026-12-06',
        'end_date' => '2026-12-09',
    ]);
    BookingItem::factory()->for($onTimeActive)->for($equipment)->create(['quantity' => 1]);

    $service = app(EquipmentAvailabilityService::class);
    $today = CarbonImmutable::parse('2026-12-07');

    // Dec 10-12 does not overlap onTimeActive (Dec 6-9), but overdueActive still locks 1 unit until returned.
    expect($service->availableStockForEquipment($equipment->id, '2026-12-10', '2026-12-12', today: $today))->toBe(2);

    // Once overdue booking is returned, all 3 units are available for Dec 10-12.
    $overdueActive->update(['status' => BookingStatus::Returned, 'returned_at' => $today]);

    expect($service->availableStockForEquipment($equipment->id, '2026-12-10', '2026-12-12', today: $today))->toBe(3);
});

test('available stock floors at zero and supports excluding a booking id', function () {
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Available]);

    $booking = Booking::factory()->create([
        'status' => BookingStatus::Accepted,
        'start_date' => '2026-12-10',
        'end_date' => '2026-12-12',
    ]);
    BookingItem::factory()->for($booking)->for($equipment)->create(['quantity' => 3]);

    $service = app(EquipmentAvailabilityService::class);

    expect($service->availableStockForEquipment($equipment->id, '2026-12-10', '2026-12-12'))->toBe(0)
        ->and($service->availableStockForEquipment($equipment->id, '2026-12-10', '2026-12-12', excludeBookingId: $booking->id))->toBe(1);
});

test('lockAndVerifyAvailability validates multi-item requests, rejects inactive or under-stocked items, and prevents double booking', function () {
    $tent = Equipment::factory()->create(['name' => 'Tenda Dome 4P', 'is_active' => true]);
    $carrier = Equipment::factory()->create(['name' => 'Carrier 60L', 'is_active' => true]);
    $hidden = Equipment::factory()->inactive()->create(['name' => 'Alat Tersembunyi']);

    EquipmentUnit::factory()->count(2)->for($tent)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->count(1)->for($carrier)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->count(2)->for($hidden)->create(['status' => EquipmentUnitStatus::Available]);

    $service = app(EquipmentAvailabilityService::class);

    // Rejects inactive equipment.
    expect(fn () => DB::transaction(fn () => $service->lockAndVerifyAvailability(
        [$hidden->id => 1],
        '2026-12-10',
        '2026-12-12',
    )))->toThrow(ValidationException::class);

    // First booking transaction succeeds and locks 2 tents + 1 carrier.
    $booking = DB::transaction(function () use ($service, $tent, $carrier): Booking {
        $lockedModels = $service->lockAndVerifyAvailability(
            [$carrier->id => 1, $tent->id => 2],
            '2026-12-10',
            '2026-12-12',
        );

        expect(array_keys($lockedModels))->toBe([$tent->id, $carrier->id]);

        $created = Booking::factory()->create([
            'start_date' => '2026-12-10',
            'end_date' => '2026-12-12',
            'status' => BookingStatus::Pending,
        ]);

        BookingItem::factory()->for($created)->for($tent)->create(['quantity' => 2]);
        BookingItem::factory()->for($created)->for($carrier)->create(['quantity' => 1]);

        return $created;
    });

    expect($booking->exists)->toBeTrue();

    // Second overlapping booking attempt is rejected due to zero remaining stock.
    expect(fn () => DB::transaction(fn () => $service->lockAndVerifyAvailability(
        [$tent->id => 1],
        '2026-12-11',
        '2026-12-13',
    )))->toThrow(ValidationException::class, 'Stok Tenda Dome 4P tidak tersedia pada rentang tanggal yang dipilih.');
});
