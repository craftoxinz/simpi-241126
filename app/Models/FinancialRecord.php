<?php

namespace App\Models;

use App\Enums\FinancialRecordCategory;
use App\Enums\FinancialRecordType;
use Carbon\CarbonInterface;
use Database\Factories\FinancialRecordFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;

/**
 * @property int $id
 * @property FinancialRecordType $type
 * @property FinancialRecordCategory $category
 * @property string $amount
 * @property CarbonInterface $transaction_date
 * @property string|null $description
 * @property int|null $booking_id
 * @property int|null $equipment_unit_id
 * @property bool $is_automatic
 * @property int $created_by
 * @property CarbonInterface|null $created_at
 * @property CarbonInterface|null $updated_at
 * @property CarbonInterface|null $deleted_at
 * @property-read Booking|null $booking
 * @property-read EquipmentUnit|null $equipmentUnit
 * @property-read User $createdBy
 * @property-read BookingCharge|null $bookingCharge
 */
#[Fillable([
    'type',
    'category',
    'amount',
    'transaction_date',
    'description',
    'booking_id',
    'equipment_unit_id',
    'is_automatic',
    'created_by',
])]
class FinancialRecord extends Model
{
    /** @use HasFactory<FinancialRecordFactory> */
    use HasFactory, SoftDeletes;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_automatic' => false,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => FinancialRecordType::class,
            'category' => FinancialRecordCategory::class,
            'amount' => 'decimal:2',
            'transaction_date' => 'date',
            'is_automatic' => 'boolean',
        ];
    }

    /**
     * Get the booking associated with this financial record, if any.
     *
     * @return BelongsTo<Booking, $this>
     */
    public function booking(): BelongsTo
    {
        return $this->belongsTo(Booking::class);
    }

    /**
     * Get the physical unit associated with this financial record, if any (including soft-deleted units).
     *
     * @return BelongsTo<EquipmentUnit, $this>
     */
    public function equipmentUnit(): BelongsTo
    {
        return $this->belongsTo(EquipmentUnit::class)->withTrashed();
    }

    /**
     * Get the staff member who recorded or confirmed this financial transaction.
     *
     * @return BelongsTo<User, $this>
     */
    public function createdBy(): BelongsTo
    {
        return $this->belongsTo(User::class, 'created_by');
    }

    /**
     * Get the booking charge settled by this financial record, if any.
     *
     * @return HasOne<BookingCharge, $this>
     */
    public function bookingCharge(): HasOne
    {
        return $this->hasOne(BookingCharge::class);
    }
}
