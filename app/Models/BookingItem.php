<?php

namespace App\Models;

use Carbon\CarbonInterface;
use Database\Factories\BookingItemFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

/**
 * @property int $id
 * @property int $booking_id
 * @property int $equipment_id
 * @property int $quantity
 * @property string $price_per_day
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Booking $booking
 * @property-read Equipment $equipment
 * @property-read Collection<int, UnitEvent> $unitEvents
 * @property-read Review|null $review
 */
#[Fillable([
    'booking_id',
    'equipment_id',
    'quantity',
    'price_per_day',
])]
class BookingItem extends Model
{
    /** @use HasFactory<BookingItemFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'quantity' => 'integer',
            'price_per_day' => 'decimal:2',
        ];
    }

    /**
     * Get the booking that owns this item.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the equipment model reserved by this booking item.
     *
     * @return BelongsTo<Equipment, $this>
     */
    public function equipment(): BelongsTo
    {
        return $this->belongsTo(Equipment::class);
    }

    /**
     * Get the physical unit handover/return events fulfilling this booking item.
     *
     * @return HasMany<UnitEvent, $this>
     */
    public function unitEvents(): HasMany
    {
        return $this->hasMany(UnitEvent::class);
    }

    /**
     * Get the single customer review submitted for this booking item, if any (BR-15).
     *
     * @return HasOne<Review, $this>
     */
    public function review(): HasOne
    {
        return $this->hasOne(Review::class);
    }
}
