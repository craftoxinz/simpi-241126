<?php

namespace App\Enums;

enum UnitEventType: string
{
    case StockIn = 'stock_in';
    case MaintenanceOut = 'maintenance_out';
    case MaintenanceIn = 'maintenance_in';
    case Deactivated = 'deactivated';
    case Reactivated = 'reactivated';
    case Retired = 'retired';
    case ConditionUpdated = 'condition_updated';
    case Handover = 'handover';
    case Return = 'return';

    /**
     * Get the Indonesian display label for this unit event type.
     */
    public function label(): string
    {
        return match ($this) {
            self::StockIn => 'Unit Baru Masuk',
            self::MaintenanceOut => 'Keluar Perawatan',
            self::MaintenanceIn => 'Selesai Perawatan',
            self::Deactivated => 'Dinonaktifkan',
            self::Reactivated => 'Diaktifkan Kembali',
            self::Retired => 'Unit Diarsipkan',
            self::ConditionUpdated => 'Pembaruan Kondisi',
            self::Handover => 'Serah Terima Sewa',
            self::Return => 'Pengembalian Sewa',
        };
    }

    /**
     * Get the movement direction associated with this event type.
     */
    public function direction(): UnitEventDirection
    {
        return match ($this) {
            self::StockIn, self::MaintenanceIn, self::Return => UnitEventDirection::In,
            self::MaintenanceOut, self::Retired, self::Handover => UnitEventDirection::Out,
            self::Deactivated, self::Reactivated => UnitEventDirection::Status,
            self::ConditionUpdated => UnitEventDirection::Audit,
        };
    }

    /**
     * Get the list of quick warehouse action types permitted via manual movement endpoint.
     *
     * @return list<self>
     */
    public static function manualActions(): array
    {
        return [
            self::MaintenanceOut,
            self::MaintenanceIn,
            self::Deactivated,
            self::Reactivated,
        ];
    }

    /**
     * Get value-label options for select controls.
     *
     * @return list<array{value: string, label: string, direction: string}>
     */
    public static function options(): array
    {
        return array_map(
            static fn (self $type): array => [
                'value' => $type->value,
                'label' => $type->label(),
                'direction' => $type->direction()->value,
            ],
            self::cases(),
        );
    }
}
