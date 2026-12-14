<?php

namespace App\Enums;

enum FinancialRecordCategory: string
{
    case Rental = 'rental';
    case LateFee = 'late_fee';
    case DamageCompensation = 'damage_compensation';
    case Maintenance = 'maintenance';
    case EquipmentPurchase = 'equipment_purchase';
    case Operational = 'operational';
    case Other = 'other';

    /**
     * Get the Indonesian display label for this financial record category.
     */
    public function label(): string
    {
        return match ($this) {
            self::Rental => 'Sewa',
            self::LateFee => 'Denda Keterlambatan',
            self::DamageCompensation => 'Ganti Rugi Kerusakan',
            self::Maintenance => 'Perawatan / Perbaikan',
            self::EquipmentPurchase => 'Pembelian Alat',
            self::Operational => 'Operasional',
            self::Other => 'Lainnya',
        };
    }

    /**
     * Get the income categories (BR-12 + manual Other income).
     *
     * @return list<self>
     */
    public static function incomeCategories(): array
    {
        return [
            self::Rental,
            self::LateFee,
            self::DamageCompensation,
            self::Other,
        ];
    }

    /**
     * Get the expense categories defined by BR-12.
     *
     * @return list<self>
     */
    public static function expenseCategories(): array
    {
        return [
            self::Maintenance,
            self::EquipmentPurchase,
            self::Operational,
            self::Other,
        ];
    }

    /**
     * Get valid categories for a given financial record type.
     *
     * @return list<self>
     */
    public static function forType(FinancialRecordType $type): array
    {
        return match ($type) {
            FinancialRecordType::Income => self::incomeCategories(),
            FinancialRecordType::Expense => self::expenseCategories(),
        };
    }

    /**
     * Get value-label options for a specific financial record type.
     *
     * @return list<array{value: string, label: string}>
     */
    public static function optionsForType(FinancialRecordType $type): array
    {
        return array_map(
            static fn (self $category): array => [
                'value' => $category->value,
                'label' => $category->label(),
            ],
            self::forType($type),
        );
    }

    /**
     * Get value-label options for select controls.
     *
     * @return list<array{value: string, label: string}>
     */
    public static function options(): array
    {
        return array_map(
            static fn (self $category): array => [
                'value' => $category->value,
                'label' => $category->label(),
            ],
            self::cases(),
        );
    }
}
