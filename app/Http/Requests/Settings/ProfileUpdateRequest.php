<?php

namespace App\Http\Requests\Settings;

use App\Concerns\ProfileValidationRules;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Support\Str;

class ProfileUpdateRequest extends FormRequest
{
    use ProfileValidationRules;

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $prepared = [];

        if (config('fortify.lowercase_usernames') && is_string($this->input('email'))) {
            $prepared['email'] = Str::lower(trim($this->input('email')));
        }

        if ($this->has('phone_number') && is_string($this->input('phone_number'))) {
            $phoneNumber = trim($this->input('phone_number'));
            $prepared['phone_number'] = $phoneNumber !== '' ? $phoneNumber : null;
        }

        if ($prepared !== []) {
            $this->merge($prepared);
        }
    }

    /**
     * Get the validation rules that apply to the request.
     *
     * @return array<string, ValidationRule|array<mixed>|string>
     */
    public function rules(): array
    {
        /** @var User $user */
        $user = $this->user();

        return $this->profileRules(
            userId: $user->id,
            requirePhoneNumber: $user->role === UserRole::Customer,
        );
    }

    /**
     * Get custom attributes for validator errors.
     *
     * @return array<string, string>
     */
    public function attributes(): array
    {
        return [
            'name' => 'nama lengkap',
            'email' => 'alamat email',
            'phone_number' => 'nomor WhatsApp',
        ];
    }
}
