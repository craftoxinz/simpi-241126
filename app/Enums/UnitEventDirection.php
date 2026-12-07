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
}
