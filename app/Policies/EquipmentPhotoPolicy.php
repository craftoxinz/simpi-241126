<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\EquipmentPhoto;
use App\Models\User;

class EquipmentPhotoPolicy
{
    /**
     * Determine whether the user can upload equipment photos.
     */
    public function create(User $user): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can update or reorder equipment photos.
     */
    public function update(User $user, ?EquipmentPhoto $equipmentPhoto = null): bool
    {
        return $this->canManageInventory($user);
    }

    /**
     * Determine whether the user can delete an equipment photo.
     */
    public function delete(User $user, EquipmentPhoto $equipmentPhoto): bool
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
