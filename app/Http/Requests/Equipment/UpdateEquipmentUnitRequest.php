<?php

namespace App\Http\Requests\Equipment;

use App\Enums\EquipmentUnitCondition;
use App\Enums\EquipmentUnitStatus;
use App\Models\EquipmentUnit;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class UpdateEquipmentUnitRequest extends FormRequest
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
            && $actor->can('update', $unit);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $unitCode = $this->string('unit_code')->trim()->upper()->value();
        $notes = $this->string('notes')->trim()->value();
        $rawPurchasePrice = $this->input('purchase_price');

        $payload = [
            'unit_code' => $unitCode,
            'notes' => $notes !== '' ? $notes : null,
            'is_active' => $this->has('is_active') ? $this->boolean('is_active') : true,
        ];

        if ($this->user()?->can('managePurchasePrice', EquipmentUnit::class)) {
            $payload['purchase_price'] = $rawPurchasePrice === '' ? null : $rawPurchasePrice;
        }

        $this->merge($payload);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var EquipmentUnit $unit */
        $unit = $this->route('unit');

        $rules = [
            'unit_code' => ['required', 'string', 'max:50', 'regex:/^[A-Z0-9]+(?:[-_][A-Z0-9]+)*$/', Rule::unique(EquipmentUnit::class)->ignore($unit->id)],
            'status' => ['required', Rule::enum(EquipmentUnitStatus::class)],
            'unit_condition' => ['required', Rule::enum(EquipmentUnitCondition::class)],
            'is_active' => ['required', 'boolean'],
            'notes' => ['nullable', 'string', 'max:1000'],
        ];

        if ($this->user()?->can('managePurchasePrice', EquipmentUnit::class)) {
            $rules['purchase_price'] = ['nullable', 'numeric', 'min:0', 'max:9999999999.99'];
        }

        return $rules;
    }

    /**
     * Get custom attributes for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'unit_code' => 'kode unit',
            'status' => 'status unit',
            'unit_condition' => 'kondisi unit',
            'purchase_price' => 'harga beli',
            'is_active' => 'status rotasi',
            'notes' => 'catatan',
        ];
    }
}
