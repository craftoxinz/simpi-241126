<?php

use App\Enums\BookingChargeType;
use App\Enums\BookingPaymentStatus;
use App\Enums\CollateralStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\Collateral;
use App\Models\DownPayment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('cashier can add late fee and damage compensation, settle booking + charges, and expose charges on customer invoice', function () {
    $customer = User::factory()->create();
    $cashier = User::factory()->cashier()->create();
    $unit = EquipmentUnit::factory()->create(['unit_code' => 'TENT-CHG-001']);

    $booking = Booking::factory()->for($customer)->returned()->create([
        'total_price' => 300000,
        'payment_status' => BookingPaymentStatus::Unsettled,
    ]);
    DownPayment::factory()->for($booking)->confirmed($cashier)->create([
        'amount' => 150000,
    ]);
    Collateral::factory()->for($booking)->create([
        'received_by' => $cashier->id,
    ]);

    // Add unpaid late fee
    $this->actingAs($cashier)
        ->post(route('staff.bookings.charges.store', $booking), [
            'type' => BookingChargeType::LateFee->value,
            'amount' => 25000,
            'description' => 'Terlambat 1 hari',
            'mark_as_paid_now' => false,
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    // Add immediately-paid damage compensation linked to unit
    $this->actingAs($cashier)
        ->post(route('staff.bookings.charges.store', $booking), [
            'type' => BookingChargeType::DamageCompensation->value,
            'amount' => 50000,
            'description' => 'Frame patah 1 ruas',
            'equipment_unit_id' => $unit->id,
            'mark_as_paid_now' => true,
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    expect(BookingCharge::query()->where('booking_id', $booking->id)->count())->toBe(2)
        ->and(FinancialRecord::query()
            ->where('booking_id', $booking->id)
            ->where('category', FinancialRecordCategory::DamageCompensation->value)
            ->where('equipment_unit_id', $unit->id)
            ->exists())->toBeTrue();

    // Settle booking AND pay remaining unpaid charges in one action
    $this->actingAs($cashier)
        ->post(route('staff.bookings.settlement.store', $booking), [
            'pay_unpaid_charges' => true,
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    $booking->refresh();

    expect($booking->payment_status)->toBe(BookingPaymentStatus::Settled)
        ->and($booking->settled_at)->not->toBeNull()
        ->and($booking->settled_by)->toBe($cashier->id)
        ->and($booking->charges()->whereNull('paid_at')->count())->toBe(0);

    $records = FinancialRecord::query()
        ->where('booking_id', $booking->id)
        ->where('type', FinancialRecordType::Income->value)
        ->get();

    expect($records)->toHaveCount(3)
        ->and((float) $records->firstWhere('category', FinancialRecordCategory::Rental)?->amount)->toBe(150000.0)
        ->and((float) $records->firstWhere('category', FinancialRecordCategory::LateFee)?->amount)->toBe(25000.0)
        ->and((float) $records->firstWhere('category', FinancialRecordCategory::DamageCompensation)?->amount)->toBe(50000.0);

    // KTP can now be returned
    $this->actingAs($cashier)
        ->post(route('staff.bookings.collateral.return', $booking))
        ->assertRedirect(route('staff.bookings.show', $booking));

    expect($booking->fresh()->collateral?->status)->toBe(CollateralStatus::Returned);

    // Customer final invoice exposes charges and charges_total (FR-03.4)
    $this->actingAs($customer)
        ->get(route('customer.bookings.show', $booking))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/bookings/show')
            ->where('booking.charges_total', 75000)
            ->has('booking.charges', 2));
});

test('KTP collateral cannot be returned while unpaid charges remain and unpaid charges can be deleted', function () {
    $cashier = User::factory()->cashier()->create();
    $booking = Booking::factory()->returned()->create([
        'payment_status' => BookingPaymentStatus::Settled,
    ]);
    Collateral::factory()->for($booking)->create([
        'received_by' => $cashier->id,
    ]);
    $charge = BookingCharge::factory()->for($booking)->create([
        'amount' => 30000,
        'paid_at' => null,
        'created_by' => $cashier->id,
    ]);

    // Blocked while unpaid charge exists
    $this->actingAs($cashier)
        ->post(route('staff.bookings.collateral.return', $booking))
        ->assertSessionHasErrors('collateral');

    // Unpaid charge can be deleted
    $this->actingAs($cashier)
        ->delete(route('staff.bookings.charges.destroy', [$booking, $charge]))
        ->assertRedirect(route('staff.bookings.show', $booking));

    expect(BookingCharge::query()->find($charge->id))->toBeNull();
});
