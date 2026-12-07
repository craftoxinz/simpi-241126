<?php

namespace App\Enums;

enum UnitEventDirection: string
{
    case In = 'in';
    case Out = 'out';
    case Status = 'status';
    case Audit = 'audit';

    /**
     * Get the Indonesian display label for this movement direction.
     */
    public function label(): string
    {
        return match ($this) {
            self::In => 'Masuk',
            self::Out => 'Keluar',
            self::Status => 'Status',
            self::Audit => 'Audit',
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
            static fn (self $direction): array => [
                'value' => $direction->value,
                'label' => $direction->label(),
            ],
            self::cases(),
        );
    }
}
