<?php

namespace App\Http\Controllers\Staff;

use App\Enums\BookingStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\User;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CustomerController extends Controller
{
    /**
     * Display the customer directory with rental history aggregates (FR-11.2).
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Booking::class);

        $search = $request->string('search')->trim()->value();

        $customers = User::query()
            ->where('role', UserRole::Customer->value)
            ->select(['id', 'name', 'email', 'phone_number', 'created_at'])
            ->withCount('bookings')
            ->withCount([
                'bookings as returned_bookings_count' => static fn (Builder $query): Builder => $query->where('status', BookingStatus::Returned->value),
                'bookings as active_bookings_count' => static fn (Builder $query): Builder => $query->where('status', BookingStatus::Active->value),
            ])
            ->withSum([
                'bookings as completed_spend' => static fn (Builder $query): Builder => $query->where('status', BookingStatus::Returned->value),
            ], 'total_price')
            ->withMax('bookings', 'created_at')
            ->when(
                $search !== '',
                static function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested->where('name', 'like', "%{$search}%")
                            ->orWhere('email', 'like', "%{$search}%")
                            ->orWhere('phone_number', 'like', "%{$search}%");
                    });
                },
            )
            ->orderByDesc('bookings_count')
            ->orderBy('name')
            ->paginate(15)
            ->withQueryString()
            ->through(static fn (User $customer): array => [
                'id' => $customer->id,
                'name' => $customer->name,
                'email' => $customer->email,
                'phone_number' => $customer->phone_number,
                'created_at' => $customer->created_at?->toIso8601String(),
                'bookings_count' => (int) ($customer->bookings_count ?? 0),
                'returned_bookings_count' => (int) ($customer->returned_bookings_count ?? 0),
                'active_bookings_count' => (int) ($customer->active_bookings_count ?? 0),
                'completed_spend' => (float) ($customer->completed_spend ?? 0),
                'last_booking_at' => $customer->getAttribute('bookings_max_created_at'),
            ]);

        return Inertia::render('staff/customers/index', [
            'customers' => $customers,
            'filters' => [
                'search' => $search,
            ],
        ]);
    }

    /**
     * Display a customer's profile summary and complete booking history (FR-11.2).
     */
    public function show(User $customer): Response
    {
        Gate::authorize('viewAny', Booking::class);

        if ($customer->role !== UserRole::Customer) {
            abort(HttpResponse::HTTP_NOT_FOUND);
        }

        $bookings = $customer->bookings()
            ->select([
                'id',
                'invoice_no',
                'user_id',
                'start_date',
                'end_date',
                'total_price',
                'status',
                'payment_status',
                'created_at',
            ])
            ->withSum('items', 'quantity')
            ->latest('created_at')
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(static fn (Booking $booking): array => [
                'id' => $booking->id,
                'invoice_no' => $booking->invoice_no,
                'start_date' => $booking->start_date->toDateString(),
                'end_date' => $booking->end_date->toDateString(),
                'duration_days' => $booking->durationDays(),
                'total_units' => (int) ($booking->items_sum_quantity ?? 0),
                'total_price' => (float) $booking->total_price,
                'status' => $booking->status->value,
                'status_label' => $booking->status->label(),
                'payment_status' => $booking->payment_status->value,
                'payment_status_label' => $booking->payment_status->label(),
                'created_at' => $booking->created_at?->toIso8601String(),
            ]);

        $stats = [
            'total_bookings' => $customer->bookings()->count(),
            'returned_bookings' => $customer->bookings()->where('status', BookingStatus::Returned->value)->count(),
            'active_bookings' => $customer->bookings()->where('status', BookingStatus::Active->value)->count(),
            'completed_spend' => (float) $customer->bookings()->where('status', BookingStatus::Returned->value)->sum('total_price'),
        ];

        return Inertia::render('staff/customers/show', [
            'customer' => [
                'id' => $customer->id,
                'name' => $customer->name,
                'email' => $customer->email,
                'phone_number' => $customer->phone_number,
                'created_at' => $customer->created_at?->toIso8601String(),
            ],
            'stats' => $stats,
            'bookings' => $bookings,
        ]);
    }
}
