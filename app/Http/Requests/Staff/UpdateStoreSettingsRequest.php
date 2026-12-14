<?php

namespace App\Http\Requests\Staff;

use App\Enums\UserRole;
use Illuminate\Foundation\Http\FormRequest;

class UpdateStoreSettingsRequest extends FormRequest
{
    public function authorize(): bool
    {
        return in_array($this->user()?->role, [
            UserRole::Admin,
            UserRole::OwnerManager,
        ], true);
    }

    /**
     * @return array<string, mixed>
     */
    public function rules(): array
    {
        return [
            'store_name' => ['required', 'string', 'max:120'],
            'store_address' => ['required', 'string', 'max:255'],
            'store_operating_hours' => ['required', 'string', 'max:120'],
            'store_whatsapp' => ['required', 'string', 'max:40'],
            'payment_bank_name' => ['required', 'string', 'max:80'],
            'payment_account_number' => ['required', 'string', 'max:60'],
            'payment_account_holder' => ['required', 'string', 'max:120'],
            'payment_instructions' => ['required', 'string', 'max:500'],
            'down_payment_percent' => ['required', 'integer', 'min:10', 'max:100'],
            'self_cancel_hours' => ['required', 'integer', 'min:1', 'max:72'],
        ];
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'store_name.required' => 'Nama toko wajib diisi.',
            'store_address.required' => 'Alamat toko wajib diisi.',
            'store_operating_hours.required' => 'Jam operasional wajib diisi.',
            'store_whatsapp.required' => 'Nomor WhatsApp toko wajib diisi.',
            'payment_bank_name.required' => 'Nama bank wajib diisi.',
            'payment_account_number.required' => 'Nomor rekening wajib diisi.',
            'payment_account_holder.required' => 'Nama pemilik rekening wajib diisi.',
            'payment_instructions.required' => 'Instruksi pembayaran wajib diisi.',
            'down_payment_percent.min' => 'Persentase DP minimal 10%.',
            'down_payment_percent.max' => 'Persentase DP maksimal 100%.',
            'self_cancel_hours.min' => 'Batas pembatalan mandiri minimal 1 jam.',
            'self_cancel_hours.max' => 'Batas pembatalan mandiri maksimal 72 jam.',
        ];
    }
}
