<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;

class UnitEventPolicy
{
    /**
     * Determine whether the user can view unit movement logs (FR-09.1).
     */
    public function viewAny(User $user): bool
    {
        return in_array($user->role, [
            UserRole::OwnerManager,
            UserRole::WarehouseStaff,
            UserRole::Cashier,
        ], true);
    }

    /**
     * Determine whether the user can record warehouse unit movements.
     */
    public function create(User $user): bool
    {
        return in_array($user->role, [
            UserRole::OwnerManager,
            UserRole::WarehouseStaff,
        ], true);
    }
}
