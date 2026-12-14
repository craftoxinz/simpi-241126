<?php

namespace App\Enums;

enum DownPaymentStatus: string
{
    case Unpaid = 'unpaid';
    case PendingVerification = 'pending_verification';
    case Confirmed = 'confirmed';
    case Refunded = 'refunded';
    case Forfeited = 'forfeited';

    /**
     * Get the Indonesian display label for this down payment status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Unpaid => 'Belum Dibayar',
            self::PendingVerification => 'Menunggu Verifikasi',
            self::Confirmed => 'Terkonfirmasi',
            self::Refunded => 'Dikembalikan',
            self::Forfeited => 'Hangus',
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
