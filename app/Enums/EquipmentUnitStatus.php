<?php

namespace App\Enums;

enum EquipmentUnitStatus: string
{
    case Available = 'available';
    case Rented = 'rented';
    case Maintenance = 'maintenance';
    case Inactive = 'inactive';

    /**
     * Get the Indonesian display label for this unit status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Available => 'Tersedia',
            self::Rented => 'Disewa',
            self::Maintenance => 'Dalam Perawatan',
            self::Inactive => 'Nonaktif',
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
            static fn (self $status): array => [
                'value' => $status->value,
                'label' => $status->label(),
            ],
            self::cases(),
        );
    }
}
