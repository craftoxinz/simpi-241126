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

test('admin can view admin dashboard with cross module metrics and alerts', function () {
    $admin = User::factory()->admin()->create();
    $cashier = User::factory()->cashier()->create();
    $customer = User::factory()->create();

    $equipment = Equipment::factory()->create(['is_active' => true]);
    EquipmentUnit::factory()->for($equipment)->create(['status' => EquipmentUnitStatus::Maintenance]);

    $overdueBooking = Booking::factory()->create([
        'user_id' => $customer->id,
        'status' => BookingStatus::Active,
        'start_date' => now()->subDays(5)->toDateString(),
        'end_date' => now()->subDay()->toDateString(),
    ]);

    $item = BookingItem::query()->create([
        'booking_id' => $overdueBooking->id,
        'equipment_id' => $equipment->id,
        'quantity' => 1,
        'price_per_day' => $equipment->price_per_day,
    ]);

    Review::factory()->create([
        'booking_item_id' => $item->id,
        'equipment_id' => $equipment->id,
        'user_id' => $customer->id,
        'rating' => 2,
        'is_hidden' => false,
    ]);

    FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 350000,
        'transaction_date' => now()->toDateString(),
        'created_by' => $cashier->id,
    ]);

    $this->actingAs($admin)
        ->get(route('admin.dashboard'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('admin/dashboard')
            ->where('metrics.pending_actions_count', 1)
            ->where('metrics.overdue_count', 1)
            ->where('metrics.maintenance_units_count', 1)
            ->where('metrics.out_of_stock_equipment_count', 1)
            ->where('metrics.monthly_income', 350000)
            ->where('metrics.active_staff_count', 2)
            ->where('metrics.customers_count', 1)
            ->has('alerts', 4)
            ->has('userBreakdown', 5)
        );
});

test('non admin roles cannot access admin dashboard', function () {
    $unauthorizedUsers = [
        User::factory()->ownerManager()->create(),
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('admin.dashboard'))
            ->assertForbidden();
    }
});
