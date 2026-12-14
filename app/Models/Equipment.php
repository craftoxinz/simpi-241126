<?php

namespace App\Models;

use Database\Factories\EquipmentFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Table;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasManyThrough;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Database\Eloquent\SoftDeletes;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $category_id
 * @property string $name
 * @property string $slug
 * @property string|null $description
 * @property string|null $specifications
 * @property string|null $capacity
 * @property string $price_per_day
 * @property bool $is_active
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property Carbon|null $deleted_at
 * @property-read Category $category
 * @property-read Collection<int, EquipmentUnit> $units
 * @property-read Collection<int, EquipmentPhoto> $photos
 * @property-read EquipmentPhoto|null $primaryPhoto
 * @property-read Collection<int, UnitEvent> $unitEvents
 * @property-read Collection<int, BookingItem> $bookingItems
 * @property-read Collection<int, Review> $reviews
 * @property-read Collection<int, Review> $visibleReviews
 */
#[Table('equipment')]
#[Fillable([
    'category_id',
    'name',
    'slug',
    'description',
    'specifications',
    'capacity',
    'price_per_day',
    'is_active',
])]
class Equipment extends Model
{
    /** @use HasFactory<EquipmentFactory> */
    use HasFactory, SoftDeletes;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'is_active' => true,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'price_per_day' => 'decimal:2',
            'is_active' => 'boolean',
        ];
    }

    /**
     * Get the category that this equipment belongs to.
     *
     * @return BelongsTo<Category, $this>
     */
    public function category(): BelongsTo
    {
        return $this->belongsTo(Category::class);
    }

    /**
     * Get the physical units belonging to this equipment.
     *
     * @return HasMany<EquipmentUnit, $this>
     */
    public function units(): HasMany
    {
        return $this->hasMany(EquipmentUnit::class);
    }

    /**
     * Get the photos belonging to this equipment, ordered by display order.
     *
     * @return HasMany<EquipmentPhoto, $this>
     */
    public function photos(): HasMany
    {
        return $this->hasMany(EquipmentPhoto::class)
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    /**
     * Get the primary photo for catalog cards, falling back to the first ordered photo.
     *
     * @return HasOne<EquipmentPhoto, $this>
     */
    public function primaryPhoto(): HasOne
    {
        return $this->hasOne(EquipmentPhoto::class)
            ->orderByDesc('is_primary')
            ->orderBy('sort_order')
            ->orderBy('id');
    }

    /**
     * Get all unit movement events for this equipment, including soft-deleted units.
     *
     * @return HasManyThrough<UnitEvent, EquipmentUnit, $this>
     */
    public function unitEvents(): HasManyThrough
    {
        return $this->hasManyThrough(UnitEvent::class, EquipmentUnit::class)
            ->withTrashedParents();
    }

    /**
     * Get all booking items referencing this equipment model.
     *
     * @return HasMany<BookingItem, $this>
     */
    public function bookingItems(): HasMany
    {
        return $this->hasMany(BookingItem::class);
    }

    /**
     * Get all reviews submitted for this equipment model.
     *
     * @return HasMany<Review, $this>
     */
    public function reviews(): HasMany
    {
        return $this->hasMany(Review::class);
    }

    /**
     * Get publicly visible reviews for this equipment model (BR-16).
     *
     * @return HasMany<Review, $this>
     */
    public function visibleReviews(): HasMany
    {
        return $this->hasMany(Review::class)->where('is_hidden', false);
    }
}
