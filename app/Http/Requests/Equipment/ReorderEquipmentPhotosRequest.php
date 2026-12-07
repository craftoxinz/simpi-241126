<?php

namespace App\Http\Requests\Equipment;

use App\Models\Equipment;
use App\Models\EquipmentPhoto;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Validator;

class ReorderEquipmentPhotosRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $actor = $this->user();

        return $actor instanceof User && $actor->can('update', EquipmentPhoto::class);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'photo_ids' => ['required', 'list', 'min:1'],
            'photo_ids.*' => ['required', 'integer', 'distinct'],
        ];
    }

    /**
     * Validate that submitted photo IDs match the full set of photos owned by this equipment in a single query.
     *
     * @return array<int, callable(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                if ($validator->errors()->isNotEmpty()) {
                    return;
                }

                /** @var Equipment $equipment */
                $equipment = $this->route('equipment');

                /** @var list<int|string> $photoIds */
                $photoIds = $this->input('photo_ids', []);

                /** @var list<int> $existingIds */
                $existingIds = $equipment->photos()
                    ->toBase()
                    ->pluck('id')
                    ->map(static fn (mixed $id): int => (int) $id)
                    ->all();

                $existingLookup = array_flip($existingIds);
                $hasInvalidPhoto = false;

                foreach ($photoIds as $index => $photoId) {
                    if (! isset($existingLookup[(int) $photoId])) {
                        $validator->errors()->add(
                            "photo_ids.{$index}",
                            'Foto yang dipilih tidak ditemukan pada alat ini.',
                        );
                        $hasInvalidPhoto = true;
                    }
                }

                if (! $hasInvalidPhoto && count($photoIds) !== count($existingIds)) {
                    $validator->errors()->add(
                        'photo_ids',
                        'Urutan foto harus mencakup seluruh foto yang dimiliki alat ini.',
                    );
                }
            },
        ];
    }

    /**
     * Get custom attributes for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'photo_ids' => 'urutan foto',
            'photo_ids.*' => 'foto',
        ];
    }
}
