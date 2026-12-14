<?php

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\Equipment;
use App\Models\EquipmentUnit;
use App\Models\FinancialRecord;
use App\Models\User;
use Inertia\Testing\AssertableInertia as Assert;

test('admin and owner manager can view financial ledger with accurate summary and filters', function () {
    $admin = User::factory()->admin()->create();
    $owner = User::factory()->ownerManager()->create();

    FinancialRecord::factory()->create([
        'type' => FinancialRecordType::Income,
        'category' => FinancialRecordCategory::Rental,
        'amount' => 300000,
        'transaction_date' => now()->toDateString(),
        'description' => 'Pelunasan sewa tenda',
        'is_automatic' => true,
        'created_by' => $admin->id,
    ]);

    FinancialRecord::factory()->expense(FinancialRecordCategory::Operational)->create([
        'amount' => 75000,
        'transaction_date' => now()->toDateString(),
        'description' => 'Bayar listrik toko',
        'created_by' => $owner->id,
    ]);

    $this->actingAs($admin)
        ->get(route('staff.finances.index'))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/finances/index')
            ->where('summary.total_income', 300000)
            ->where('summary.total_expense', 75000)
            ->where('summary.net_cashflow', 225000)
            ->where('counts.all', 2)
            ->where('counts.income', 1)
            ->where('counts.expense', 1)
            ->has('records.data', 2)
        );

    $this->actingAs($owner)
        ->get(route('staff.finances.index', [
            'type' => 'expense',
            'source' => 'manual',
            'search' => 'listrik',
        ]))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/finances/index')
            ->has('records.data', 1)
            ->where('records.data.0.category', FinancialRecordCategory::Operational->value)
            ->where('records.data.0.is_automatic', false)
        );
});

test('owner manager can create update and soft delete manual financial records', function () {
    $owner = User::factory()->ownerManager()->create();
    $equipment = Equipment::factory()->create();
    $unit = EquipmentUnit::factory()->for($equipment)->create();

    // Create manual maintenance expense linked to unit
    $this->actingAs($owner)
        ->post(route('staff.finances.store'), [
            'type' => FinancialRecordType::Expense->value,
            'category' => FinancialRecordCategory::Maintenance->value,
            'amount' => 125000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Jahit ulang flysheet tenda',
            'equipment_unit_id' => $unit->id,
        ])
        ->assertRedirect();

    $record = FinancialRecord::query()->firstOrFail();
    expect($record->is_automatic)->toBeFalse();
    expect($record->equipment_unit_id)->toBe($unit->id);
    expect((float) $record->amount)->toBe(125000.0);

    // Update to manual Other income — equipment_unit_id should be cleared
    $this->actingAs($owner)
        ->put(route('staff.finances.update', $record), [
            'type' => FinancialRecordType::Income->value,
            'category' => FinancialRecordCategory::Other->value,
            'amount' => 200000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Pemasukan lain-lain dari penjualan aksesoris',
            'equipment_unit_id' => $unit->id,
        ])
        ->assertRedirect();

    $record->refresh();
    expect($record->type)->toBe(FinancialRecordType::Income);
    expect($record->category)->toBe(FinancialRecordCategory::Other);
    expect($record->equipment_unit_id)->toBeNull();
    expect((float) $record->amount)->toBe(200000.0);

    // Soft-delete manual record
    $this->actingAs($owner)
        ->delete(route('staff.finances.destroy', $record))
        ->assertRedirect();

    expect($record->fresh()->trashed())->toBeTrue();
});

test('type and category mismatch is rejected on store', function () {
    $owner = User::factory()->ownerManager()->create();

    $this->actingAs($owner)
        ->post(route('staff.finances.store'), [
            'type' => FinancialRecordType::Income->value,
            'category' => FinancialRecordCategory::Operational->value,
            'amount' => 50000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Kategori salah untuk pemasukan',
        ])
        ->assertSessionHasErrors('category');
});

test('automatic financial records cannot be updated or deleted even by admin', function () {
    $admin = User::factory()->admin()->create();
    $automatic = FinancialRecord::factory()->create([
        'is_automatic' => true,
        'created_by' => $admin->id,
    ]);

    $this->actingAs($admin)
        ->put(route('staff.finances.update', $automatic), [
            'type' => FinancialRecordType::Income->value,
            'category' => FinancialRecordCategory::Rental->value,
            'amount' => 999999,
            'transaction_date' => now()->toDateString(),
            'description' => 'Mencoba ubah catatan otomatis',
        ])
        ->assertForbidden();

    $this->actingAs($admin)
        ->delete(route('staff.finances.destroy', $automatic))
        ->assertForbidden();

    expect($automatic->fresh()->trashed())->toBeFalse();
});

test('cashier warehouse staff and customer cannot access financial ledger', function () {
    $record = FinancialRecord::factory()->expense()->create();

    $unauthorizedUsers = [
        User::factory()->cashier()->create(),
        User::factory()->warehouseStaff()->create(),
        User::factory()->create(),
    ];

    foreach ($unauthorizedUsers as $user) {
        $this->actingAs($user)
            ->get(route('staff.finances.index'))
            ->assertForbidden();

        $this->actingAs($user)
            ->post(route('staff.finances.store'), [
                'type' => FinancialRecordType::Expense->value,
                'category' => FinancialRecordCategory::Operational->value,
                'amount' => 50000,
                'transaction_date' => now()->toDateString(),
                'description' => 'Akses tidak sah',
            ])
            ->assertForbidden();

        $this->actingAs($user)
            ->delete(route('staff.finances.destroy', $record))
            ->assertForbidden();
    }
});

test('financial ledger can filter maintenance records by physical unit id', function () {
    $owner = User::factory()->ownerManager()->create();
    $equipment = Equipment::factory()->create();
    $unitA = EquipmentUnit::factory()->for($equipment)->create(['unit_code' => 'TND-001']);
    $unitB = EquipmentUnit::factory()->for($equipment)->create(['unit_code' => 'TND-002']);

    FinancialRecord::factory()->expense(FinancialRecordCategory::Maintenance)->create([
        'amount' => 80000,
        'transaction_date' => now()->toDateString(),
        'description' => 'Ganti frame unit A',
        'equipment_unit_id' => $unitA->id,
        'created_by' => $owner->id,
    ]);

    FinancialRecord::factory()->expense(FinancialRecordCategory::Maintenance)->create([
        'amount' => 50000,
        'transaction_date' => now()->toDateString(),
        'description' => 'Jahit tas unit B',
        'equipment_unit_id' => $unitB->id,
        'created_by' => $owner->id,
    ]);

    $this->actingAs($owner)
        ->get(route('staff.finances.index', ['unit' => $unitA->id, 'period' => 'all']))
        ->assertOk()
        ->assertInertia(fn (Assert $page) => $page
            ->component('staff/finances/index')
            ->has('records.data', 1)
            ->where('records.data.0.equipment_unit_id', $unitA->id)
            ->where('summary.total_expense', 80000)
        );
});
