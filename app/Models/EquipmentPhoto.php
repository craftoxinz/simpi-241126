<?php

namespace App\Models;

use Database\Factories\EquipmentPhotoFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * @property int $id
 * @property int $equipment_id
 * @property string $path
 * @property string|null $original_name
 * @property int|null $file_size
 * @property string|null $placeholder_data_url
 * @property int $sort_order
 * @property bool $is_primary
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 * @property-read Equipment $equipment
 */
#[Fillable([
    'equipment_id',
    'path',
    'original_name',
    'file_size',
    'placeholder_data_url',
    'sort_order',
    'is_primary',
])]
class EquipmentPhoto extends Model
{
    /** @use HasFactory<EquipmentPhotoFactory> */
    use HasFactory;

    /**
     * The model's default values for attributes.
     *
     * @var array<string, mixed>
     */
    protected $attributes = [
        'sort_order' => 0,
        'is_primary' => false,
    ];

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'file_size' => 'integer',
            'sort_order' => 'integer',
            'is_primary' => 'boolean',
        ];
    }

    /**
     * Get the equipment that owns this photo.
     *
     * @return BelongsTo<Equipment, $this>
     */
    public function equipment(): BelongsTo
    {
        return $this->belongsTo(Equipment::class);
    }

    /**
     * Resolve the publicly accessible URL for a stored photo path.
     */
    public static function publicUrl(?string $path): ?string
    {
        return $path !== null ? Storage::disk('public')->url($path) : null;
    }

    /**
     * Get the publicly accessible URL for this photo.
     */
    public function url(): string
    {
        return Storage::disk('public')->url($this->path);
    }

    /**
     * Get the uppercase file extension label for display in attachment metadata.
     */
    public function fileExtension(): string
    {
        $extension = strtolower(pathinfo($this->path, PATHINFO_EXTENSION));

        if ($extension === '' && is_string($this->original_name) && $this->original_name !== '') {
            $extension = strtolower(pathinfo($this->original_name, PATHINFO_EXTENSION));
        }

        return match ($extension) {
            'jpeg', 'jpg' => 'JPG',
            'png' => 'PNG',
            'webp' => 'WEBP',
            '' => 'IMG',
            default => strtoupper($extension),
        };
    }
}
