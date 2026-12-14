<?php

namespace App\Http\Requests\Staff;

use App\Enums\DownPaymentStatus;
use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class DecideCancellationRequest extends FormRequest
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
            'decision_note' => ['nullable', 'string', 'max:500'],
            'dp_resolution' => [
                'nullable',
                'string',
                Rule::in([
                    DownPaymentStatus::Refunded->value,
                    DownPaymentStatus::Forfeited->value,
                ]),
            ],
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
            'decision_note.max' => 'Catatan keputusan maksimal 500 karakter.',
        ];
    }
}
