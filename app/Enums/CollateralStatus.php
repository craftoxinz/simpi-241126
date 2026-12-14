<?php

namespace App\Enums;

enum CollateralStatus: string
{
    case Received = 'received';
    case Returned = 'returned';

    /**
     * Get the Indonesian display label for this collateral status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Received => 'Diterima',
            self::Returned => 'Dikembalikan',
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
