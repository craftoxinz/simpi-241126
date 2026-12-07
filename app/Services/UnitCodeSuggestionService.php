<?php

namespace App\Services;

use App\Models\Equipment;
use App\Models\EquipmentUnit;

class UnitCodeSuggestionService
{
    public const int MAX_UNIT_CODE_LENGTH = 50;

    private const int MAX_SAFE_DIGITS = 15;

    private const int MAX_COLLISION_ATTEMPTS = 100;

    /**
     * Build equipment select options enriched with auto-suggested next unit codes.
     *
     * @param  list<array{id: int, name: string}>|null  $equipmentRows
     * @return list<array{
     *     value: string,
     *     label: string,
     *     suggested_unit_code: string|null,
     *     latest_unit_code: string|null
     * }>
     */
    public function equipmentOptions(?array $equipmentRows = null): array
    {
        if ($equipmentRows === null) {
            $rows = Equipment::query()
                ->select(['id', 'name'])
                ->orderBy('name')
                ->toBase()
                ->get();

            $equipmentRows = [];

            foreach ($rows as $row) {
                /** @var object{id: int|string, name: string} $row */
                $equipmentRows[] = [
                    'id' => (int) $row->id,
                    'name' => $row->name,
                ];
            }
        }

        if ($equipmentRows === []) {
            return [];
        }

        $equipmentIds = array_column($equipmentRows, 'id');
        $suggestionsByEquipment = $this->suggestionsForEquipments($equipmentIds);

        $options = [];

        foreach ($equipmentRows as $equipment) {
            $suggestion = $suggestionsByEquipment[$equipment['id']] ?? [
                'suggested_unit_code' => null,
                'latest_unit_code' => null,
            ];

            $options[] = [
                'value' => (string) $equipment['id'],
                'label' => $equipment['name'],
                'suggested_unit_code' => $suggestion['suggested_unit_code'],
                'latest_unit_code' => $suggestion['latest_unit_code'],
            ];
        }

        return $options;
    }

    /**
     * Suggest the next unit code for a single equipment item based on its existing
     * (including soft-deleted) physical units.
     *
     * @return array{suggested_unit_code: string|null, latest_unit_code: string|null}
     */
    public function suggestForEquipment(Equipment|int $equipment): array
    {
        $equipmentId = $equipment instanceof Equipment ? $equipment->id : $equipment;

        /** @var list<string> $unitCodes */
        $unitCodes = EquipmentUnit::withTrashed()
            ->where('equipment_id', $equipmentId)
            ->orderBy('id')
            ->pluck('unit_code')
            ->all();

        $suggestion = $this->suggestFromCodes($unitCodes);

        if ($suggestion['suggested_unit_code'] === null) {
            return $suggestion;
        }

        $candidate = $suggestion['suggested_unit_code'];

        if (! EquipmentUnit::withTrashed()->where('unit_code', $candidate)->exists()) {
            return $suggestion;
        }

        $parsed = $this->parseNumericSuffix($candidate);

        if ($parsed === null) {
            return [
                'suggested_unit_code' => null,
                'latest_unit_code' => $suggestion['latest_unit_code'],
            ];
        }

        /** @var list<string> $collidingCodes */
        $collidingCodes = EquipmentUnit::withTrashed()
            ->where('unit_code', 'like', $this->escapeLike($parsed['prefix']).'%')
            ->pluck('unit_code')
            ->all();

        $reservedCodes = array_fill_keys($collidingCodes, true);

        return $this->suggestFromCodes($unitCodes, $reservedCodes);
    }

