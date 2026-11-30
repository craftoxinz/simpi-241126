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
