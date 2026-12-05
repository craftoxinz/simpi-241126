<?php

namespace App\Http\Controllers;

use App\Http\Requests\Category\DestroyCategoryRequest;
use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Models\Category;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\SoftDeletingScope;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class CategoryController extends Controller
{
    /**
     * Display the paginated, searchable list of equipment categories.
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Category::class);

        $search = $request->string('search')->trim()->value();
        $perPage = $request->integer('per_page', 10);

        if (! in_array($perPage, [10, 20, 30, 50], true)) {
            $perPage = 10;
        }

        return Inertia::render('categories/index', [
            'categories' => fn () => Category::query()
                ->select(['id', 'name', 'slug', 'description', 'icon'])
                ->withCount([
                    'equipment',
                    'equipment as archived_equipment_count' => fn (Builder $query): Builder => $query
                        ->withoutGlobalScope(SoftDeletingScope::class)
                        ->whereNotNull('deleted_at'),
                ])
                ->when($search !== '', function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested
                            ->where('name', 'like', "%{$search}%")
                            ->orWhere('slug', 'like', "%{$search}%")
                            ->orWhere('description', 'like', "%{$search}%");
                    });
                })
                ->orderBy('name')
                ->orderBy('id')
                ->paginate($perPage)
                ->withQueryString()
                ->through(fn (Category $category): array => [
                    'id' => $category->id,
                    'name' => $category->name,
                    'slug' => $category->slug,
                    'description' => $category->description,
                    'icon' => $category->icon,
                    'equipment_count' => (int) ($category->equipment_count ?? 0),
                    'archived_equipment_count' => (int) ($category->archived_equipment_count ?? 0),
                ]),
            'categoryOptions' => Inertia::optional(fn (): array => Category::query()
                ->select(['id', 'name'])
                ->orderBy('name')
                ->orderBy('id')
                ->toBase()
                ->get()
                ->map(fn (\stdClass $category): array => [
                    'id' => (int) $category->id,
                    'name' => (string) $category->name,
                ])
                ->all()),
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    /**
     * Store a newly created equipment category.
     */
    public function store(StoreCategoryRequest $request): RedirectResponse
    {
        Category::create($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori berhasil ditambahkan.',
        ]);

        return to_route('categories.index');
    }

    /**
     * Update the specified equipment category.
     */
    public function update(UpdateCategoryRequest $request, Category $category): RedirectResponse
    {
        $category->update($request->validated());

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori berhasil diperbarui.',
        ]);

        return back();
    }

    /**
     * Remove the specified equipment category, optionally reassigning its equipment first.
     */
    public function destroy(DestroyCategoryRequest $request, Category $category): RedirectResponse
    {
        $reassignedCount = 0;
        $replacementName = null;

        DB::transaction(function () use ($request, $category, &$reassignedCount, &$replacementName): void {
            $referencedCount = $category->equipment()->withTrashed()->count();

            if ($referencedCount > 0) {
                $replacementId = $request->integer('replacement_category_id');

                if ($replacementId <= 0) {
                    throw ValidationException::withMessages([
                        'replacement_category_id' => 'Pilih kategori pengganti sebelum menghapus kategori yang masih digunakan.',
                    ]);
                }

                $replacement = Category::query()->find($replacementId);

                if (! $replacement instanceof Category || $replacement->is($category)) {
                    throw ValidationException::withMessages([
                        'replacement_category_id' => 'Kategori pengganti yang dipilih tidak ditemukan.',
                    ]);
                }

                $reassignedCount = $category->equipment()
                    ->withTrashed()
                    ->update(['category_id' => $replacement->id]);
                $replacementName = $replacement->name;
            }

            $category->delete();
        });

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => $reassignedCount > 0 && $replacementName !== null
                ? "Kategori berhasil dihapus dan {$reassignedCount} alat dipindahkan ke kategori {$replacementName}."
                : 'Kategori berhasil dihapus.',
        ]);

        return back();
    }
}
