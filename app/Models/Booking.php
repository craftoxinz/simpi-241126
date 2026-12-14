<?php

namespace App\Models;

use App\Enums\BookingPaymentStatus;
use App\Enums\BookingStatus;
use App\Enums\DownPaymentStatus;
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
 * @property-read BookingItem|null $firstItem
 * @property-read int|null $items_count
 * @property-read int|string|null $items_sum_quantity
 * @property-read DownPayment|null $downPayment
 * @property-read Collateral|null $collateral
 * @property-read Collection<int, BookingCharge> $charges
 * @property-read Collection<int, FinancialRecord> $financialRecords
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
     * Get the first equipment item reserved in this booking for list summaries.
     *
     * @return HasOne<BookingItem, $this>
     */
    public function firstItem(): HasOne
    {
        return $this->hasOne(BookingItem::class)->oldestOfMany('id');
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
     * Get the collateral record (e.g. KTP) held for this booking.
     *
     * @return HasOne<Collateral, $this>
     */
    public function collateral(): HasOne
    {
        return $this->hasOne(Collateral::class);
    }

    /**
     * Get the additional charges (late fees or damage compensations) recorded for this booking.
     *
     * @return HasMany<BookingCharge, $this>
     */
    public function charges(): HasMany
    {
        return $this->hasMany(BookingCharge::class);
    }

    /**
     * Get the financial records associated with this booking.
     *
     * @return HasMany<FinancialRecord, $this>
     */
    public function financialRecords(): HasMany
    {
        return $this->hasMany(FinancialRecord::class);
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
     * Get the deadline timestamp until which the customer may self-cancel (BR-04).
     */
    public function selfCancelDeadline(): ?CarbonInterface
    {
        if ($this->created_at === null) {
            return null;
        }

        return $this->created_at->copy()->addHours(self::SELF_CANCEL_WINDOW_HOURS);
    }

    /**
     * Determine whether the customer can self-cancel within the 6-hour window (BR-04).
     */
    public function canSelfCancel(?CarbonInterface $at = null): bool
    {
        if (! in_array($this->status, [BookingStatus::Pending, BookingStatus::Accepted], true)) {
            return false;
        }

        $deadline = $this->selfCancelDeadline();

        if ($deadline === null) {
            return false;
        }

        $now = $at ?? now();

        return $now->lessThanOrEqualTo($deadline);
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

    /**
     * Determine whether the customer can currently upload or replace a down payment proof.
     */
    public function canUploadDownPaymentProof(?CarbonInterface $at = null): bool
    {
        if ($this->status !== BookingStatus::Pending) {
            return false;
        }

        $now = $at ?? now();

        if ($this->expires_at->lessThanOrEqualTo($now)) {
            return false;
        }

        $downPayment = $this->relationLoaded('downPayment')
            ? $this->downPayment
            : $this->downPayment()->first();

        if (! $downPayment instanceof DownPayment) {
            return false;
        }

        return in_array($downPayment->status, [
            DownPaymentStatus::Unpaid,
            DownPaymentStatus::PendingVerification,
        ], true);
    }
}
