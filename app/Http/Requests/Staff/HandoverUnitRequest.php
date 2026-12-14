<?php

namespace App\Http\Requests\Staff;

use App\Models\Booking;
use Illuminate\Foundation\Http\FormRequest;

class HandoverUnitRequest extends FormRequest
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
            'booking_invoice_no' => ['required', 'string', 'exists:bookings,invoice_no'],
            'unit_code' => ['required', 'string', 'max:255'],
            'notes' => ['nullable', 'string', 'max:500'],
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
            'booking_invoice_no.required' => 'Pilih pesanan terlebih dahulu.',
            'booking_invoice_no.exists' => 'Pesanan tidak ditemukan.',
            'unit_code.required' => 'Kode unit wajib diisi atau dipindai.',
        ];
    }
}
