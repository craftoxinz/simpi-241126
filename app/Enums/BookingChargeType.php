<?php

namespace App\Enums;

enum BookingChargeType: string
{
    case LateFee = 'late_fee';
    case DamageCompensation = 'damage_compensation';

    /**
     * Get the Indonesian display label for this booking charge type.
     */
    public function label(): string
    {
        return match ($this) {
            self::LateFee => 'Denda Keterlambatan',
            self::DamageCompensation => 'Ganti Rugi Kerusakan',
        };
    }

    /**
     * Map this charge type to its corresponding financial record income category.
     */
    public function financialCategory(): FinancialRecordCategory
    {
        return match ($this) {
            self::LateFee => FinancialRecordCategory::LateFee,
            self::DamageCompensation => FinancialRecordCategory::DamageCompensation,
        };
    }

    /**
     * Get value-label options for select controls.
     *
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            static fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
            ],
            self::cases(),
        );
    }
}
