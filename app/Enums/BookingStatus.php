<?php

namespace App\Enums;

enum BookingStatus: string
{
    case Pending = 'pending';
    case Accepted = 'accepted';
    case Active = 'active';
    case Returned = 'returned';
    case Cancelled = 'cancelled';
    case CancelRequested = 'cancel_requested';
    case Rejected = 'rejected';
    case Expired = 'expired';

    /**
     * Get the Indonesian display label for this booking status.
     */
    public function label(): string
    {
        return match ($this) {
            self::Pending => 'Menunggu Konfirmasi',
            self::Accepted => 'Diterima',
            self::Active => 'Sedang Disewa',
            self::Returned => 'Dikembalikan',
            self::Cancelled => 'Dibatalkan',
            self::CancelRequested => 'Pengajuan Batal',
            self::Rejected => 'Ditolak',
            self::Expired => 'Kedaluwarsa',
        };
    }

    /**
     * Determine whether bookings with this status lock equipment availability (BR-01, BR-02).
     */
    public function locksAvailability(): bool
    {
        return in_array($this, self::lockingStatuses(), true);
    }

    /**
     * Get all booking statuses that currently lock equipment stock.
     *
     * @return list<self>
     */
    public static function lockingStatuses(): array
    {
        return [
            self::Pending,
            self::Accepted,
            self::Active,
            self::CancelRequested,
        ];
    }

    /**
     * Get the string values of all booking statuses that lock equipment stock.
     *
     * @return list<string>
     */
    public static function lockingValues(): array
    {
        return array_map(
            static fn (self $status): string => $status->value,
            self::lockingStatuses(),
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
            static fn (self $status): array => [
                'value' => $status->value,
                'label' => $status->label(),
            ],
            self::cases(),
        );
    }
}
