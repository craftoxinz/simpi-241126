<?php

use App\Enums\BookingStatus;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Services\EquipmentAvailabilityService;
use Carbon\CarbonImmutable;

test('bookings:expire expires overdue pending bookings and releases stock without touching active or unexpired bookings', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-10 12:00:00'));

    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(2)->for($equipment)->create();

    $startDate = '2026-12-15';
    $endDate = '2026-12-17';

    $overduePending = Booking::factory()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
        'expires_at' => CarbonImmutable::parse('2026-12-10 11:59:00'),
    ]);
    BookingItem::factory()->create([
        'booking_id' => $overduePending->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);

    $freshPending = Booking::factory()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
        'expires_at' => CarbonImmutable::parse('2026-12-10 12:05:00'),
    ]);
    BookingItem::factory()->create([
        'booking_id' => $freshPending->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);

    $acceptedOverdue = Booking::factory()->accepted()->create([
        'status' => BookingStatus::Accepted,
        'expires_at' => CarbonImmutable::parse('2026-12-09 00:00:00'),
    ]);

    $cancelRequestedOverdue = Booking::factory()->create([
        'status' => BookingStatus::CancelRequested,
        'expires_at' => CarbonImmutable::parse('2026-12-09 00:00:00'),
    ]);

    $availability = app(EquipmentAvailabilityService::class);
    expect($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(0);

    $this->artisan('bookings:expire')
        ->expectsOutput('Berhasil menandai 1 pesanan kedaluwarsa.')
        ->assertSuccessful();

    expect($overduePending->fresh()->status)->toBe(BookingStatus::Expired)
        ->and($freshPending->fresh()->status)->toBe(BookingStatus::Pending)
        ->and($acceptedOverdue->fresh()->status)->toBe(BookingStatus::Accepted)
        ->and($cancelRequestedOverdue->fresh()->status)->toBe(BookingStatus::CancelRequested)
        ->and($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(1);
});
