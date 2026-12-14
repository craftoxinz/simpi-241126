<?php

namespace App\Http\Requests\Staff;

use App\Enums\BookingChargeType;
use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreBookingChargeRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $booking = $this->route('booking');

        return $booking instanceof Booking && $this->user()?->can('manage', $booking) === true;
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        return [
            'type' => [
                'required',
                'string',
                Rule::in(array_map(
                    static fn (BookingChargeType $type): string => $type->value,
                    BookingChargeType::cases(),
                )),
            ],
            'amount' => ['required', 'numeric', 'min:1000', 'max:99999999'],
            'description' => ['nullable', 'string', 'max:500'],
            'equipment_unit_id' => ['nullable', 'integer', 'exists:equipment_units,id'],
            'mark_as_paid_now' => ['sometimes', 'boolean'],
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
            'type.required' => 'Jenis biaya tambahan wajib dipilih.',
            'amount.required' => 'Nominal biaya tambahan wajib diisi.',
            'amount.min' => 'Nominal minimal Rp 1.000.',
        ];
    }
}
