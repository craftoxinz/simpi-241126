<?php

namespace App\Http\Controllers;

use App\Enums\BookingStatus;
use App\Models\Equipment;
use App\Models\Review;
use App\Support\CatalogEquipmentPresenter;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class LandingController extends Controller
{
    /**
     * Render the public landing page with up to 3 top-rented/featured equipment items (FR-15.5, BR-13).
     */
    public function __invoke(Request $request): Response
    {
        $featuredEquipment = CatalogEquipmentPresenter::applyCardQuery(
            Equipment::query()->where('is_active', true),
        )
            ->withSum([
                'bookingItems as returned_rented_quantity' => static function (Builder $bookingItemQuery): void {
                    $bookingItemQuery->whereHas('booking', static function (Builder $bookingQuery): void {
                        $bookingQuery->where('status', BookingStatus::Returned->value);
                    });
                },
            ], 'quantity')
            ->withExists('photos')
            ->orderByRaw('COALESCE(returned_rented_quantity, 0) DESC')
            ->orderByDesc('photos_exists')
            ->orderByDesc('operational_units_count')
            ->orderBy('name')
            ->limit(3)
            ->get()
            ->map(static fn (Equipment $equipment): array => CatalogEquipmentPresenter::card($equipment))
            ->values()
            ->all();

        $featuredReviews = Review::query()
            ->visible()
            ->whereNotNull('comment')
            ->where('comment', '!=', '')
            ->with([
                'user:id,name',
                'equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name', 'slug']),
            ])
            ->orderByDesc('rating')
            ->latest('created_at')
            ->limit(3)
            ->get()
            ->map(static fn (Review $review): array => [
                'id' => $review->id,
                'customer_name' => $review->user->name,
                'equipment_name' => $review->equipment->name,
                'equipment_slug' => $review->equipment->slug,
                'rating' => $review->rating,
                'comment' => $review->comment,
                'created_at' => $review->created_at?->toIso8601String(),
            ])
            ->values()
            ->all();

        return Inertia::render('landing', [
            'featuredEquipment' => $featuredEquipment,
            'featuredReviews' => $featuredReviews,
        ]);
    }
}
