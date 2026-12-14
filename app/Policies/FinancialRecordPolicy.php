<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\FinancialRecord;
use App\Models\User;

class FinancialRecordPolicy
{
    /**
     * Determine whether the user can view the financial ledger and reports.
     */
    public function viewAny(User $user): bool
    {
        return $this->canManageFinances($user);
    }

    /**
     * Determine whether the user can create a manual financial record.
     */
    public function create(User $user): bool
    {
        return $this->canManageFinances($user);
    }

    /**
     * Determine whether the user can update a manual financial record.
     */
    public function update(User $user, FinancialRecord $financialRecord): bool
    {
        return $this->canManageFinances($user) && ! $financialRecord->is_automatic;
    }

    /**
     * Determine whether the user can delete a manual financial record.
     */
    public function delete(User $user, FinancialRecord $financialRecord): bool
    {
        return $this->canManageFinances($user) && ! $financialRecord->is_automatic;
    }

    /**
     * Determine whether the user's role is permitted to manage finances.
     */
    private function canManageFinances(User $user): bool
    {
        return in_array($user->role, [
            UserRole::Admin,
            UserRole::OwnerManager,
        ], true);
    }
}
