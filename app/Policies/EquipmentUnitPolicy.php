<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\EquipmentUnit;
use App\Models\User;

class EquipmentUnitPolicy
{
    /**
     * Determine whether the user can view the global list of physical units.
     */
    public function viewAny(User $user): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can view a specific physical unit and its QR-Code.
     */
    public function view(User $user, EquipmentUnit $equipmentUnit): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can create a physical unit.
     */
    public function create(User $user): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can update the physical unit.
     */
    public function update(User $user, EquipmentUnit $equipmentUnit): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can delete the physical unit.
     */
    public function delete(User $user, EquipmentUnit $equipmentUnit): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can view and record unit purchase price (FR-13.9).
     */
    public function managePurchasePrice(User $user): bool
    {
        return $user->role === UserRole::OwnerManager;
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
