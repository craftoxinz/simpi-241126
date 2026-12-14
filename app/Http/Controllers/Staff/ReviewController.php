<?php

namespace App\Http\Controllers\Staff;

use App\Http\Controllers\Controller;
use App\Models\Review;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class ReviewController extends Controller
{
    private const VISIBILITIES = ['all', 'visible', 'hidden'];

    /**
     * Display the review moderation list for Admin & Owner/Manager (FR-14.6, BR-16).
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Review::class);

        $visibility = $request->string('visibility', 'all')->toString();

        if (! in_array($visibility, self::VISIBILITIES, true)) {
            $visibility = 'all';
        }

        $ratingParam = $request->string('rating', 'all')->toString();
        $rating = in_array($ratingParam, ['1', '2', '3', '4', '5'], true) ? (int) $ratingParam : null;

        $search = trim($request->string('search')->toString());

        return Inertia::render('staff/reviews/index', [
            'reviews' => function () use ($visibility, $rating, $search) {
                $query = Review::query()
                    ->with([
                        'user:id,name',
                        'equipment' => fn ($q) => $q->withTrashed()->select('id', 'name', 'slug'),
                        'bookingItem:id,booking_id',
                        'bookingItem.booking:id,invoice_no',
                    ]);

                if ($visibility === 'visible') {
                    $query->where('is_hidden', false);
                } elseif ($visibility === 'hidden') {
                    $query->where('is_hidden', true);
                }

                if ($rating !== null) {
                    $query->where('rating', $rating);
                }

                if ($search !== '') {
                    $query->where(function (Builder $q) use ($search): void {
                        $q->where('comment', 'like', "%{$search}%")
                            ->orWhereHas('user', fn (Builder $u) => $u->where('name', 'like', "%{$search}%"))
                            ->orWhereHas('equipment', fn (Builder $e) => $e->withTrashed()->where('name', 'like', "%{$search}%"))
                            ->orWhereHas('bookingItem.booking', fn (Builder $b) => $b->where('invoice_no', 'like', "%{$search}%"));
                    });
                }

                return $query
                    ->latest()
                    ->paginate(15)
                    ->withQueryString()
                    ->through(static fn (Review $review): array => [
                        'id' => $review->id,
                        'rating' => $review->rating,
                        'comment' => $review->comment,
                        'is_hidden' => $review->is_hidden,
                        'created_at' => $review->created_at?->toIso8601String(),
                        'customer_name' => $review->user?->name ?? 'Penyewa',
                        'equipment_name' => $review->equipment?->name ?? 'Alat',
                        'equipment_slug' => $review->equipment?->slug,
                        'invoice_no' => $review->bookingItem?->booking?->invoice_no,
                    ]);
            },
            'counts' => function (): array {
                $total = Review::query()->count();
                $hidden = Review::query()->where('is_hidden', true)->count();

                return [
                    'all' => $total,
                    'visible' => $total - $hidden,
                    'hidden' => $hidden,
                ];
            },
            'filters' => [
                'visibility' => $visibility,
                'rating' => $rating !== null ? (string) $rating : 'all',
                'search' => $search,
            ],
        ]);
    }

    /**
     * Toggle review visibility (hide/unhide) and recalculate public ratings automatically (FR-14.6, BR-16).
     */
    public function toggleVisibility(Review $review): RedirectResponse
    {
        Gate::authorize('moderate', $review);

        $review->is_hidden = ! $review->is_hidden;
        $review->save();

        return back()->with('toast', [
            'type' => 'success',
            'message' => $review->is_hidden
                ? 'Ulasan disembunyikan dari halaman publik.'
                : 'Ulasan ditampilkan kembali di halaman publik.',
        ]);
    }
}
