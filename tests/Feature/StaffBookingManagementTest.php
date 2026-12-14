<?php

use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\DownPayment;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\User;
use App\Services\EquipmentAvailabilityService;
use Inertia\Testing\AssertableInertia as Assert;

test('cashier, owner manager, and admin can access staff bookings while warehouse staff and customers are forbidden', function () {
    $booking = Booking::factory()->create();

    foreach ([UserRole::Cashier, UserRole::OwnerManager, UserRole::Admin] as $allowedRole) {
        $staff = User::factory()->create(['role' => $allowedRole]);

        $this->actingAs($staff)
            ->get(route('staff.bookings.index'))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('staff/bookings/index')
                ->has('bookings.data', 1));

        $this->actingAs($staff)
            ->get(route('staff.bookings.show', $booking))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('staff/bookings/show')
                ->where('booking.invoice_no', $booking->invoice_no));
    }

    foreach ([UserRole::WarehouseStaff, UserRole::Customer] as $deniedRole) {
        $user = User::factory()->create(['role' => $deniedRole]);

        $this->actingAs($user)
            ->get(route('staff.bookings.index'))
            ->assertForbidden();

        $this->actingAs($user)
            ->get(route('staff.bookings.show', $booking))
            ->assertForbidden();
    }
});

test('cashier can accept a pending booking, confirm DP, and record automatic rental income', function () {
    $cashier = User::factory()->cashier()->create();
    $booking = Booking::factory()->create([
        'status' => BookingStatus::Pending,
        'total_price' => 300000,
        'expires_at' => now()->addDays(3),
    ]);
    $downPayment = DownPayment::factory()->for($booking)->create([
        'amount' => 150000,
        'status' => DownPaymentStatus::PendingVerification,
    ]);

    $this->actingAs($cashier)
        ->post(route('staff.bookings.accept', $booking))
        ->assertRedirect(route('staff.bookings.show', $booking));

    $booking->refresh();
    $downPayment->refresh();

    expect($booking->status)->toBe(BookingStatus::Accepted)
        ->and($booking->decided_by)->toBe($cashier->id)
        ->and($booking->decided_at)->not->toBeNull()
        ->and($downPayment->status)->toBe(DownPaymentStatus::Confirmed)
        ->and($downPayment->confirmed_by)->toBe($cashier->id)
        ->and($downPayment->confirmed_at)->not->toBeNull();

    $record = FinancialRecord::query()->where('booking_id', $booking->id)->first();

    expect($record)->not->toBeNull()
        ->and($record->type)->toBe(FinancialRecordType::Income)
        ->and($record->category)->toBe(FinancialRecordCategory::Rental)
        ->and((float) $record->amount)->toBe(150000.0)
        ->and($record->is_automatic)->toBeTrue()
        ->and($record->created_by)->toBe($cashier->id);
});

test('cashier cannot accept an expired pending booking', function () {
    $cashier = User::factory()->cashier()->create();
    $booking = Booking::factory()->create([
        'status' => BookingStatus::Pending,
        'expires_at' => now()->subMinute(),
    ]);
    DownPayment::factory()->for($booking)->create();

    $this->actingAs($cashier)
        ->post(route('staff.bookings.accept', $booking))
        ->assertSessionHasErrors('booking');

    expect($booking->fresh()->status)->toBe(BookingStatus::Pending)
        ->and(FinancialRecord::query()->where('booking_id', $booking->id)->count())->toBe(0);
});

test('cashier can reject a pending booking and release locked stock', function () {
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(1)->for($equipment)->create();

    $startDate = '2026-12-20';
    $endDate = '2026-12-22';

    $booking = Booking::factory()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);
    $downPayment = DownPayment::factory()->for($booking)->create([
        'status' => DownPaymentStatus::PendingVerification,
    ]);

    $availability = app(EquipmentAvailabilityService::class);
    expect($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(0);

    $this->actingAs($cashier)
        ->post(route('staff.bookings.reject', $booking), [
            'reason' => 'Bukti transfer tidak terbaca dan nominal tidak sesuai.',
            'dp_resolution' => DownPaymentStatus::Refunded->value,
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    $booking->refresh();
    $downPayment->refresh();

    expect($booking->status)->toBe(BookingStatus::Rejected)
        ->and($booking->rejection_reason)->toBe('Bukti transfer tidak terbaca dan nominal tidak sesuai.')
        ->and($downPayment->status)->toBe(DownPaymentStatus::Refunded)
        ->and($downPayment->refunded_at)->not->toBeNull()
        ->and($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(1);
});

test('approving cancellation with refunded DP releases stock and soft-deletes automatic DP income record', function () {
    $cashier = User::factory()->cashier()->create();
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(1)->for($equipment)->create();

    $startDate = '2026-12-25';
    $endDate = '2026-12-27';

    $booking = Booking::factory()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
        'total_price' => 200000,
        'expires_at' => now()->addDays(3),
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);
    DownPayment::factory()->for($booking)->create([
        'amount' => 100000,
        'status' => DownPaymentStatus::PendingVerification,
    ]);

    // Accept first so automatic DP income record is created
    $this->actingAs($cashier)
        ->post(route('staff.bookings.accept', $booking))
        ->assertRedirect(route('staff.bookings.show', $booking));

    // Customer submits cancellation request
    $booking->update(['status' => BookingStatus::CancelRequested]);
    $cancelRequest = CancellationRequest::factory()->for($booking)->create([
        'previous_status' => BookingStatus::Accepted,
        'status' => CancellationRequestStatus::Pending,
    ]);

    $this->actingAs($cashier)
        ->post(route('staff.bookings.cancellation.approve', $booking), [
            'dp_resolution' => DownPaymentStatus::Refunded->value,
            'decision_note' => 'DP dikembalikan penuh via transfer.',
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    $booking->refresh();
    $cancelRequest->refresh();
    $availability = app(EquipmentAvailabilityService::class);

    expect($booking->status)->toBe(BookingStatus::Cancelled)
        ->and($booking->downPayment?->status)->toBe(DownPaymentStatus::Refunded)
        ->and($cancelRequest->status)->toBe(CancellationRequestStatus::Approved)
        ->and($cancelRequest->decision_note)->toBe('DP dikembalikan penuh via transfer.')
        ->and($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(1)
        ->and(FinancialRecord::query()->where('booking_id', $booking->id)->count())->toBe(0)
        ->and(FinancialRecord::withTrashed()->where('booking_id', $booking->id)->count())->toBe(1);
});

test('rejecting cancellation restores booking to its previous status', function () {
    $cashier = User::factory()->cashier()->create();
    $booking = Booking::factory()->create([
        'status' => BookingStatus::CancelRequested,
    ]);
    $cancelRequest = CancellationRequest::factory()->for($booking)->create([
        'previous_status' => BookingStatus::Accepted,
        'status' => CancellationRequestStatus::Pending,
    ]);

    $this->actingAs($cashier)
        ->post(route('staff.bookings.cancellation.reject', $booking), [
            'decision_note' => 'Pengajuan terlalu dekat dengan jadwal pengambilan.',
        ])
        ->assertRedirect(route('staff.bookings.show', $booking));

    $booking->refresh();
    $cancelRequest->refresh();

    expect($booking->status)->toBe(BookingStatus::Accepted)
        ->and($cancelRequest->status)->toBe(CancellationRequestStatus::Rejected)
        ->and($cancelRequest->decided_by)->toBe($cashier->id);
});
