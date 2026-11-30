<?php

namespace App\Http\Controllers;

use App\Enums\UserRole;
use App\Http\Requests\Staff\StoreStaffRequest;
use App\Http\Requests\Staff\UpdateStaffRequest;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class StaffController extends Controller
{
    /**
     * Display the paginated, filterable list of manageable staff accounts.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', User::class);

        /** @var User $actor */
        $actor = $request->user();

        $manageableRoles = UserRole::manageableBy($actor->role);
        $manageableRoleValues = array_map(
            fn (UserRole $role): string => $role->value,
            $manageableRoles,
        );

        $search = $request->string('search')->trim()->value();
        $roleFilter = $request->string('role')->trim()->value();
        $statusFilter = $request->string('status')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if (! in_array($roleFilter, $manageableRoleValues, true)) {
            $roleFilter = '';
        }

        if (! in_array($statusFilter, ['active', 'inactive'], true)) {
            $statusFilter = '';
        }

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        $staff = User::query()
            ->select(['id', 'name', 'email', 'phone_number', 'role', 'is_active', 'created_at'])
            ->whereIn('role', $manageableRoleValues)
            ->when($search !== '', function (Builder $query) use ($search): void {
                $query->where(function (Builder $nested) use ($search): void {
                    $nested
                        ->where('name', 'like', "%{$search}%")
                        ->orWhere('email', 'like', "%{$search}%")
                        ->orWhere('phone_number', 'like', "%{$search}%");
                });
            })
            ->when($roleFilter !== '', fn (Builder $query) => $query->where('role', $roleFilter))
            ->when($statusFilter === 'active', fn (Builder $query) => $query->where('is_active', true))
            ->when($statusFilter === 'inactive', fn (Builder $query) => $query->where('is_active', false))
            ->latest('id')
            ->paginate($perPage)
            ->withQueryString()
            ->through(fn (User $member): array => [
                'id' => $member->id,
                'name' => $member->name,
                'email' => $member->email,
                'phone_number' => $member->phone_number,
                'role' => $member->role->value,
                'role_label' => $member->role->label(),
                'is_active' => $member->is_active,
                'created_at' => $member->created_at?->toISOString(),
            ]);

        return Inertia::render('staff/index', [
            'staff' => $staff,
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
                'status' => $statusFilter,
            ],
            'roleOptions' => array_map(
                fn (UserRole $role): array => [
                    'value' => $role->value,
                    'label' => $role->label(),
                ],
                $manageableRoles,
            ),
        ]);
    }

    /**
     * Store a newly created staff account.
     */
    public function store(StoreStaffRequest $request): RedirectResponse
    {
        $validated = $request->validated();

        $staff = new User([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone_number' => $validated['phone_number'] ?? null,
            'role' => $validated['role'],
            'password' => $validated['password'],
            'is_active' => true,
        ]);

        $staff->forceFill([
            'email_verified_at' => now(),
        ])->save();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Akun staf berhasil ditambahkan.',
        ]);

        return to_route('staff.index');
    }

    /**
     * Update the specified staff account.
     */
    public function update(UpdateStaffRequest $request, User $staff): RedirectResponse
    {
        $validated = $request->validated();

        $staff->fill([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone_number' => $validated['phone_number'] ?? null,
            'role' => $validated['role'],
        ]);

        if ($request->filled('password')) {
            $staff->password = $validated['password'];
        }

        $staff->save();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Data akun staf berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Toggle the active status of the specified staff account.
     */
    public function toggleStatus(Request $request, User $staff): RedirectResponse
    {
        abort_unless($staff->role->isStaff(), 404);

        Gate::authorize('toggleStatus', $staff);

        /** @var User $actor */
        $actor = $request->user();

        abort_if($actor->is($staff), 403, 'Anda tidak dapat menonaktifkan akun Anda sendiri.');

        $staff->is_active = ! $staff->is_active;
        $staff->save();

        if (! $staff->is_active && config('session.driver') === 'database') {
            DB::table((string) config('session.table', 'sessions'))
                ->where('user_id', $staff->id)
                ->delete();
        }

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $staff->is_active
                ? 'Akun staf berhasil diaktifkan kembali.'
                : 'Akun staf berhasil dinonaktifkan.',
        ]);

        return back();
    }
}
