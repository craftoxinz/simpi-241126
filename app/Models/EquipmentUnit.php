<?php

namespace App\Models;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use Database\Factories\EquipmentUnitFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $equipment_id
 * @property string $unit_code
 * @property EquipmentUnitStatus $status
 * @property EquipmentUnitCondition $unit_condition
 * @property string|null $purchase_price
 * @property string|null $notes
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Equipment $equipment
 * @property-read Collection<int, UnitEvent> $events
 * @property-read UnitEvent|null $latestEvent
 * @property-read Collection<int, BookingCharge> $charges
 * @property-read Collection<int, FinancialRecord> $financialRecords
 */
#[Fillable([
    'equipment_id',
    'unit_code',
    'status',
    'unit_condition',
    'purchase_price',
    'notes',
])]
class EquipmentUnit extends Model
{
    /** @use HasFactory<EquipmentUnitFactory> */
    use HasFactory, SoftDeletes;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'status' => EquipmentUnitStatus::Available->value,
        'unit_condition' => EquipmentUnitCondition::Good->value,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'status' => EquipmentUnitStatus::class,
            'unit_condition' => EquipmentUnitCondition::class,
            'purchase_price' => 'decimal:2',
        ];
    }

    /**
     * Get the equipment type that owns this physical unit.
     *
     * @return BelongsTo<Equipment, $this>
     */
    public function equipment(): BelongsTo
    {
        return $this->belongsTo(Equipment::class);
    }

    /**
     * Get the chronological movement and lifecycle events for this unit.
     *
     * @return HasMany<UnitEvent, $this>
     */
    public function events(): HasMany
    {
        return $this->hasMany(UnitEvent::class)
            ->orderByDesc('created_at')
            ->orderByDesc('id');
    }

    /**
     * Get the most recent event recorded for this unit.
     *
     * @return HasOne<UnitEvent, $this>
     */
    public function latestEvent(): HasOne
    {
        return $this->hasOne(UnitEvent::class)->latestOfMany('id');
    }

    /**
     * Get the damage compensation charges linked to this physical unit.
     *
     * @return HasMany<BookingCharge, $this>
     */
    public function charges(): HasMany
    {
        return $this->hasMany(BookingCharge::class);
    }

    /**
     * Get the financial records linked to this physical unit.
     *
     * @return HasMany<FinancialRecord, $this>
     */
    public function financialRecords(): HasMany
    {
        return $this->hasMany(FinancialRecord::class);
    }
}
