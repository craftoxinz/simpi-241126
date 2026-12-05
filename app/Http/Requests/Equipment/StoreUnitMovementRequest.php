<?php

namespace App\Http\Requests\Equipment;

use App\Enums\EquipmentUnitCondition;
use App\Enums\UnitEventType;
use App\Models\EquipmentUnit;
use App\Models\UnitEvent;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreUnitMovementRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $actor = $this->user();
        $unit = $this->route('unit');

        return $actor instanceof User
            && $unit instanceof EquipmentUnit
            && $actor->can('create', UnitEvent::class)
            && $actor->can('update', $unit);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $notes = $this->string('notes')->trim()->value();
        $condition = $this->string('unit_condition')->trim()->value();

        $this->merge([
            'unit_condition' => $condition !== '' ? $condition : null,
            'notes' => $notes !== '' ? $notes : null,
        ]);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        $manualActionValues = array_map(
            static fn (UnitEventType $type): string => $type->value,
            UnitEventType::manualActions(),
        );

        return [
            'type' => ['required', 'string', Rule::in($manualActionValues)],
            'unit_condition' => ['nullable', Rule::enum(EquipmentUnitCondition::class)],
            'notes' => [
                Rule::requiredIf(fn (): bool => $this->input('type') === UnitEventType::Deactivated->value),
                'nullable',
                'string',
                'max:1000',
            ],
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
            'type' => 'jenis aktivitas',
            'unit_condition' => 'kondisi unit',
            'notes' => 'catatan',
        ];
    }
}
