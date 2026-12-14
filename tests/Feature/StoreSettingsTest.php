<?php

use App\Enums\EquipmentUnitStatus;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\User;
use App\Services\StoreSettingsService;
use Inertia\Testing\AssertableInertia as Assert;

test('admin and owner manager can view and update store settings', function () {
    $owner = User::factory()->ownerManager()->create();
    $admin = User::factory()->admin()->create();

    $this->actingAs($owner)
        ->get(route('staff.store-settings.edit'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/store-settings/edit')
            ->where('settings.down_payment_percent', 50)
            ->where('settings.self_cancel_hours', 6)
        );

    $this->actingAs($admin)
        ->put(route('staff.store-settings.update'), [
            'store_name' => 'Buver Outdoor Bandung',
            'store_address' => 'Jl. Antapani No. 10, Bandung',
            'store_operating_hours' => 'Setiap hari, 09.00 – 20.00 WIB',
            'store_whatsapp' => '+62 811-2233-4455',
            'payment_bank_name' => 'Bank Mandiri',
            'payment_account_number' => '9876543210',
            'payment_account_holder' => 'Buver Outdoor',
            'payment_instructions' => 'Kirim bukti transfer sebelum H-1.',
            'down_payment_percent' => 30,
            'self_cancel_hours' => 12,
        ])
        ->assertRedirect();

    $settings = app(StoreSettingsService::class)->all();
    expect($settings['store_name'])->toBe('Buver Outdoor Bandung');
    expect($settings['payment_bank_name'])->toBe('Bank Mandiri');
    expect($settings['down_payment_percent'])->toBe(30);
    expect($settings['self_cancel_hours'])->toBe(12);
});

test('checkout preview uses dynamic down payment percentage from store settings', function () {
    $customer = User::factory()->create();
    $equipment = Equipment::factory()->create([
        'price_per_day' => 100000,
        'is_active' => true,
    ]);
    EquipmentUnit::factory()->for($equipment)->create([
        'status' => EquipmentUnitStatus::Available,
    ]);

    app(StoreSettingsService::class)->update([
        'down_payment_percent' => 40,
    ]);

    $this->actingAs($customer)
        ->postJson(route('customer.checkout.preview'), [
            'start_date' => now()->addDays(2)->toDateString(),
            'end_date' => now()->addDays(4)->toDateString(),
            'items' => [
                ['equipment_id' => $equipment->id, 'quantity' => 1],
            ],
        ])
        ->assertOk()
        ->assertJsonPath('total_price', 200000)
        ->assertJsonPath('down_payment_amount', 80000);
});

test('unauthorized roles cannot access or update store settings', function () {
    $unauthorizedUsers = [
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('staff.store-settings.edit'))
            ->assertForbidden();

        $this->actingAs($user)
            ->put(route('staff.store-settings.update'), [
                'store_name' => 'Unauthorized',
                'store_address' => 'Address',
                'store_operating_hours' => '08-21',
                'store_whatsapp' => '0812',
                'payment_bank_name' => 'BCA',
                'payment_account_number' => '123',
                'payment_account_holder' => 'Test',
                'payment_instructions' => 'Test',
                'down_payment_percent' => 50,
                'self_cancel_hours' => 6,
            ])
            ->assertForbidden();
    }
});
