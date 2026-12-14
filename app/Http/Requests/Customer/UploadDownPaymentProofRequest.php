<?php

namespace App\Http\Requests\Customer;

use App\Enums\UserRole;
use App\Models\Booking;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;

class UploadDownPaymentProofRequest extends FormRequest
{
    /**
     * Determine if the user is authorized to upload a down payment proof for this booking.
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

        return $user->can('uploadDownPaymentProof', $booking);
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        return [
            'proof' => ['required', 'file', 'mimes:jpg,jpeg,png,webp,pdf', 'max:5120'],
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
            'proof.required' => 'Silakan pilih berkas bukti transfer terlebih dahulu.',
            'proof.file' => 'Berkas bukti transfer tidak valid.',
            'proof.mimes' => 'Format bukti transfer harus berupa JPG, PNG, WebP, atau PDF.',
            'proof.max' => 'Ukuran berkas bukti transfer maksimal 5 MB.',
        ];
    }
}
