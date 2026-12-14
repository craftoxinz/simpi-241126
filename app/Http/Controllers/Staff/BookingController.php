<?php

namespace App\Http\Controllers\Staff;

use App\Enums\BookingChargeType;
use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\CollateralStatus;
use App\Enums\UnitEventType;
use App\Http\Controllers\Controller;
use App\Models\Booking;
use App\Models\BookingCharge;
use App\Models\BookingItem;
use App\Models\CancellationRequest;
use App\Models\Collateral;
use App\Models\DownPayment;
use App\Models\UnitEvent;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\Request;
use Illuminate\Pagination\LengthAwarePaginator;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class BookingController extends Controller
{
    /**
     * Map UI filter keys to matching booking status values.
     *
     * @var array<string, list<string>>
     */
    private const array STATUS_FILTER_MAP = [
        'needs_action' => [
            BookingStatus::Pending->value,
            BookingStatus::CancelRequested->value,
        ],
        'ongoing' => [
            BookingStatus::Accepted->value,
            BookingStatus::Active->value,
        ],
        'pending' => [BookingStatus::Pending->value],
        'cancel_requested' => [BookingStatus::CancelRequested->value],
        'accepted' => [BookingStatus::Accepted->value],
        'active' => [BookingStatus::Active->value],
        'returned' => [BookingStatus::Returned->value],
        'closed' => [
            BookingStatus::Cancelled->value,
            BookingStatus::Rejected->value,
            BookingStatus::Expired->value,
        ],
    ];

    /**
     * Display all customer bookings for cashier, owner/manager, and admin (FR-05.1, FR-05.3).
     */
    public function index(Request $request): Response
    {
        Gate::authorize('viewAny', Booking::class);

        $statusFilter = $request->string('status')->trim()->value();

        if ($statusFilter === '' || ($statusFilter !== 'overdue' && ! array_key_exists($statusFilter, self::STATUS_FILTER_MAP))) {
            $statusFilter = 'all';
        }

        $search = $request->string('search')->trim()->value();
        $filterStatuses = self::STATUS_FILTER_MAP[$statusFilter] ?? null;

        return Inertia::render('staff/bookings/index', [
            'bookings' => fn (): LengthAwarePaginator => $this->paginatedBookings($statusFilter, $filterStatuses, $search),
            'filters' => [
                'status' => $statusFilter,
                'search' => $search,
            ],
            'statusCounts' => fn (): array => $this->statusCounts(),
        ]);
    }

    /**
     * Display the operational detail page for a single booking.
     */
    public function show(Booking $booking): Response
    {
        Gate::authorize('manage', $booking);

        $booking->load([
            'user:id,name,email,phone_number',
            'decidedBy:id,name',
            'settledBy:id,name',
            'items.equipment' => static fn ($query) => $query->withTrashed()->select(['id', 'name', 'slug', 'category_id']),
            'items.equipment.category:id,name',
            'items.equipment.primaryPhoto:id,equipment_id,path',
            'downPayment.confirmedBy:id,name',
            'collateral.receivedBy:id,name',
            'collateral.returnedBy:id,name',
            'charges' => static fn ($query) => $query->with(['equipmentUnit:id,unit_code', 'createdBy:id,name'])->orderBy('id'),
            'cancellationRequests' => static fn ($query) => $query->with('decidedBy:id,name')->latest('id'),
            'unitEvents' => static fn ($query) => $query
                ->whereIn('type', [UnitEventType::Handover->value, UnitEventType::Return->value])
                ->with(['equipmentUnit:id,equipment_id,unit_code,status,unit_condition', 'staff:id,name'])
                ->orderBy('id'),
        ]);

        $downPayment = $booking->downPayment;
        $collateral = $booking->collateral;
        $durationDays = $booking->durationDays();
        $totalPrice = (float) $booking->total_price;
        $downPaymentAmount = $downPayment instanceof DownPayment
            ? (float) $downPayment->amount
            : round($totalPrice * Booking::DOWN_PAYMENT_RATE, 2);

        $latestCancellationRequest = $booking->cancellationRequests->first();
        $isExpired = $booking->status === BookingStatus::Pending && $booking->expires_at->isPast();
        $isOverdue = $booking->status === BookingStatus::Active && $booking->end_date->isBefore(today());

        $handoverEvents = $booking->unitEvents->where('type', UnitEventType::Handover);
        $returnEvents = $booking->unitEvents->where('type', UnitEventType::Return);
        $chargesTotal = round((float) $booking->charges->sum('amount'), 2);
        $unpaidChargesTotal = round((float) $booking->charges->whereNull('paid_at')->sum('amount'), 2);
        $hasUnpaidCharges = $booking->charges->contains(static fn (BookingCharge $charge): bool => ! $charge->isPaid());
        $referenceDate = $booking->returned_at !== null ? $booking->returned_at->copy()->startOfDay() : today();
        $lateDays = $referenceDate->isAfter($booking->end_date)
            ? (int) $booking->end_date->diffInDays($referenceDate)
            : 0;

        return Inertia::render('staff/bookings/show', [
            'booking' => [
                'id' => $booking->id,
                'invoice_no' => $booking->invoice_no,
                'start_date' => $booking->start_date->toDateString(),
                'end_date' => $booking->end_date->toDateString(),
                'duration_days' => $durationDays,
                'total_price' => $totalPrice,
                'remaining_balance' => round(max(0, $totalPrice - $downPaymentAmount), 2),
                'status' => $booking->status->value,
                'status_label' => $booking->status->label(),
                'payment_status' => $booking->payment_status->value,
                'payment_status_label' => $booking->payment_status->label(),
                'expires_at' => $booking->expires_at->toIso8601String(),
                'is_expired' => $isExpired,
                'is_overdue' => $isOverdue,
                'late_days' => $lateDays,
                'charges_total' => $chargesTotal,
                'unpaid_charges_total' => $unpaidChargesTotal,
                'created_at' => $booking->created_at?->toIso8601String(),
                'decided_at' => $booking->decided_at?->toIso8601String(),
                'decided_by_name' => $booking->decidedBy?->name,
                'rejection_reason' => $booking->rejection_reason,
                'handed_over_at' => $booking->handed_over_at?->toIso8601String(),
                'returned_at' => $booking->returned_at?->toIso8601String(),
                'settled_at' => $booking->settled_at?->toIso8601String(),
                'settled_by_name' => $booking->settledBy?->name,
                'notes' => $booking->notes,
                'customer' => [
                    'id' => $booking->user->id,
                    'name' => $booking->user->name,
                    'email' => $booking->user->email,
                    'phone_number' => $booking->user->phone_number,
                ],
                'items' => $booking->items->map(static function (BookingItem $item) use ($durationDays, $handoverEvents, $returnEvents): array {
                    $unitPrice = (float) $item->price_per_day;

                    return [
                        'id' => $item->id,
                        'equipment_id' => $item->equipment_id,
                        'name' => $item->equipment->name,
                        'category_name' => $item->equipment->category->name,
                        'primary_photo_url' => $item->equipment->primaryPhoto?->url(),
                        'quantity' => $item->quantity,
                        'handed_over_count' => $handoverEvents->where('booking_item_id', $item->id)->count(),
                        'returned_count' => $returnEvents->where('booking_item_id', $item->id)->count(),
                        'unit_price' => $unitPrice,
                        'subtotal' => round($unitPrice * $item->quantity * $durationDays, 2),
                    ];
                })->values()->all(),
                'collateral' => $collateral instanceof Collateral ? [
                    'id' => $collateral->id,
                    'type' => $collateral->type->value,
                    'type_label' => $collateral->type->label(),
                    'status' => $collateral->status->value,
                    'status_label' => $collateral->status->label(),
                    'received_at' => $collateral->received_at->toIso8601String(),
                    'received_by_name' => $collateral->receivedBy->name,
                    'returned_at' => $collateral->returned_at?->toIso8601String(),
                    'returned_by_name' => $collateral->returnedBy?->name,
                ] : null,
                'unit_fulfillments' => $handoverEvents->map(static function (UnitEvent $handover) use ($returnEvents): array {
                    $returnEvent = $returnEvents->first(
                        static fn (UnitEvent $event): bool => $event->equipment_unit_id === $handover->equipment_unit_id
                            && $event->id > $handover->id,
                    );

                    return [
                        'unit_id' => $handover->equipment_unit_id,
                        'unit_code' => $handover->equipmentUnit->unit_code,
                        'handed_over_at' => $handover->created_at->toIso8601String(),
                        'handed_over_by_name' => $handover->staff->name,
                        'returned_at' => $returnEvent?->created_at->toIso8601String(),
                        'returned_by_name' => $returnEvent?->staff->name,
                        'return_condition_label' => $returnEvent?->unit_condition?->label(),
                    ];
                })->values()->all(),
                'charges' => $booking->charges->map(static fn (BookingCharge $charge): array => [
                    'id' => $charge->id,
                    'type' => $charge->type->value,
                    'type_label' => $charge->type->label(),
                    'amount' => (float) $charge->amount,
                    'description' => $charge->description,
                    'unit_code' => $charge->equipmentUnit?->unit_code,
                    'is_paid' => $charge->isPaid(),
                    'paid_at' => $charge->paid_at?->toIso8601String(),
                    'created_by_name' => $charge->createdBy->name,
                ])->values()->all(),
                'down_payment' => $downPayment === null ? null : [
                    'id' => $downPayment->id,
                    'amount' => (float) $downPayment->amount,
                    'status' => $downPayment->status->value,
                    'status_label' => $downPayment->status->label(),
                    'proof_url' => is_string($downPayment->proof_path) && $downPayment->proof_path !== ''
                        ? route('bookings.down-payment-proof', $booking)
                        : null,
                    'is_pdf_proof' => is_string($downPayment->proof_path)
                        && str_ends_with(strtolower($downPayment->proof_path), '.pdf'),
                    'proof_uploaded_at' => $downPayment->proof_uploaded_at?->toIso8601String(),
                    'confirmed_at' => $downPayment->confirmed_at?->toIso8601String(),
                    'confirmed_by_name' => $downPayment->confirmedBy?->name,
                    'refunded_at' => $downPayment->refunded_at?->toIso8601String(),
                ],
                'latest_cancellation_request' => $latestCancellationRequest instanceof CancellationRequest ? [
                    'id' => $latestCancellationRequest->id,
                    'reason' => $latestCancellationRequest->reason,
                    'previous_status' => $latestCancellationRequest->previous_status->value,
                    'previous_status_label' => $latestCancellationRequest->previous_status->label(),
                    'status' => $latestCancellationRequest->status->value,
                    'status_label' => $latestCancellationRequest->status->label(),
                    'decision_note' => $latestCancellationRequest->decision_note,
                    'decided_at' => $latestCancellationRequest->decided_at?->toIso8601String(),
                    'decided_by_name' => $latestCancellationRequest->decidedBy?->name,
                    'created_at' => $latestCancellationRequest->created_at?->toIso8601String(),
                ] : null,
                'can_decide' => $booking->status === BookingStatus::Pending && ! $isExpired,
                'can_decide_cancellation' => $booking->status === BookingStatus::CancelRequested
                    && $latestCancellationRequest instanceof CancellationRequest,
                'can_record_collateral_received' => $booking->status === BookingStatus::Accepted && ! $collateral instanceof Collateral,
                'can_record_collateral_returned' => $booking->status === BookingStatus::Returned
                    && $booking->payment_status === BookingPaymentStatus::Settled
                    && $collateral instanceof Collateral
                    && $collateral->status === CollateralStatus::Received
                    && ! $hasUnpaidCharges,
                'can_scan_handover' => in_array($booking->status, [BookingStatus::Accepted, BookingStatus::Active], true)
                    && $collateral instanceof Collateral
                    && $collateral->status === CollateralStatus::Received
                    && $handoverEvents->count() < $booking->items->sum('quantity'),
                'can_scan_return' => $booking->status === BookingStatus::Active
                    && $returnEvents->count() < $handoverEvents->count(),
                'can_add_charge' => in_array($booking->status, [BookingStatus::Active, BookingStatus::Returned], true),
                'can_settle' => $booking->status === BookingStatus::Returned
                    && $booking->payment_status === BookingPaymentStatus::Unsettled,
            ],
            'chargeTypeOptions' => BookingChargeType::options(),
        ]);
    }

    /**
     * Fetch paginated bookings for the staff bookings table.
     *
     * @param  list<string>|null  $filterStatuses
     * @return LengthAwarePaginator<int, array<string, mixed>>
     */
    private function paginatedBookings(string $statusFilter, ?array $filterStatuses, string $search): LengthAwarePaginator
    {
        return Booking::query()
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
                'user:id,name,phone_number',
                'downPayment:id,booking_id,amount,status,proof_path',
            ])
            ->when(
                $statusFilter === 'overdue',
                static fn (Builder $query): Builder => $query
                    ->where('status', BookingStatus::Active->value)
                    ->whereDate('end_date', '<', today()->toDateString()),
                static fn (Builder $query): Builder => $query->when(
                    $filterStatuses !== null,
                    static fn (Builder $nested): Builder => $nested->whereIn('status', $filterStatuses),
                ),
            )
            ->when(
                $search !== '',
                static function (Builder $query) use ($search): void {
                    $query->where(function (Builder $nested) use ($search): void {
                        $nested->where('invoice_no', 'like', "%{$search}%")
                            ->orWhereHas('user', static function (Builder $userQuery) use ($search): void {
                                $userQuery->where('name', 'like', "%{$search}%")
                                    ->orWhere('phone_number', 'like', "%{$search}%");
                            });
                    });
                },
            )
            ->latest('created_at')
            ->latest('id')
            ->paginate(15)
            ->withQueryString()
            ->through(static function (Booking $booking): array {
                $downPayment = $booking->downPayment;

                return [
                    'id' => $booking->id,
                    'invoice_no' => $booking->invoice_no,
                    'customer_name' => $booking->user->name,
                    'customer_phone' => $booking->user->phone_number,
                    'start_date' => $booking->start_date->toDateString(),
                    'end_date' => $booking->end_date->toDateString(),
                    'duration_days' => $booking->durationDays(),
                    'total_price' => (float) $booking->total_price,
                    'status' => $booking->status->value,
                    'status_label' => $booking->status->label(),
                    'payment_status' => $booking->payment_status->value,
                    'payment_status_label' => $booking->payment_status->label(),
                    'is_overdue' => $booking->status === BookingStatus::Active && $booking->end_date->isBefore(today()),
                    'created_at' => $booking->created_at?->toIso8601String(),
                    'items_count' => (int) ($booking->items_count ?? 0),
                    'total_units' => (int) ($booking->items_sum_quantity ?? 0),
                    'down_payment' => $downPayment === null ? null : [
                        'amount' => (float) $downPayment->amount,
                        'status' => $downPayment->status->value,
                        'status_label' => $downPayment->status->label(),
                        'has_proof' => is_string($downPayment->proof_path) && $downPayment->proof_path !== '',
                    ],
                ];
            });
    }

    /**
     * Compute booking counts per UI status tab across all bookings.
     *
     * @return array<string, int>
     */
    private function statusCounts(): array
    {
        $rawCounts = Booking::query()
            ->toBase()
            ->select('status')
            ->selectRaw('COUNT(*) as total')
            ->groupBy('status')
            ->pluck('total', 'status')
            ->map(static fn (mixed $count): int => (int) $count)
            ->all();

        $overdueCount = Booking::query()
            ->where('status', BookingStatus::Active->value)
            ->whereDate('end_date', '<', today()->toDateString())
            ->count();

        $pendingCount = $rawCounts[BookingStatus::Pending->value] ?? 0;
        $cancelRequestedCount = $rawCounts[BookingStatus::CancelRequested->value] ?? 0;
        $acceptedCount = $rawCounts[BookingStatus::Accepted->value] ?? 0;
        $activeCount = $rawCounts[BookingStatus::Active->value] ?? 0;

        return [
            'all' => array_sum($rawCounts),
            'needs_action' => $pendingCount + $cancelRequestedCount,
            'ongoing' => $acceptedCount + $activeCount,
            'pending' => $pendingCount,
            'cancel_requested' => $cancelRequestedCount,
            'accepted' => $acceptedCount,
            'active' => $activeCount,
            'overdue' => $overdueCount,
            'returned' => $rawCounts[BookingStatus::Returned->value] ?? 0,
            'closed' => ($rawCounts[BookingStatus::Cancelled->value] ?? 0)
                + ($rawCounts[BookingStatus::Rejected->value] ?? 0)
                + ($rawCounts[BookingStatus::Expired->value] ?? 0),
        ];
    }
}
