<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Equipment;
use App\Models\User;

class EquipmentPolicy
{
    /**
     * Determine whether the user can view the inventory list.
     */
    public function viewAny(User $user): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can view an equipment detail page.
     */
    public function view(User $user, Equipment $equipment): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can create a new equipment item.
     */
    public function create(User $user): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can update the equipment item.
     */
    public function update(User $user, Equipment $equipment): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can delete the equipment item.
     */
    public function delete(User $user, Equipment $equipment): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the given user's role is permitted to manage inventory.
     */
    protected function canManageInventory(User $user): bool
    {
        return in_array($user->role, [
            UserRole::OwnerManager,
            UserRole::WarehouseStaff,
        ], true);
    }
}
