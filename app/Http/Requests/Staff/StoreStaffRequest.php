<?php

namespace App\Http\Requests\Staff;

use App\Concerns\PasswordValidationRules;
use App\Enums\UserRole;
use App\Models\User;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StoreStaffRequest extends FormRequest
{
    use PasswordValidationRules;

    /**
     * Determine if the user is authorized to make this request.
     */
    public function authorize(): bool
    {
        $actor = $this->user();

        return $actor instanceof User && $actor->can('create', User::class);
    }

    /**
     * Prepare the data for validation.
     */
    protected function prepareForValidation(): void
    {
        $prepared = [];

        if (is_string($this->input('email'))) {
            $prepared['email'] = mb_strtolower(trim($this->input('email')));
        }

        if (is_string($this->input('phone_number'))) {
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
        /** @var User $actor */
        $actor = $this->user();

        $allowedRoles = UserRole::manageableValuesBy($actor->role);

        return [
            'name' => ['required', 'string', 'max:255'],
            'email' => ['required', 'string', 'lowercase', 'email', 'max:255', Rule::unique(User::class)],
            'phone_number' => ['nullable', 'string', 'max:20'],
            'role' => ['required', 'string', Rule::in($allowedRoles)],
            'password' => $this->passwordRules(),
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
            'name' => 'nama',
            'email' => 'email',
            'phone_number' => 'nomor telepon',
            'role' => 'peran',
            'password' => 'kata sandi',
        ];
    }
}
