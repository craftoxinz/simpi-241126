<?php

namespace Database\Factories;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use App\Models\FinancialRecord;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FinancialRecord>
 */
class FinancialRecordFactory extends Factory
{
    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'type' => FinancialRecordType::Income,
            'category' => FinancialRecordCategory::Rental,
            'amount' => 100000,
            'transaction_date' => now()->toDateString(),
            'description' => 'Pembayaran sewa',
            'booking_id' => null,
            'equipment_unit_id' => null,
            'is_automatic' => true,
            'created_by' => User::factory()->cashier(),
        ];
    }

    /**
     * Configure the record as a manual expense.
     */
    public function expense(FinancialRecordCategory $category = FinancialRecordCategory::Operational): static
    {
        return $this->state(fn (array $attributes): array => [
            'type' => FinancialRecordType::Expense,
            'category' => $category,
            'is_automatic' => false,
            'created_by' => User::factory()->ownerManager(),
        ]);
    }
}
