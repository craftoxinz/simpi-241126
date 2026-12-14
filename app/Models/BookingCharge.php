<?php

namespace App\Models;

use App\Enums\BookingChargeType;
use Carbon\CarbonInterface;
use Database\Factories\BookingChargeFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * @property int $id
 * @property int $booking_id
 * @property BookingChargeType $type
 * @property string $amount
 * @property string|null $description
 * @property int|null $equipment_unit_id
 * @property int $created_by
 * @property CarbonInterface|null $paid_at
 * @property int|null $financial_record_id
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property-read Booking $booking
 * @property-read EquipmentUnit|null $equipmentUnit
 * @property-read User $createdBy
 * @property-read FinancialRecord|null $financialRecord
 */
#[Fillable([
    'booking_id',
    'type',
    'amount',
    'description',
    'equipment_unit_id',
    'created_by',
    'paid_at',
    'financial_record_id',
])]
class BookingCharge extends Model
{
    /** @use HasFactory<BookingChargeFactory> */
    use HasFactory;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => BookingChargeType::class,
            'amount' => 'decimal:2',
            'paid_at' => 'datetime',
        ];
    }

    /**
     * Determine whether this charge has been paid and confirmed.
     */
    public function isPaid(): bool
    {
        return $this->paid_at !== null;
    }

    /**
     * Get the booking associated with this charge.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the damaged physical unit linked to this charge, if applicable.
     *
     * @return BelongsTo<EquipmentUnit, $this>
     */
    public function equipmentUnit(): BelongsTo
    {
        return $this->belongsTo(EquipmentUnit::class)->withTrashed();
    }

    /**
     * Get the staff member who recorded this charge.
     *
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Get the automatic income financial record created when this charge was paid.
     *
     * @return BelongsTo<FinancialRecord, $this>
     */
    public function financialRecord(): BelongsTo
    {
        return $this->belongsTo(FinancialRecord::class);
    }
}
