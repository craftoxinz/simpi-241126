<?php

namespace App\Enums;

enum CollateralType: string
{
    case Ktp = 'ktp';

    /**
     * Get the Indonesian display label for this collateral type.
     */
    public function label(): string
    {
        return match ($this) {
            self::Ktp => 'KTP Asli',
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