    /**
     * Compute next unit code suggestions for multiple equipment IDs in a single query.
     *
     * @param  list<int>  $equipmentIds
     * @return array<int, array{suggested_unit_code: string|null, latest_unit_code: string|null}>
     */
    public function suggestionsForEquipments(array $equipmentIds): array
    {
        if ($equipmentIds === []) {
            return [];
        }

        $rows = EquipmentUnit::withTrashed()
            ->select(['equipment_id', 'unit_code'])
            ->orderBy('id')
            ->toBase()
            ->get();

        /** @var array<int, list<string>> $codesByEquipment */
        $codesByEquipment = [];
        /** @var array<string, true> $reservedCodes */
        $reservedCodes = [];
        /** @var array<int, true> $targetSet */
        $targetSet = array_fill_keys($equipmentIds, true);

        foreach ($rows as $row) {
            /** @var object{equipment_id: int|string, unit_code: string} $row */
            $equipmentId = (int) $row->equipment_id;
            $unitCode = $row->unit_code;
            $reservedCodes[$unitCode] = true;

            if (isset($targetSet[$equipmentId])) {
                $codesByEquipment[$equipmentId][] = $unitCode;
            }
        }

        $suggestions = [];

        foreach ($equipmentIds as $equipmentId) {
            $suggestions[$equipmentId] = $this->suggestFromCodes(
                $codesByEquipment[$equipmentId] ?? [],
                $reservedCodes,
            );
        }

        return $suggestions;
    }

    /**
     * Derive the next sequential unit code from chronologically ordered unit codes
     * belonging to a single equipment item.
     *
     * @param  list<string>  $unitCodes  Unit codes ordered oldest to newest.
     * @param  array<string, true>  $reservedCodes  Globally existing unit codes to avoid colliding with.
     * @return array{suggested_unit_code: string|null, latest_unit_code: string|null}
     */
    public function suggestFromCodes(array $unitCodes, array $reservedCodes = []): array
    {
        if ($unitCodes === []) {
            return [
                'suggested_unit_code' => null,
                'latest_unit_code' => null,
            ];
        }

        $activePrefix = null;

        for ($index = count($unitCodes) - 1; $index >= 0; $index--) {
            $parsed = $this->parseNumericSuffix($unitCodes[$index]);

            if ($parsed !== null) {
                $activePrefix = $parsed['prefix'];

                break;
            }
        }

        if ($activePrefix === null) {
            return [
                'suggested_unit_code' => null,
                'latest_unit_code' => null,
            ];
        }

        $maxNumber = -1;
        $padWidth = 1;
        $highestCode = null;
        $highestCodeWidth = 0;

        foreach ($unitCodes as $code) {
            $reservedCodes[$code] = true;

            $parsed = $this->parseNumericSuffix($code);

            if ($parsed === null || $parsed['prefix'] !== $activePrefix) {
                continue;
            }

            if ($parsed['width'] > $padWidth) {
                $padWidth = $parsed['width'];
            }

            if (
                $parsed['number'] > $maxNumber
                || ($parsed['number'] === $maxNumber && $parsed['width'] > $highestCodeWidth)
            ) {
                $maxNumber = $parsed['number'];
                $highestCode = $code;
                $highestCodeWidth = $parsed['width'];
            }
        }

        if ($highestCode === null || $maxNumber < 0) {
            return [
                'suggested_unit_code' => null,
                'latest_unit_code' => null,
            ];
        }

        $nextNumber = $maxNumber + 1;

        for ($attempt = 0; $attempt < self::MAX_COLLISION_ATTEMPTS; $attempt++) {
            $candidate = $activePrefix.str_pad((string) $nextNumber, $padWidth, '0', STR_PAD_LEFT);

            if (strlen($candidate) > self::MAX_UNIT_CODE_LENGTH) {
                return [
                    'suggested_unit_code' => null,
                    'latest_unit_code' => $highestCode,
                ];
            }

            if (! isset($reservedCodes[$candidate])) {
                return [
                    'suggested_unit_code' => $candidate,
                    'latest_unit_code' => $highestCode,
                ];
            }

            $nextNumber++;
        }

        return [
            'suggested_unit_code' => null,
            'latest_unit_code' => $highestCode,
        ];
    }

    /**
     * Split a unit code into its prefix and trailing numeric sequence.
     *
     * @return array{prefix: string, number: int, width: int}|null
     */
    private function parseNumericSuffix(string $unitCode): ?array
    {
        if (preg_match('/^(.*?)(\d+)$/', $unitCode, $matches) !== 1) {
            return null;
        }

        $digits = $matches[2];

        if (strlen($digits) > self::MAX_SAFE_DIGITS) {
            return null;
        }

        return [
            'prefix' => $matches[1],
            'number' => (int) $digits,
            'width' => strlen($digits),
        ];
    }

    private function escapeLike(string $value): string
    {
        return addcslashes($value, '\\%_');
    }
}
