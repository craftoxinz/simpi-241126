<?php

namespace App\Http\Requests\Staff;

use App\Enums\EquipmentUnitCondition;
use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class ReturnUnitRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        return $this->user()?->can('viewAny', Booking::class) === true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'unit_code' => ['required', 'string', 'max:255'],
            'unit_condition' => [
                'required',
                'string',
                Rule::in(array_map(
                    static fn (EquipmentUnitCondition $condition): string => $condition->value,
                    EquipmentUnitCondition::cases(),
                )),
            ],
            'notes' => ['nullable', 'string', 'max:500'],
            'send_to_maintenance' => ['sometimes', 'boolean'],
        ];
    }

    /**
     * Get custom Indonesian validation messages.
     *
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'unit_code.required' => 'Kode unit wajib diisi atau dipindai.',
            'unit_condition.required' => 'Kondisi unit saat pengembalian wajib dipilih.',
        ];
    }
}
