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
        $manageableRoleValues = UserRole::manageableValuesBy($actor->role);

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

        return Inertia::render('staff/index', [
            'staff' => fn () => User::query()
                ->select(['id', 'name', 'email', 'phone_number', 'role', 'is_active'])
                ->when(
                    $roleFilter !== '',
                    fn (Builder $query): Builder => $query->where('role', $roleFilter),
                    fn (Builder $query): Builder => $query->whereIn('role', $manageableRoleValues),
                )
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested
                            ->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%")
                            ->orWhere('phone_number', 'like', "%{$search}%");
                    });
                })
                ->when($statusFilter === 'active', fn (Builder $query): Builder => $query->where('is_active', true))
                ->when($statusFilter === 'inactive', fn (Builder $query): Builder => $query->where('is_active', false))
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
                ]),
            'filters' => [
                'search' => $search,
                'role' => $roleFilter,
                'status' => $statusFilter,
            ],
            'roleOptions' => fn (): array => array_map(
                static fn (UserRole $role): array => [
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

        /** @var User $actor */
        $actor = $request->user();

        $staff->fill([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone_number' => $validated['phone_number'] ?? null,
            'role' => $validated['role'],
        ]);

        $shouldRevokeSessions = false;

        if ($request->filled('password')) {
            $staff->password = $validated['password'];

            if (! $actor->is($staff)) {
                $staff->setRememberToken(null);
                $shouldRevokeSessions = true;
            }
        }

        if ($shouldRevokeSessions) {
            DB::transaction(function () use ($staff): void {
                $staff->save();
                $this->revokeUserSessions($staff);
            });
        } else {
            $staff->save();
        }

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

        $nextActive = ! $staff->is_active;

        DB::transaction(function () use ($staff, $nextActive): void {
            $staff->is_active = $nextActive;

            if (! $nextActive) {
                $staff->setRememberToken(null);
            }

            $staff->save();

            if (! $nextActive) {
                $this->revokeUserSessions($staff);
            }
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $staff->is_active
                ? 'Akun staf berhasil diaktifkan kembali.'
                : 'Akun staf berhasil dinonaktifkan.',
        ]);

        return back();
    }

    /**
     * Delete all persisted database sessions belonging to the given staff account.
     */
    private function revokeUserSessions(User $staff): void
    {
        if (config('session.driver') === 'database') {
            DB::table((string) config('session.table', 'sessions'))
                ->where('user_id', $staff->id)
                ->delete();
        }
    }
}
