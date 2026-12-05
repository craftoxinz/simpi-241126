<?php

namespace App\Models;

use App\Enums\EquipmentUnitCondition;
use App\Enums\UnitEventDirection;
use App\Enums\UnitEventType;
use Database\Factories\UnitEventFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * Append-only ledger record for physical equipment unit movements and lifecycle events.
 *
 * @property int $id
 * @property int $equipment_unit_id
 * @property UnitEventType $type
 * @property UnitEventDirection $direction
 * @property EquipmentUnitCondition|null $unit_condition
 * @property string|null $notes
 * @property int $staff_id
 * @property Carbon $created_at
 * @property-read EquipmentUnit $equipmentUnit
 * @property-read User $staff
 */
#[Fillable([
    'equipment_unit_id',
    'type',
    'direction',
    'unit_condition',
    'notes',
    'staff_id',
    'created_at',
])]
class UnitEvent extends Model
{
    /** @use HasFactory<UnitEventFactory> */
    use HasFactory;

    public const ?string UPDATED_AT = null;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'type' => UnitEventType::class,
            'direction' => UnitEventDirection::class,
            'unit_condition' => EquipmentUnitCondition::class,
            'created_at' => 'datetime',
        ];
    }

    /**
     * Get the physical unit associated with this event, including soft-deleted units.
     *
     * @return BelongsTo<EquipmentUnit, $this>
     */
    public function equipmentUnit(): BelongsTo
    {
        return $this->belongsTo(EquipmentUnit::class)->withTrashed();
    }

    /**
     * Get the staff member who recorded this event.
     *
     * @return BelongsTo<User, $this>
     */
    public function staff(): BelongsTo
    {
        return $this->belongsTo(User::class, 'staff_id');
    }
}
