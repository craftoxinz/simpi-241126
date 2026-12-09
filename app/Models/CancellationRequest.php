<?php

namespace App\Models;

use App\Enums\BookingStatus;
use App\Enums\CancellationRequestStatus;
use Carbon\CarbonInterface;
use Database\Factories\CancellationRequestFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $booking_id
 * @property string $reason
 * @property BookingStatus $previous_status
 * @property CancellationRequestStatus $status
 * @property int|null $decided_by
 * @property CarbonInterface|null $decided_at
 * @property string|null $decision_note
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Booking $booking
 * @property-read User|null $decidedBy
 */
#[Fillable([
    'booking_id',
    'reason',
    'previous_status',
    'status',
    'decided_by',
    'decided_at',
    'decision_note',
])]
class CancellationRequest extends Model
{
    /** @use HasFactory<CancellationRequestFactory> */
    use HasFactory;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => CancellationRequestStatus::Pending->value,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'previous_status' => BookingStatus::class,
            'status' => CancellationRequestStatus::class,
            'decided_at' => 'datetime',
        ];
    }

    /**
     * Get the booking associated with this cancellation request.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the staff member who decided this cancellation request.
     *
     * @return BelongsTo<User, $this>
     */
    public function decidedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'decided_by');
    }
}
