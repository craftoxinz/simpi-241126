<?php

use App\Enums\BookingChargeType;
use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\CollateralStatus;
use App\Enums\CollateralType;
use App\Enums\DownPaymentStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\Collateral;
use App\Models\DownPayment;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\User;
use Illuminate\Database\QueryException;
use Illuminate\Support\Facades\Gate;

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

test('down payment supports forfeited status and exposes Hangus label on customer bookings index', function () {
    $customer = User::factory()->create();
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create(['price_per_day' => 50000]);

    $booking = Booking::factory()->for($customer)->cancelled()->create([
        'total_price' => 100000,
    ]);

    BookingItem::factory()->for($booking)->for($equipment)->create([
        'quantity' => 1,
        'price_per_day' => 50000,
    ]);

    $downPayment = DownPayment::factory()->for($booking)->forfeited($cashier)->create([
        'amount' => 50000,
    ]);

    expect($downPayment->fresh()?->status)->toBe(DownPaymentStatus::Forfeited)
        ->and(DownPaymentStatus::Forfeited->label())->toBe('Hangus');

    $response = $this->actingAs($customer)->get(route('customer.bookings.index'));

    $response->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('customer/bookings/index')
            ->where('bookings.data.0.invoice_no', $booking->invoice_no)
            ->where('bookings.data.0.down_payment.status', DownPaymentStatus::Forfeited->value)
            ->where('bookings.data.0.down_payment.status_label', 'Hangus')
        );
});

test('booking persists collateral, charges, and financial records with enum casts and unique collateral constraint', function () {
    $cashier = User::factory()->cashier()->create();
    $booking = Booking::factory()->returned()->create();
    $unit = EquipmentUnit::factory()->create();

    $collateral = Collateral::factory()->for($booking)->returned($cashier)->create([
        'received_by' => $cashier->id,
    ]);

    $financialRecord = FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::DamageCompensation,
        'amount' => 75000,
        'booking_id' => $booking->id,
        'equipment_unit_id' => $unit->id,
        'is_automatic' => true,
        'created_by' => $cashier->id,
    ]);

    $charge = BookingCharge::factory()
        ->for($booking)
        ->damageCompensation()
        ->paid($financialRecord)
        ->create([
            'amount' => 75000,
            'equipment_unit_id' => $unit->id,
            'created_by' => $cashier->id,
        ]);

    $loaded = Booking::query()
        ->with(['collateral.receivedBy', 'collateral.returnedBy', 'charges.equipmentUnit', 'charges.financialRecord', 'financialRecords'])
        ->findOrFail($booking->id);

    expect($loaded->collateral?->is($collateral))->toBeTrue()
        ->and($loaded->collateral?->type)->toBe(CollateralType::Ktp)
        ->and($loaded->collateral?->status)->toBe(CollateralStatus::Returned)
        ->and($loaded->collateral?->receivedBy->is($cashier))->toBeTrue()
        ->and($loaded->collateral?->returnedBy?->is($cashier))->toBeTrue()
        ->and($loaded->charges)->toHaveCount(1)
        ->and($loaded->charges->first()?->is($charge))->toBeTrue()
        ->and($loaded->charges->first()?->type)->toBe(BookingChargeType::DamageCompensation)
        ->and($loaded->charges->first()?->isPaid())->toBeTrue()
        ->and($loaded->charges->first()?->equipmentUnit?->is($unit))->toBeTrue()
        ->and($loaded->charges->first()?->financialRecord?->is($financialRecord))->toBeTrue()
        ->and($loaded->financialRecords)->toHaveCount(1)
        ->and($loaded->financialRecords->first()?->type)->toBe(FinancialRecordType::Income)
        ->and($loaded->financialRecords->first()?->category)->toBe(FinancialRecordCategory::DamageCompensation)
        ->and($unit->charges()->count())->toBe(1)
        ->and($unit->financialRecords()->count())->toBe(1);

    expect(fn () => Collateral::factory()->for($booking)->create())
        ->toThrow(QueryException::class);
});

test('booking policy grants staff management only to admin, owner manager, and cashier', function () {
    $booking = Booking::factory()->create();

    foreach ([UserRole::Admin, UserRole::OwnerManager, UserRole::Cashier] as $allowedRole) {
        $staff = User::factory()->create(['role' => $allowedRole]);

        expect(Gate::forUser($staff)->allows('viewAny', Booking::class))->toBeTrue()
            ->and(Gate::forUser($staff)->allows('view', $booking))->toBeTrue()
            ->and(Gate::forUser($staff)->allows('manage', $booking))->toBeTrue();
    }

    foreach ([UserRole::WarehouseStaff, UserRole::Customer] as $deniedRole) {
        $user = User::factory()->create(['role' => $deniedRole]);

        expect(Gate::forUser($user)->allows('viewAny', Booking::class))->toBeFalse()
            ->and(Gate::forUser($user)->allows('manage', $booking))->toBeFalse();
    }
});
