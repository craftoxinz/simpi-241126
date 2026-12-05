<?php

namespace App\Enums;

enum EquipmentUnitCondition: string
{
    case Good = 'good';
    case MinorDamage = 'minor_damage';
    case MajorDamage = 'major_damage';

    /**
     * Get the Indonesian display label for this unit condition.
     */
    public function label(): string
    {
        return match ($this) {
            self::Good => 'Baik',
            self::MinorDamage => 'Rusak Ringan',
            self::MajorDamage => 'Rusak Berat',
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
            static fn (self $condition): array => [
                'value' => $condition->value,
                'label' => $condition->label(),
            ],
            self::cases(),
        );
    }
}
