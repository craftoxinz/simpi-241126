<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Models\User;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    /**
     * Validate and create a newly registered user.
     *
     * @param  array<string, string>  $input
     */
    public function create(array $input): User
    {
        $normalizedInput = [
            ...$input,
            'email' => is_string($input['email'] ?? null)
                ? (config('fortify.lowercase_usernames') ? Str::lower(trim($input['email'])) : trim($input['email']))
                : ($input['email'] ?? ''),
            'phone_number' => is_string($input['phone_number'] ?? null)
                ? trim($input['phone_number'])
                : ($input['phone_number'] ?? ''),
        ];

        $validated = Validator::make(
            $normalizedInput,
            [
                ...$this->profileRules(requirePhoneNumber: true),
                'password' => $this->passwordRules(),
            ],
            [],
            [
                'name' => 'nama lengkap',
                'email' => 'alamat email',
                'phone_number' => 'nomor WhatsApp',
                'password' => 'kata sandi',
            ],
        )->validate();

        return User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'phone_number' => $validated['phone_number'],
            'password' => $validated['password'],
        ]);
    }
}
