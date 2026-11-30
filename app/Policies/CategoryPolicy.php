<?php

namespace App\Policies;

use App\Enums\UserRole;
use App\Models\Category;
use App\Models\User;

class CategoryPolicy
{
    /**
     * Determine whether the user can view the categories list.
     */
    public function viewAny(User $user): bool
    {
        return $this->canManageCategories($user);
    }

    /**
     * Determine whether the user can create a new category.
     */
    public function create(User $user): bool
    {
        return $this->canManageCategories($user);
    }

    /**
     * Determine whether the user can update the category.
     */
    public function update(User $user, Category $category): bool
    {
        return $this->canManageCategories($user);
    }

    /**
     * Determine whether the user can delete the category.
     */
    public function delete(User $user, Category $category): bool
    {
        return $this->canManageCategories($user);
    }

    /**
     * Determine whether the given user's role is permitted to manage categories.
     */
    protected function canManageCategories(User $user): bool
    {
        return in_array($user->role, [
            UserRole::OwnerManager,
            UserRole::WarehouseStaff,
        ], true);
    }
}
