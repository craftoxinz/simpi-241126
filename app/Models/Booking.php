<?php

namespace App\Models;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use Carbon\CarbonInterface;
use Database\Factories\BookingFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property string $invoice_no
 * @property int $user_id
 * @property CarbonInterface $start_date
 * @property CarbonInterface $end_date
 * @property string $total_price
 * @property BookingStatus $status
 * @property BookingPaymentStatus $payment_status
 * @property CarbonInterface $expires_at
 * @property int|null $decided_by
 * @property CarbonInterface|null $decided_at
 * @property string|null $rejection_reason
 * @property CarbonInterface|null $handed_over_at
 * @property CarbonInterface|null $returned_at
 * @property CarbonInterface|null $settled_at
 * @property int|null $settled_by
 * @property string|null $notes
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read User $user
 * @property-read User|null $decidedBy
 * @property-read User|null $settledBy
 * @property-read Collection<int, BookingItem> $items
 * @property-read DownPayment|null $downPayment
 * @property-read Collection<int, CancellationRequest> $cancellationRequests
 * @property-read Collection<int, UnitEvent> $unitEvents
 */
#[Fillable([
    'invoice_no',
    'user_id',
    'start_date',
    'end_date',
    'total_price',
    'status',
    'payment_status',
    'expires_at',
    'decided_by',
    'decided_at',
    'rejection_reason',
    'handed_over_at',
    'returned_at',
    'settled_at',
    'settled_by',
    'notes',
])]
class Booking extends Model
{
    /** @use HasFactory<BookingFactory> */
    use HasFactory;

    public const int SELF_CANCEL_WINDOW_HOURS = 6;

    public const int EXPIRATION_HOURS = 168;

    public const float DOWN_PAYMENT_RATE = 0.5;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => BookingStatus::Pending->value,
        'payment_status' => BookingPaymentStatus::Unsettled->value,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'start_date' => 'date',
            'end_date' => 'date',
            'total_price' => 'decimal:2',
            'status' => BookingStatus::class,
            'payment_status' => BookingPaymentStatus::class,
            'expires_at' => 'datetime',
            'decided_at' => 'datetime',
            'handed_over_at' => 'datetime',
            'returned_at' => 'datetime',
            'settled_at' => 'datetime',
        ];
    }

    /**
     * Scope bookings whose status currently locks equipment availability (BR-01, BR-02).
     *
     * @param  Builder<Booking>  $query
     */
    #[Scope]
    protected function lockingAvailability(Builder $query): void
    {
        $query->whereIn('status', BookingStatus::lockingValues());
    }

    /**
     * Get the customer who placed this booking.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * Get the staff member who accepted or rejected this booking.
     *
     * @return BelongsTo<User, $this>
     */
    public function decidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }

    /**
     * Get the staff member who confirmed final payment settlement.
     *
     * @return BelongsTo<User, $this>
     */
    public function settledBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'settled_by');
    }

    /**
     * Get the equipment items reserved in this booking.
     *
     * @return HasMany<BookingItem, $this>
     */
    public function items(): HasMany
    {
        return $this->hasMany(BookingItem::class);
    }

    /**
     * Get the down payment record associated with this booking.
     *
     * @return HasOne<DownPayment, $this>
     */
    public function downPayment(): HasOne
    {
        return $this->hasOne(DownPayment::class);
    }

    /**
     * Get the cancellation requests submitted for this booking.
     *
     * @return HasMany<CancellationRequest, $this>
     */
    public function cancellationRequests(): HasMany
    {
        return $this->hasMany(CancellationRequest::class);
    }

    /**
     * Get the physical unit handover and return events recorded for this booking.
     *
     * @return HasMany<UnitEvent, $this>
     */
    public function unitEvents(): HasMany
    {
        return $this->hasMany(UnitEvent::class);
    }

    /**
     * Calculate rental duration in days using hotel/rental night-count semantics (end_date - start_date).
     */
    public function durationDays(): int
    {
        return max(1, (int) $this->start_date->diffInDays($this->end_date));
    }

    /**
     * Determine whether this booking currently locks equipment stock.
     */
    public function locksAvailability(): bool
    {
        return $this->status->locksAvailability();
    }

    /**
     * Determine whether the customer can self-cancel within the 6-hour window (BR-04).
     */
    public function canSelfCancel(?CarbonInterface $at = null): bool
    {
        if (! in_array($this->status, [BookingStatus::Pending, BookingStatus::Accepted], true)) {
            return false;
        }

        if ($this->created_at === null) {
            return false;
        }

        $now = $at ?? now();

        return $now->lessThanOrEqualTo($this->created_at->copy()->addHours(self::SELF_CANCEL_WINDOW_HOURS));
    }

    /**
     * Determine whether the customer must submit a cancellation request instead of self-cancelling (BR-04).
     */
    public function canRequestCancellation(?CarbonInterface $at = null): bool
    {
        if (! in_array($this->status, [BookingStatus::Pending, BookingStatus::Accepted], true)) {
            return false;
        }

        return ! $this->canSelfCancel($at);
    }
}
