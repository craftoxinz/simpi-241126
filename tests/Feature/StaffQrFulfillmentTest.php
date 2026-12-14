<?php

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CollateralStatus;
use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UnitEventType;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Collateral;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;

test('handover is blocked without KTP collateral (BR-06) and succeeds after recording KTP', function () {
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TENT-TEST-001',
        'status' => EquipmentUnitStatus::Available,
    ]);

    $booking = Booking::factory()->accepted($cashier)->create();
    BookingItem::factory()->for($booking)->for($equipment)->create(['quantity' => 1]);

    // Blocked without KTP
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $unit->unit_code,
        ])
        ->assertSessionHasErrors('unit_code');

    // Record KTP received
    $this->actingAs($cashier)
        ->post(route('staff.bookings.collateral.store', $booking))
        ->assertRedirect(route('staff.bookings.show', $booking));

    expect($booking->fresh()->collateral?->status)->toBe(CollateralStatus::Received);

    // Handover now succeeds
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $unit->unit_code,
            'notes' => 'Pasak dan frame lengkap.',
        ])
        ->assertRedirect();

    $booking->refresh();
    $unit->refresh();

    expect($booking->status)->toBe(BookingStatus::Active)
        ->and($booking->handed_over_at)->not->toBeNull()
        ->and($unit->status)->toBe(EquipmentUnitStatus::Rented)
        ->and(UnitEvent::query()
            ->where('equipment_unit_id', $unit->id)
            ->where('booking_id', $booking->id)
            ->where('type', UnitEventType::Handover->value)
            ->exists())->toBeTrue();
});

test('handover rejects mismatched equipment or exceeded item quota (FR-08.6)', function () {
    $cashier = User::factory()->cashier()->create();
    $orderedEquipment = Equipment::factory()->create();
    $otherEquipment = Equipment::factory()->create();

    $unit1 = EquipmentUnit::factory()->for($orderedEquipment)->create(['unit_code' => 'CARR-001']);
    $unit2 = EquipmentUnit::factory()->for($orderedEquipment)->create(['unit_code' => 'CARR-002']);
    $wrongUnit = EquipmentUnit::factory()->for($otherEquipment)->create(['unit_code' => 'STOVE-001']);

    $booking = Booking::factory()->accepted($cashier)->create();
    BookingItem::factory()->for($booking)->for($orderedEquipment)->create(['quantity' => 1]);
    Collateral::factory()->for($booking)->create(['received_by' => $cashier->id]);

    // Wrong equipment model rejected
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $wrongUnit->unit_code,
        ])
        ->assertSessionHasErrors('unit_code');

    // First valid unit succeeds
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $unit1->unit_code,
        ])
        ->assertRedirect();

    // Second unit exceeds quantity=1 and is rejected
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $unit2->unit_code,
        ])
        ->assertSessionHasErrors('unit_code');
});

test('return scan updates unit condition, optionally sends major damage to maintenance, and completes booking', function () {
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create([
        'unit_code' => 'TENT-RET-001',
        'status' => EquipmentUnitStatus::Available,
    ]);

    $booking = Booking::factory()->accepted($cashier)->create();
    BookingItem::factory()->for($booking)->for($equipment)->create(['quantity' => 1]);
    Collateral::factory()->for($booking)->create(['received_by' => $cashier->id]);

    // Handover
    $this->actingAs($cashier)
        ->post(route('staff.scanner.handover'), [
            'booking_invoice_no' => $booking->invoice_no,
            'unit_code' => $unit->unit_code,
        ])
        ->assertRedirect();

    // Lookup returns active booking info
    $this->actingAs($cashier)
        ->getJson(route('staff.scanner.lookup', ['unit_code' => $unit->unit_code]))
        ->assertOk()
        ->assertJsonPath('unit.can_return', true)
        ->assertJsonPath('unit.active_booking.invoice_no', $booking->invoice_no);

    // Return with major_damage and send_to_maintenance=true (Option A)
    $this->actingAs($cashier)
        ->post(route('staff.scanner.return'), [
            'unit_code' => $unit->unit_code,
            'unit_condition' => EquipmentUnitCondition::MajorDamage->value,
            'notes' => 'Frame patah 2 ruas.',
            'send_to_maintenance' => true,
        ])
        ->assertRedirect();

    $booking->refresh();
    $unit->refresh();

    expect($booking->status)->toBe(BookingStatus::Returned)
        ->and($booking->returned_at)->not->toBeNull()
        ->and($unit->status)->toBe(EquipmentUnitStatus::Maintenance)
        ->and($unit->unit_condition)->toBe(EquipmentUnitCondition::MajorDamage)
        ->and(UnitEvent::query()
            ->where('equipment_unit_id', $unit->id)
            ->where('type', UnitEventType::Return->value)
            ->exists())->toBeTrue()
        ->and(UnitEvent::query()
            ->where('equipment_unit_id', $unit->id)
            ->where('type', UnitEventType::MaintenanceOut->value)
            ->exists())->toBeTrue();

    // Returning KTP before settlement is rejected (BR-10)
    $this->actingAs($cashier)
        ->post(route('staff.bookings.collateral.return', $booking))
        ->assertSessionHasErrors('collateral');

    // Once settled, KTP can be returned
    $booking->update(['payment_status' => BookingPaymentStatus::Settled]);

    $this->actingAs($cashier)
        ->post(route('staff.bookings.collateral.return', $booking))
        ->assertRedirect(route('staff.bookings.show', $booking));

    expect($booking->fresh()->collateral?->status)->toBe(CollateralStatus::Returned);
});

test('warehouse staff and customers cannot access cashier QR scanner', function () {
    $warehouse = User::factory()->warehouseStaff()->create();
    $customer = User::factory()->create();

    foreach ([$warehouse, $customer] as $user) {
        $this->actingAs($user)
            ->get(route('staff.scanner.index'))
            ->assertForbidden();
    }
});
