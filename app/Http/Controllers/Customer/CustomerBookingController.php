<?php

namespace App\Http\Controllers\Customer;

use App\Enums\BookingStatus;
use App\Enums\UserRole;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\User;
use App\Services\StoreSettingsService;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CustomerBookingController extends Controller
{
    /**
     * Map UI filter keys to matching booking status values.
     *
     * @var array<string, list<string>>
     */
    private const array STATUS_FILTER_MAP = [
        'pending' => [BookingStatus::Pending->value],
        'accepted' => [BookingStatus::Accepted->value],
        'active' => [BookingStatus::Active->value],
        'cancel_requested' => [BookingStatus::CancelRequested->value],
        'returned' => [BookingStatus::Returned->value],
        'closed' => [
            BookingStatus::Cancelled->value,
            BookingStatus::Rejected->value,
            BookingStatus::Expired->value,
        ],
    ];

    /**
     * Display the authenticated customer's booking history with status filters and invoice search.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $user->role !== UserRole::Customer) {
            abort(HttpResponse::HTTP_FORBIDDEN);
        }

        $statusFilter = $request->string('status')->trim()->value();

        if ($statusFilter === '' || ! array_key_exists($statusFilter, self::STATUS_FILTER_MAP)) {
            $statusFilter = 'all';
        }

        $search = $request->string('search')->trim()->value();
        $filterStatuses = self::STATUS_FILTER_MAP[$statusFilter] ?? null;

        return Inertia::render('customer/bookings/index', [
            'bookings' => fn (): LengthAwarePaginator => $this->paginatedBookings($user, $filterStatuses, $search),
            'filters' => [
                'status' => $statusFilter,
                'search' => $search,
            ],
            'statusCounts' => fn (): array => $this->statusCountsFor($user),
        ]);
    }

    /**
     * Fetch the paginated booking summaries for the customer bookings list.
     *
     * @param  list<string>|null  $filterStatuses
     * @return LengthAwarePaginator<int, mixed>
     */
    private function paginatedBookings(User $user, ?array $filterStatuses, string $search): LengthAwarePaginator
    {
        return Booking::query()
            ->where('user_id', $user->id)
            ->select([
                'id',
                'invoice_no',
                'user_id',
                'start_date',
                'end_date',
                'total_price',
                'status',
                'payment_status',
                'expires_at',
                'created_at',
            ])
            ->withCount('items')
            ->withSum('items', 'quantity')
            ->with([
                'firstItem' => static fn ($query) => $query->select([
                    'booking_items.id',
                    'booking_items.booking_id',
                    'booking_items.equipment_id',
                ]),
                'firstItem.equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name']),
                'firstItem.equipment.primaryPhoto' => static fn ($query) => $query->select([
                    'equipment_photos.id',
                    'equipment_photos.equipment_id',
                    'equipment_photos.path',
                ]),
                'downPayment:id,booking_id,amount,status,proof_path',
            ])
            ->when(
                $filterStatuses !== null,
                static fn (Builder $query): Builder => $query->whereIn('status', $filterStatuses),
            )
            ->when(
                $search !== '',
                static fn (Builder $query): Builder => $query->where('invoice_no', 'like', "%{$search}%"),
            )
            ->latest('created_at')
            ->latest('id')
            ->paginate(10)
            ->withQueryString()
            ->through(function (Booking $booking): array {
                $firstItem = $booking->firstItem;
                $downPayment = $booking->downPayment;

                return [
                    'id' => $booking->id,
                    'invoice_no' => $booking->invoice_no,
                    'start_date' => $booking->start_date->toDateString(),
                    'end_date' => $booking->end_date->toDateString(),
                    'duration_days' => $booking->durationDays(),
                    'total_price' => (float) $booking->total_price,
                    'status' => $booking->status->value,
                    'status_label' => $booking->status->label(),
                    'payment_status' => $booking->payment_status->value,
                    'payment_status_label' => $booking->payment_status->label(),
                    'expires_at' => $booking->expires_at->toIso8601String(),
                    'created_at' => $booking->created_at?->toIso8601String(),
                    'items_count' => (int) ($booking->items_count ?? 0),
                    'total_units' => (int) ($booking->items_sum_quantity ?? 0),
                    'first_item_name' => $firstItem !== null ? $firstItem->equipment->name : 'Perlengkapan Outdoor',
                    'first_item_photo_url' => $firstItem?->equipment->primaryPhoto?->url(),
                    'down_payment' => $downPayment === null ? null : [
                        'amount' => (float) $downPayment->amount,
                        'status' => $downPayment->status->value,
                        'status_label' => $downPayment->status->label(),
                        'has_proof' => is_string($downPayment->proof_path) && $downPayment->proof_path !== '',
                    ],
                    'needs_down_payment_upload' => $booking->canUploadDownPaymentProof()
                        && ($downPayment === null || $downPayment->proof_path === null),
                ];
            });
    }

    /**
     * Compute booking counts per UI status tab for the authenticated customer.
     *
     * @return array<string, int>
     */
    private function statusCountsFor(User $user): array
    {
        $rawCounts = Booking::query()
            ->where('user_id', $user->id)
            ->toBase()
            ->select('status')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(static fn (mixed $count): int => (int) $count)
            ->all();

        return [
            'all' => array_sum($rawCounts),
            'pending' => $rawCounts[BookingStatus::Pending->value] ?? 0,
            'accepted' => $rawCounts[BookingStatus::Accepted->value] ?? 0,
            'active' => $rawCounts[BookingStatus::Active->value] ?? 0,
            'cancel_requested' => $rawCounts[BookingStatus::CancelRequested->value] ?? 0,
            'returned' => $rawCounts[BookingStatus::Returned->value] ?? 0,
            'closed' => ($rawCounts[BookingStatus::Cancelled->value] ?? 0)
                + ($rawCounts[BookingStatus::Rejected->value] ?? 0)
                + ($rawCounts[BookingStatus::Expired->value] ?? 0),
        ];
    }

    /**
     * Display the digital invoice, payment instructions, DP proof upload, and cancellation controls.
     */
    public function show(Request $request, Booking $booking): Response
    {
        $user = $request->user();

        if (! $user instanceof User || $user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            abort(HttpResponse::HTTP_FORBIDDEN);
        }

        Gate::authorize('view', $booking);

        $booking->load([
            'user:id,name,email,phone_number',
            'items.equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name', 'slug', 'category_id']),
            'items.equipment.category:id,name',
            'items.equipment.primaryPhoto',
            'items.review:id,booking_item_id,rating,comment,created_at',
            'downPayment',
            'charges' => static fn ($query) => $query->with('equipmentUnit:id,unit_code')->orderBy('id'),
            'cancellationRequests' => static fn ($query) => $query->latest('id'),
        ]);

        $downPayment = $booking->downPayment;
        $durationDays = $booking->durationDays();
        $totalPrice = (float) $booking->total_price;
        $downPaymentAmount = $downPayment !== null
            ? (float) $downPayment->amount
            : round($totalPrice * Booking::DOWN_PAYMENT_RATE, 2);

        $latestCancellationRequest = $booking->cancellationRequests->first();

        return Inertia::render('customer/bookings/show', [
            'booking' => [
                'id' => $booking->id,
                'invoice_no' => $booking->invoice_no,
                'start_date' => $booking->start_date->toDateString(),
                'end_date' => $booking->end_date->toDateString(),
                'duration_days' => $durationDays,
                'total_price' => $totalPrice,
                'remaining_balance' => round(max(0, $totalPrice - $downPaymentAmount), 2),
                'charges_total' => round((float) $booking->charges->sum('amount'), 2),
                'charges' => $booking->charges->map(static fn (BookingCharge $charge): array => [
                    'id' => $charge->id,
                    'type' => $charge->type->value,
                    'type_label' => $charge->type->label(),
                    'amount' => (float) $charge->amount,
                    'description' => $charge->description,
                    'unit_code' => $charge->equipmentUnit?->unit_code,
                    'is_paid' => $charge->isPaid(),
                    'paid_at' => $charge->paid_at?->toIso8601String(),
                ])->values()->all(),
                'status' => $booking->status->value,
                'status_label' => $booking->status->label(),
                'payment_status' => $booking->payment_status->value,
                'payment_status_label' => $booking->payment_status->label(),
                'expires_at' => $booking->expires_at->toIso8601String(),
                'is_expired' => $booking->expires_at->isPast(),
                'created_at' => $booking->created_at?->toIso8601String(),
                'decided_at' => $booking->decided_at?->toIso8601String(),
                'rejection_reason' => $booking->rejection_reason,
                'handed_over_at' => $booking->handed_over_at?->toIso8601String(),
                'returned_at' => $booking->returned_at?->toIso8601String(),
                'settled_at' => $booking->settled_at?->toIso8601String(),
                'notes' => $booking->notes,
                'self_cancel_deadline' => $booking->selfCancelDeadline()?->toIso8601String(),
                'customer' => [
                    'name' => $booking->user->name,
                    'email' => $booking->user->email,
                    'phone_number' => $booking->user->phone_number,
                ],
                'items' => $booking->items->map(static function (BookingItem $item) use ($durationDays, $booking): array {
                    $unitPrice = (float) $item->price_per_day;
                    $review = $item->review;

                    return [
                        'id' => $item->id,
                        'equipment_id' => $item->equipment_id,
                        'slug' => $item->equipment->slug,
                        'name' => $item->equipment->name,
                        'category_name' => $item->equipment->category->name,
                        'primary_photo_url' => $item->equipment->primaryPhoto?->url(),
                        'quantity' => $item->quantity,
                        'unit_price' => $unitPrice,
                        'subtotal' => round($unitPrice * $item->quantity * $durationDays, 2),
                        'can_review' => $booking->status === BookingStatus::Returned && $review === null,
                        'review' => $review === null ? null : [
                            'id' => $review->id,
                            'rating' => $review->rating,
                            'comment' => $review->comment,
                            'created_at' => $review->created_at?->toIso8601String(),
                        ],
                    ];
                })->values()->all(),
                'down_payment' => $downPayment === null ? null : [
                    'id' => $downPayment->id,
                    'amount' => $downPaymentAmount,
                    'status' => $downPayment->status->value,
                    'status_label' => $downPayment->status->label(),
                    'proof_url' => $downPayment->proofUrl($booking),
                    'is_pdf_proof' => $downPayment->isPdfProof(),
                    'proof_uploaded_at' => $downPayment->proof_uploaded_at?->toIso8601String(),
                    'confirmed_at' => $downPayment->confirmed_at?->toIso8601String(),
                    'refunded_at' => $downPayment->refunded_at?->toIso8601String(),
                ],
                'latest_cancellation_request' => ! $latestCancellationRequest instanceof CancellationRequest ? null : [
                    'id' => $latestCancellationRequest->id,
                    'reason' => $latestCancellationRequest->reason,
                    'previous_status' => $latestCancellationRequest->previous_status->value,
                    'previous_status_label' => $latestCancellationRequest->previous_status->label(),
                    'status' => $latestCancellationRequest->status->value,
                    'status_label' => $latestCancellationRequest->status->label(),
                    'decision_note' => $latestCancellationRequest->decision_note,
                    'decided_at' => $latestCancellationRequest->decided_at?->toIso8601String(),
                    'created_at' => $latestCancellationRequest->created_at?->toIso8601String(),
                ],
            ],
            'capabilities' => [
                'can_upload_down_payment_proof' => $user->can('uploadDownPaymentProof', $booking),
                'can_self_cancel' => $user->can('selfCancel', $booking),
                'can_request_cancellation' => $user->can('requestCancellation', $booking),
            ],
            'rental' => app(StoreSettingsService::class)->rentalConfig(),
        ]);
    }
}
