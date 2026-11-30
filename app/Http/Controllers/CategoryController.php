<?php

namespace App\Http\Controllers;

use App\Http\Requests\Category\StoreCategoryRequest;
use App\Http\Requests\Category\UpdateCategoryRequest;
use App\Models\Category;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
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

        $categories = Category::query()
            ->select(['id', 'name', 'slug', 'description', 'icon', 'created_at', 'updated_at'])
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
                'created_at' => $category->created_at?->toISOString(),
                'updated_at' => $category->updated_at?->toISOString(),
            ]);

        $startOfMonth = now()->startOfMonth();

        /** @var object{total: int|string, with_description: int|string|null, with_icon: int|string|null, complete: int|string|null, added_this_month: int|string|null}|null $statsRow */
        $statsRow = Category::query()
            ->toBase()
            ->selectRaw('COUNT(*) as total')
            ->selectRaw("SUM(CASE WHEN description IS NOT NULL AND TRIM(description) != '' THEN 1 ELSE 0 END) as with_description")
            ->selectRaw("SUM(CASE WHEN icon IS NOT NULL AND TRIM(icon) != '' THEN 1 ELSE 0 END) as with_icon")
            ->selectRaw("SUM(CASE WHEN description IS NOT NULL AND TRIM(description) != '' AND icon IS NOT NULL AND TRIM(icon) != '' THEN 1 ELSE 0 END) as complete")
            ->selectRaw('SUM(CASE WHEN created_at >= ? THEN 1 ELSE 0 END) as added_this_month', [$startOfMonth])
            ->first();

        return Inertia::render('categories/index', [
            'categories' => $categories,
            'filters' => [
                'search' => $search,
            ],
            'stats' => [
                'total' => (int) ($statsRow->total ?? 0),
                'with_description' => (int) ($statsRow->with_description ?? 0),
                'with_icon' => (int) ($statsRow->with_icon ?? 0),
                'complete' => (int) ($statsRow->complete ?? 0),
                'added_this_month' => (int) ($statsRow->added_this_month ?? 0),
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
     * Remove the specified equipment category.
     */
    public function destroy(Category $category): RedirectResponse
    {
        Gate::authorize('delete', $category);

        $category->delete();

        Inertia::flash('toast', [
            'type' => 'success',
            'message' => 'Kategori berhasil dihapus.',
        ]);

        return back();
    }
}
