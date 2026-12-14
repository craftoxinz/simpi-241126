<?php

namespace App\Support;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use Illuminate\Database\Eloquent\Builder;

class CatalogEquipmentPresenter
{
    /**
     * Apply the standard eager loads and operational/condition unit counts needed for catalog cards.
     *
     * @param  Builder<Equipment>  $query
     * @return Builder<Equipment>
     */
    public static function applyCardQuery(Builder $query): Builder
    {
        return $query
            ->select([
                'id',
                'category_id',
                'name',
                'slug',
                'capacity',
                'price_per_day',
                'is_active',
            ])
            ->with([
                'category:id,name,slug',
                'primaryPhoto:id,equipment_id,path,placeholder_data_url,is_primary,sort_order',
            ])
            ->withCount([
                'units as operational_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery->whereNotIn('status', [
                    EquipmentUnitStatus::Maintenance->value,
                    EquipmentUnitStatus::Inactive->value,
                ]),
                'units as good_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery
                    ->whereNotIn('status', [
                        EquipmentUnitStatus::Maintenance->value,
                        EquipmentUnitStatus::Inactive->value,
                    ])
                    ->where('unit_condition', EquipmentUnitCondition::Good->value),
                'units as minor_damage_units_count' => static fn (Builder $unitQuery): Builder => $unitQuery
                    ->whereNotIn('status', [
                        EquipmentUnitStatus::Maintenance->value,
                        EquipmentUnitStatus::Inactive->value,
                    ])
                    ->where('unit_condition', EquipmentUnitCondition::MinorDamage->value),
                'visibleReviews as reviews_count',
            ])
            ->withAvg('visibleReviews as reviews_avg_rating', 'rating');
    }

    /**
     * Format an equipment model into the public catalog card payload.
     *
     * @return array{
     *     id: int,
     *     name: string,
     *     slug: string,
     *     capacity: string|null,
     *     price_per_day: float,
     *     primary_photo_url: string|null,
     *     primary_photo_placeholder: string|null,
     *     category: array{id: int, name: string, slug: string},
     *     operational_units: int,
     *     available_units: int,
     *     good_units: int,
     *     minor_damage_units: int,
     *     condition_summary: string,
     * }
     */
    public static function card(Equipment $equipment, ?int $availableUnits = null): array
    {
        $operationalUnits = (int) ($equipment->getAttribute('operational_units_count') ?? 0);
        $goodUnits = (int) ($equipment->getAttribute('good_units_count') ?? 0);
        $minorDamageUnits = (int) ($equipment->getAttribute('minor_damage_units_count') ?? 0);
        $resolvedAvailable = $availableUnits ?? $operationalUnits;
        $reviewsCount = (int) ($equipment->getAttribute('reviews_count') ?? 0);
        $rawAverageRating = $equipment->getAttribute('reviews_avg_rating');
        $averageRating = $reviewsCount > 0 && $rawAverageRating !== null
            ? round((float) $rawAverageRating, 1)
            : null;

        return [
            'id' => $equipment->id,
            'name' => $equipment->name,
            'slug' => $equipment->slug,
            'capacity' => $equipment->capacity,
            'price_per_day' => (float) $equipment->price_per_day,
            'primary_photo_url' => $equipment->primaryPhoto?->url(),
            'primary_photo_placeholder' => $equipment->primaryPhoto?->placeholder_data_url,
            'category' => [
                'id' => $equipment->category->id,
                'name' => $equipment->category->name,
                'slug' => $equipment->category->slug,
            ],
            'operational_units' => $operationalUnits,
            'available_units' => max(0, $resolvedAvailable),
            'good_units' => $goodUnits,
            'minor_damage_units' => $minorDamageUnits,
            'condition_summary' => self::conditionSummary($operationalUnits, $goodUnits, $minorDamageUnits),
            'reviews_count' => $reviewsCount,
            'average_rating' => $averageRating,
        ];
    }

    /**
     * Format an equipment model into the public detail page payload.
     *
     * @return array{
     *     id: int,
     *     name: string,
     *     slug: string,
     *     description: string|null,
     *     specifications: string|null,
     *     capacity: string|null,
     *     price_per_day: float,
     *     category: array{id: int, name: string, slug: string},
     *     photos: list<array{id: int, url: string, placeholder: string|null, alt: string, is_primary: bool}>,
     *     operational_units: int,
     *     available_units: int,
     *     good_units: int,
     *     minor_damage_units: int,
     *     condition_summary: string,
     * }
     */
    public static function detail(Equipment $equipment, int $availableUnits): array
    {
        $operationalUnits = (int) ($equipment->getAttribute('operational_units_count') ?? 0);
        $goodUnits = (int) ($equipment->getAttribute('good_units_count') ?? 0);
        $minorDamageUnits = (int) ($equipment->getAttribute('minor_damage_units_count') ?? 0);

        $photos = array_values($equipment->photos
            ->sortBy([
                ['is_primary', 'desc'],
                ['sort_order', 'asc'],
                ['id', 'asc'],
            ])
            ->values()
            ->map(static fn (EquipmentPhoto $photo, int $index): array => [
                'id' => $photo->id,
                'url' => $photo->url(),
                'placeholder' => $photo->placeholder_data_url,
                'alt' => sprintf('%s — Foto %d', $equipment->name, $index + 1),
                'is_primary' => $photo->is_primary,
            ])
            ->all());

        return [
            'id' => $equipment->id,
            'name' => $equipment->name,
            'slug' => $equipment->slug,
            'description' => $equipment->description,
            'specifications' => $equipment->specifications,
            'capacity' => $equipment->capacity,
            'price_per_day' => (float) $equipment->price_per_day,
            'category' => [
                'id' => $equipment->category->id,
                'name' => $equipment->category->name,
                'slug' => $equipment->category->slug,
            ],
            'photos' => $photos,
            'operational_units' => $operationalUnits,
            'available_units' => max(0, $availableUnits),
            'good_units' => $goodUnits,
            'minor_damage_units' => $minorDamageUnits,
            'condition_summary' => self::conditionSummary($operationalUnits, $goodUnits, $minorDamageUnits),
        ];
    }

    /**
     * Build a human-readable Indonesian condition summary for operational units.
     */
    public static function conditionSummary(int $operationalUnits, int $goodUnits, int $minorDamageUnits): string
    {
        if ($operationalUnits <= 0) {
            return 'Stok belum tersedia';
        }

        if ($minorDamageUnits === 0 && $goodUnits > 0) {
            return 'Kondisi baik';
        }

        if ($goodUnits > 0 && $minorDamageUnits > 0) {
            return 'Mayoritas baik · sebagian lecet ringan';
        }

        if ($minorDamageUnits > 0) {
            return 'Kondisi layak pakai (rusak ringan)';
        }

        return 'Siap pakai';
    }
}
