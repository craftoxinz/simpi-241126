<?php

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitStatus;
use App\Enums\UserRole;
use App\Models\Booking;
use App\Models\EquipmentUnit;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('cashier, owner manager, and admin can view customer directory and history while warehouse staff is forbidden', function () {
    $customer = User::factory()->create([
        'name' => 'Budi Pendaki',
        'role' => UserRole::Customer,
    ]);
    Booking::factory()->for($customer)->returned()->create(['total_price' => 150000]);
    Booking::factory()->for($customer)->active()->create(['total_price' => 200000]);

    foreach ([UserRole::Cashier, UserRole::OwnerManager, UserRole::Admin] as $allowedRole) {
        $staff = User::factory()->create(['role' => $allowedRole]);

        $this->actingAs($staff)
            ->get(route('staff.customers.index', ['search' => 'Budi']))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('staff/customers/index')
                ->has('customers.data', 1)
                ->where('customers.data.0.name', 'Budi Pendaki')
                ->where('customers.data.0.bookings_count', 2)
                ->where('customers.data.0.returned_bookings_count', 1)
                ->where('customers.data.0.completed_spend', 150000));

        $this->actingAs($staff)
            ->get(route('staff.customers.show', $customer))
            ->assertOk()
            ->assertInertia(fn (Assert $page) => $page
                ->component('staff/customers/show')
                ->where('customer.name', 'Budi Pendaki')
                ->where('stats.total_bookings', 2)
                ->has('bookings.data', 2));
    }

    $warehouse = User::factory()->warehouseStaff()->create();

    $this->actingAs($warehouse)
        ->get(route('staff.customers.index'))
        ->assertForbidden();

    $this->actingAs($warehouse)
        ->get(route('staff.customers.show', $customer))
        ->assertForbidden();
});

test('cashier dashboard displays real-time operational metrics and recent bookings', function () {
    $cashier = User::factory()->cashier()->create();

    Booking::factory()->create(['status' => BookingStatus::Pending]);
    Booking::factory()->cancelRequested()->create();
    Booking::factory()->accepted()->create(['start_date' => today()->toDateString()]);
    Booking::factory()->active()->create([
        'start_date' => today()->subDays(4)->toDateString(),
        'end_date' => today()->subDay()->toDateString(),
    ]);
    EquipmentUnit::factory()->count(2)->create(['status' => EquipmentUnitStatus::Rented]);

    $this->actingAs($cashier)
        ->get(route('staff.cashier.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/cashier')
            ->where('metrics.pending_count', 1)
            ->where('metrics.cancel_requested_count', 1)
            ->where('metrics.accepted_count', 1)
            ->where('metrics.active_count', 1)
            ->where('metrics.overdue_count', 1)
            ->where('metrics.pickups_today_count', 1)
            ->where('metrics.rented_units_count', 2)
            ->has('actionQueue', 2)
            ->has('todaySchedule.pickups', 1));
});
