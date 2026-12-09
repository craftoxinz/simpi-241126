<?php

namespace App\Enums;

enum BookingPaymentStatus: string
{
    case Unsettled = 'unsettled';
    case Settled = 'settled';

    /**
     * Get the Indonesian display label for this payment settlement status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Unsettled => 'Belum Lunas',
            self::Settled => 'Lunas',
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
