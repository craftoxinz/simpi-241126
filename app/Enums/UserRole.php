<?php

namespace App\Enums;

enum UserRole: string
{
    case Admin = 'admin';
    case Cashier = 'cashier';
    case WarehouseStaff = 'warehouse_staff';
    case OwnerManager = 'owner_manager';
    case Customer = 'customer';

    /**
     * Get the Indonesian display label for this role.
     */
    public function label(): string
    {
        return match ($this) {
            self::Admin => 'Admin',
            self::Cashier => 'Kasir',
            self::WarehouseStaff => 'Petugas Gudang',
            self::OwnerManager => 'Pemilik/Manager',
            self::Customer => 'Penyewa',
        };
    }

    /**
     * Determine whether this role represents a staff/management account.
     */
    public function isStaff(): bool
    {
        return $this !== self::Customer;
    }

    /**
     * Get all staff roles (excluding customer).
     *
     * @return list<self>
     */
    public static function staffRoles(): array
    {
        return [
            self::Admin,
            self::OwnerManager,
            self::Cashier,
            self::WarehouseStaff,
        ];
    }

    /**
     * Get the staff roles that an actor with the given role is allowed to manage.
     *
     * @return list<self>
     */
    public static function manageableBy(self $actorRole): array
    {
        return match ($actorRole) {
            self::Admin => self::staffRoles(),
            self::OwnerManager => [
                self::Cashier,
                self::WarehouseStaff,
            ],
            default => [],
        };
    }

    /**
     * Get the string values of staff roles manageable by the given actor role.
     *
     * @return list<string>
     */
    public static function manageableValuesBy(self $actorRole): array
    {
        return array_map(
            static fn (self $role): string => $role->value,
            self::manageableBy($actorRole),
        );
    }

    /**
     * Get the default destination path for this role after authentication.
     */
    public function homeRoute(): string
    {
        return match ($this) {
            self::Admin => route('admin.dashboard', absolute: false),
            self::WarehouseStaff => route('staff.warehouse.dashboard', absolute: false),
            self::Cashier => route('staff.cashier.dashboard', absolute: false),
            self::OwnerManager => route('staff.owner.dashboard', absolute: false),
            self::Customer => route('customer.dashboard', absolute: false),
        };
    }
}
