<?php

use App\Enums\BookingStatus;
use App\Enums\EquipmentUnitStatus;
use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\Booking;
use App\Models\BookingItem;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\Review;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('owner manager and admin can view owner dashboard with accurate metrics', function () {
    $owner = User::factory()->ownerManager()->create();
    $admin = User::factory()->admin()->create();
    $customer = User::factory()->create();

    $equipment = Equipment::factory()->create(['name' => 'Tenda Dome 4P']);
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Available]);
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Rented]);

    FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 500000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);

    FinancialRecord::factory()->expense(FinancialRecordCategory::Operational)->create([
        'amount' => 150000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $owner->id,
    ]);

    $booking = Booking::factory()->create([
        'user_id' => $customer->id,
        'status' => BookingStatus::Active,
    ]);

    $item = BookingItem::query()->create([
        'booking_id' => $booking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 2,
        'price_per_day' => $equipment->price_per_day,
    ]);

    Review::factory()->create([
        'booking_item_id' => $item->id,
        'equipment_id' => $equipment->id,
        'user_id' => $customer->id,
        'rating' => 5,
        'is_hidden' => false,
    ]);

    $this->actingAs($owner)
        ->get(route('staff.owner.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/owner')
            ->where('period.key', 'this_month')
            ->where('metrics.total_income', 500000)
            ->where('metrics.total_expense', 150000)
            ->where('metrics.net_profit', 350000)
            ->where('metrics.profit_margin_percent', 70)
            ->where('metrics.bookings_count', 1)
            ->where('metrics.active_bookings_count', 1)
            ->where('metrics.utilization_percent', 50)
            ->has('cashflowTrend', 6)
            ->has('topEquipment', 1)
            ->where('topEquipment.0.times_rented', 2)
            ->where('fleetHealth.total', 2)
            ->where('reputation.average_rating', 5)
            ->where('reputation.total_reviews', 1)
        );

    $this->actingAs($admin)
        ->get(route('staff.owner.dashboard', ['period' => 'this_year']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/dashboard/owner')
            ->where('period.key', 'this_year')
        );
});

test('non owner roles cannot access owner dashboard', function () {
    $unauthorizedUsers = [
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('staff.owner.dashboard'))
            ->assertForbidden();
    }
});
