<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\User;

class UserPolicy
{
    /**
     * Determine whether the user can view the staff accounts list.
     */
    public function viewAny(User $user): bool
    {
        return $user->role === UserRole::OwnerManager;
    }

    /**
     * Determine whether the user can create a new staff account.
     */
    public function create(User $user): bool
    {
        return $user->role === UserRole::OwnerManager;
    }

    /**
     * Determine whether the user can update the target staff account.
     */
    public function update(User $user, User $staff): bool
    {
        return $staff->role->isStaff()
            && in_array($staff->role, UserRole::manageableBy($user->role), true);
    }

    /**
     * Determine whether the user can activate or deactivate the target staff account.
     */
    public function toggleStatus(User $user, User $staff): bool
    {
        return $staff->role->isStaff()
            && in_array($staff->role, UserRole::manageableBy($user->role), true);
    }
}
