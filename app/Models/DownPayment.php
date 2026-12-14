<?php

namespace App\Models;

use App\Enums\DownPaymentStatus;
use Carbon\CarbonInterface;
use Database\Factories\DownPaymentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $booking_id
 * @property string $amount
 * @property DownPaymentStatus $status
 * @property string|null $proof_path
 * @property CarbonInterface|null $proof_uploaded_at
 * @property int|null $confirmed_by
 * @property CarbonInterface|null $confirmed_at
 * @property CarbonInterface|null $refunded_at
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Booking $booking
 * @property-read User|null $confirmedBy
 */
#[Fillable([
    'booking_id',
    'amount',
    'status',
    'proof_path',
    'proof_uploaded_at',
    'confirmed_by',
    'confirmed_at',
    'refunded_at',
])]
class DownPayment extends Model
{
    /** @use HasFactory<DownPaymentFactory> */
    use HasFactory;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => DownPaymentStatus::Unpaid->value,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'amount' => 'decimal:2',
            'status' => DownPaymentStatus::class,
            'proof_uploaded_at' => 'datetime',
            'confirmed_at' => 'datetime',
            'refunded_at' => 'datetime',
        ];
    }

    /**
     * Get the booking associated with this down payment.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the staff member who confirmed this down payment.
     *
     * @return BelongsTo<User, $this>
     */
    public function confirmedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'confirmed_by');
    }

    /**
     * Resolve the authorized route URL for the uploaded payment proof, if present.
     */
    public function proofUrl(?Booking $booking = null): ?string
    {
        if (! is_string($this->proof_path) || $this->proof_path === '') {
            return null;
        }

        $targetBooking = $booking ?? ($this->relationLoaded('booking') ? $this->booking : null);

        if (! $targetBooking instanceof Booking) {
            return null;
        }

        return route('bookings.down-payment-proof', $targetBooking);
    }

    /**
     * Determine whether the uploaded payment proof is a PDF document.
     */
    public function isPdfProof(): bool
    {
        if (! is_string($this->proof_path) || $this->proof_path === '') {
            return false;
        }

        return str_ends_with(strtolower($this->proof_path), '.pdf');
    }
}
