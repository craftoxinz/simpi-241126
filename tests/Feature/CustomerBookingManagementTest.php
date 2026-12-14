<?php

use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use App\Enums\DownPaymentStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\DownPayment;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\EquipmentUnit;
use App\Models\User;
use App\Services\EquipmentAvailabilityService;
use Carbon\CarbonImmutable;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Inertia\Testing\AssertableInertia as Assert;

test('customer sees only their own bookings and can filter by status and invoice number', function () {
    $customer = User::factory()->create();
    $otherCustomer = User::factory()->create();

    $pendingBooking = Booking::factory()->for($customer)->create([
        'invoice_no' => 'INV-20261210-0001',
        'status' => BookingStatus::Pending,
    ]);
    DownPayment::factory()->for($pendingBooking)->create();

    $acceptedBooking = Booking::factory()->for($customer)->accepted()->create([
        'invoice_no' => 'INV-20261210-0002',
    ]);
    DownPayment::factory()->for($acceptedBooking)->confirmed()->create();

    Booking::factory()->for($otherCustomer)->create([
        'invoice_no' => 'INV-20261210-0099',
        'status' => BookingStatus::Pending,
    ]);

    $this->actingAs($customer)
        ->get(route('customer.bookings.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/bookings/index')
            ->has('bookings.data', 2)
            ->where('statusCounts.all', 2)
            ->where('statusCounts.pending', 1)
            ->where('statusCounts.accepted', 1));

    $this->actingAs($customer)
        ->get(route('customer.bookings.index', ['status' => 'accepted']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('bookings.data', 1)
            ->where('bookings.data.0.invoice_no', 'INV-20261210-0002'));

    $this->actingAs($customer)
        ->get(route('customer.bookings.index', ['search' => '0001']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->has('bookings.data', 1)
            ->where('bookings.data.0.invoice_no', 'INV-20261210-0001'));
});

test('customer cannot view, upload DP proof, or cancel another customers booking', function () {
    Storage::fake('local');

    $owner = User::factory()->create();
    $intruder = User::factory()->create();

    $booking = Booking::factory()->for($owner)->create([
        'status' => BookingStatus::Pending,
        'expires_at' => now()->addDays(2),
    ]);
    $proofPath = Storage::disk('local')->putFile(
        "down-payments/{$booking->id}",
        UploadedFile::fake()->image('proof.jpg'),
    );
    DownPayment::factory()->for($booking)->create([
        'status' => DownPaymentStatus::PendingVerification,
        'proof_path' => $proofPath,
    ]);

    $this->actingAs($intruder)
        ->get(route('customer.bookings.show', $booking))
        ->assertForbidden();

    $this->actingAs($intruder)
        ->get(route('bookings.down-payment-proof', $booking))
        ->assertForbidden();

    $this->actingAs($intruder)
        ->post(route('customer.bookings.down-payment.store', $booking), [
            'proof' => UploadedFile::fake()->image('hack.jpg'),
        ])
        ->assertForbidden();

    $this->actingAs($intruder)
        ->post(route('customer.bookings.cancel', $booking))
        ->assertForbidden();

    $this->actingAs($intruder)
        ->post(route('customer.bookings.request-cancellation', $booking), [
            'reason' => 'Attempting to cancel someone elses booking.',
        ])
        ->assertForbidden();
});

test('customer can upload and replace DP proof on private local disk and authorized staff can view it', function () {
    Storage::fake('local');
    Storage::fake('public');

    $customer = User::factory()->create();
    $booking = Booking::factory()->for($customer)->create([
        'status' => BookingStatus::Pending,
        'expires_at' => now()->addDays(3),
    ]);
    $downPayment = DownPayment::factory()->for($booking)->create([
        'status' => DownPaymentStatus::Unpaid,
        'proof_path' => null,
    ]);

    $this->actingAs($customer)
        ->post(route('customer.bookings.down-payment.store', $booking), [
            'proof' => UploadedFile::fake()->image('transfer-1.png', 600, 800),
        ])
        ->assertRedirect(route('customer.bookings.show', $booking));

    $downPayment->refresh();
    $firstPath = $downPayment->proof_path;

    expect($downPayment->status)->toBe(DownPaymentStatus::PendingVerification)
        ->and($downPayment->proof_uploaded_at)->not->toBeNull()
        ->and($firstPath)->not->toBeNull();

    Storage::disk('local')->assertExists($firstPath);
    Storage::disk('public')->assertMissing($firstPath);

    // Replacing proof deletes the previous file cleanly
    $this->actingAs($customer)
        ->post(route('customer.bookings.down-payment.store', $booking), [
            'proof' => UploadedFile::fake()->create('transfer-2.pdf', 200, 'application/pdf'),
        ])
        ->assertRedirect(route('customer.bookings.show', $booking));

    $downPayment->refresh();
    $secondPath = $downPayment->proof_path;

    expect($secondPath)->not->toBe($firstPath);
    Storage::disk('local')->assertMissing($firstPath);
    Storage::disk('local')->assertExists($secondPath);

    // Owner, cashier, owner manager, and admin can access private proof; warehouse staff cannot
    $this->actingAs($customer)
        ->get(route('bookings.down-payment-proof', $booking))
        ->assertOk();

    foreach ([UserRole::Cashier, UserRole::OwnerManager, UserRole::Admin] as $allowedRole) {
        $staff = User::factory()->create(['role' => $allowedRole]);
        $this->actingAs($staff)
            ->get(route('bookings.down-payment-proof', $booking))
            ->assertOk();
    }

    $warehouse = User::factory()->warehouseStaff()->create();
    $this->actingAs($warehouse)
        ->get(route('bookings.down-payment-proof', $booking))
        ->assertForbidden();
});

test('DP proof upload is forbidden when booking is expired or already accepted', function () {
    Storage::fake('local');

    $customer = User::factory()->create();

    $expiredBooking = Booking::factory()->for($customer)->create([
        'status' => BookingStatus::Pending,
        'expires_at' => now()->subMinute(),
    ]);
    DownPayment::factory()->for($expiredBooking)->create();

    $acceptedBooking = Booking::factory()->for($customer)->accepted()->create([
        'expires_at' => now()->addDays(2),
    ]);
    DownPayment::factory()->for($acceptedBooking)->confirmed()->create();

    $this->actingAs($customer)
        ->post(route('customer.bookings.down-payment.store', $expiredBooking), [
            'proof' => UploadedFile::fake()->image('late.jpg'),
        ])
        ->assertForbidden();

    $this->actingAs($customer)
        ->post(route('customer.bookings.down-payment.store', $acceptedBooking), [
            'proof' => UploadedFile::fake()->image('confirmed.jpg'),
        ])
        ->assertForbidden();
});

test('customer can self-cancel within 6 hours and immediately release locked stock', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-10 10:00:00'));

    $customer = User::factory()->create();
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(1)->for($equipment)->create();

    $startDate = '2026-12-15';
    $endDate = '2026-12-17';

    $booking = Booking::factory()->for($customer)->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'status' => BookingStatus::Pending,
        'created_at' => CarbonImmutable::parse('2026-12-10 05:00:00'),
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);
    DownPayment::factory()->for($booking)->create();

    $availability = app(EquipmentAvailabilityService::class);
    expect($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(0);

    $this->actingAs($customer)
        ->post(route('customer.bookings.cancel', $booking))
        ->assertRedirect(route('customer.bookings.show', $booking));

    expect($booking->fresh()->status)->toBe(BookingStatus::Cancelled)
        ->and($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(1);
});

test('after 6 hours customer cannot self-cancel and must submit a cancellation request that preserves stock lock', function () {
    $this->travelTo(CarbonImmutable::parse('2026-12-10 18:00:00'));

    $customer = User::factory()->create();
    $equipment = Equipment::factory()->create();
    EquipmentUnit::factory()->count(1)->for($equipment)->create();

    $startDate = '2026-12-15';
    $endDate = '2026-12-17';

    $booking = Booking::factory()->for($customer)->accepted()->create([
        'start_date' => $startDate,
        'end_date' => $endDate,
        'created_at' => CarbonImmutable::parse('2026-12-10 10:00:00'),
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
    ]);
    DownPayment::factory()->for($booking)->confirmed()->create();

    // Self-cancel is forbidden after 6 hours
    $this->actingAs($customer)
        ->post(route('customer.bookings.cancel', $booking))
        ->assertForbidden();

    // Reason too short fails validation
    $this->actingAs($customer)
        ->post(route('customer.bookings.request-cancellation', $booking), [
            'reason' => 'Batal',
        ])
        ->assertSessionHasErrors('reason');

    // Valid cancellation request succeeds
    $this->actingAs($customer)
        ->post(route('customer.bookings.request-cancellation', $booking), [
            'reason' => 'Jadwal pendakian dibatalkan karena jalur gunung ditutup sementara.',
        ])
        ->assertRedirect(route('customer.bookings.show', $booking));

    $booking->refresh();
    $cancellationRequest = CancellationRequest::query()->where('booking_id', $booking->id)->first();
    $availability = app(EquipmentAvailabilityService::class);

    expect($booking->status)->toBe(BookingStatus::CancelRequested)
        ->and($cancellationRequest)->not->toBeNull()
        ->and($cancellationRequest->previous_status)->toBe(BookingStatus::Accepted)
        ->and($cancellationRequest->status)->toBe(CancellationRequestStatus::Pending)
        ->and($availability->availableStockForEquipment($equipment->id, $startDate, $endDate))->toBe(0);

    // Duplicate cancellation request is forbidden while already cancel_requested
    $this->actingAs($customer)
        ->post(route('customer.bookings.request-cancellation', $booking), [
            'reason' => 'Mencoba kirim pengajuan pembatalan kedua kalinya.',
        ])
        ->assertForbidden();
});

test('customer bookings index returns first item summary aggregates and skips statusCounts on partial reloads', function () {
    $customer = User::factory()->create();

    $firstEquipment = Equipment::factory()->create(['name' => 'Tenda Dome 4P']);
    EquipmentPhoto::factory()->for($firstEquipment)->create([
        'path' => 'equipment-photos/secondary.jpg',
        'sort_order' => 1,
        'is_primary' => false,
    ]);
    $primaryPhoto = EquipmentPhoto::factory()->for($firstEquipment)->primary()->create([
        'path' => 'equipment-photos/primary.jpg',
        'sort_order' => 2,
    ]);

    $secondEquipment = Equipment::factory()->create(['name' => 'Carrier 60L']);

    $booking = Booking::factory()->for($customer)->create([
        'invoice_no' => 'INV-20261214-0001',
        'status' => BookingStatus::Pending,
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $firstEquipment->id,
        'quantity' => 2,
    ]);
    BookingItem::factory()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $secondEquipment->id,
        'quantity' => 3,
    ]);
    DownPayment::factory()->for($booking)->create();

    $this->actingAs($customer)
        ->get(route('customer.bookings.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('customer/bookings/index')
            ->where('bookings.data.0.first_item_name', 'Tenda Dome 4P')
            ->where('bookings.data.0.first_item_photo_url', $primaryPhoto->url())
            ->where('bookings.data.0.items_count', 2)
            ->where('bookings.data.0.total_units', 5)
            ->where('statusCounts.pending', 1)
            ->reloadOnly(['bookings', 'filters'], fn (Assert $reload) => $reload
                ->has('bookings.data', 1)
                ->where('filters.status', 'all')
                ->missing('statusCounts')));
});
