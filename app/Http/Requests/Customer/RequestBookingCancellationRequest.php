<?php

namespace App\Http\Requests\Customer;

use App\Enums\UserRole;
use App\Models\Booking;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class RequestBookingCancellationRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to submit a cancellation request for this booking.
     */
    public function authorize(): bool
    {
        $booking = $this->route('booking');
        $user = $this->user();

        if (! $booking instanceof Booking || $user === null) {
            return false;
        }

        if ($user->role !== UserRole::Customer || $booking->user_id !== $user->id) {
            return false;
        }

        return $user->can('requestCancellation', $booking);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'reason' => ['required', 'string', 'min:10', 'max:1000'],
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
            'reason.required' => 'Alasan pembatalan wajib diisi.',
            'reason.min' => 'Jelaskan alasan pembatalan minimal 10 karakter.',
            'reason.max' => 'Alasan pembatalan maksimal 1.000 karakter.',
        ];
    }
}
