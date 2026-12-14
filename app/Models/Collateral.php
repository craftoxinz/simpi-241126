<?php

namespace App\Models;

use App\Enums\CollateralStatus;
use App\Enums\CollateralType;
use Carbon\CarbonInterface;
use Database\Factories\CollateralFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $booking_id
 * @property CollateralType $type
 * @property CollateralStatus $status
 * @property CarbonInterface $received_at
 * @property int $received_by
 * @property CarbonInterface|null $returned_at
 * @property int|null $returned_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Booking $booking
 * @property-read User $receivedBy
 * @property-read User|null $returnedBy
 */
#[Fillable([
    'booking_id',
    'type',
    'status',
    'received_at',
    'received_by',
    'returned_at',
    'returned_by',
])]
class Collateral extends Model
{
    /** @use HasFactory<CollateralFactory> */
    use HasFactory;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'type' => CollateralType::Ktp->value,
        'status' => CollateralStatus::Received->value,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => CollateralType::class,
            'status' => CollateralStatus::class,
            'received_at' => 'datetime',
            'returned_at' => 'datetime',
        ];
    }

    /**
     * Get the booking associated with this collateral record.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the staff member who received this collateral.
     *
     * @return BelongsTo<User, $this>
     */
    public function receivedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'received_by');
    }

    /**
     * Get the staff member who returned this collateral to the customer.
     *
     * @return BelongsTo<User, $this>
     */
    public function returnedBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'returned_by');
    }
}
