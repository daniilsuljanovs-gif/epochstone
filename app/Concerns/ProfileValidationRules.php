<?php

namespace App\Concerns;

use App\Models\User;
use App\Support\Site;
use Illuminate\Contracts\Validation\ValidationRule;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Rules\Unique;

trait ProfileValidationRules
{
    /**
     * Full profile: everything needed for registration, invoices and payments.
     *
     * @return array<string, array<int, mixed>>
     */
    protected function profileRules(?int $userId = null): array
    {
        return [
            'email' => $this->emailRules($userId),
            ...$this->personalRules(),
            ...$this->addressRules(),
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    protected function personalRules(): array
    {
        $minAge = (int) Site::get('legal.min_age', 18);

        return [
            'first_name' => ['required', 'string', 'max:100'],
            'last_name' => ['required', 'string', 'max:100'],
            // International format: + and 7 to 15 digits (E.164).
            'phone' => ['required', 'string', 'regex:/^\+[1-9][0-9]{6,14}$/'],
            'birth_date' => [
                'required',
                'date_format:Y-m-d',
                'after:1900-01-01',
                'before_or_equal:'.now()->subYears($minAge)->toDateString(),
            ],
        ];
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    protected function addressRules(): array
    {
        return [
            'address_line' => ['required', 'string', 'max:255'],
            'city' => ['required', 'string', 'max:120'],
            'country' => ['required', 'string', 'size:2', Rule::in(array_keys(Site::allowedCountries()))],
            'postal_code' => ['required', 'string', 'max:20', 'regex:/^[A-Za-z0-9][A-Za-z0-9 \-]{1,18}$/'],
        ];
    }

    /**
     * @return array<string, string>
     */
    protected function profileMessages(): array
    {
        $minAge = (int) Site::get('legal.min_age', 18);

        return [
            'phone.regex' => 'Enter the phone number in international format, for example +441234567890.',
            'birth_date.before_or_equal' => "You must be at least {$minAge} years old to use this site.",
            'birth_date.after' => 'Enter a valid date of birth.',
            'country.in' => 'We cannot provide our services in the selected country.',
            'postal_code.regex' => 'Enter a valid postal code.',
        ];
    }

    /**
     * Normalise user input before validation: trim, phone without spaces, upper-case country.
     *
     * @param  array<string, mixed>  $input
     * @return array<string, mixed>
     */
    protected function normaliseProfile(array $input): array
    {
        foreach (['first_name', 'last_name', 'address_line', 'city', 'postal_code', 'email'] as $field) {
            if (isset($input[$field]) && is_string($input[$field])) {
                $input[$field] = trim($input[$field]);
            }
        }
        if (isset($input['email']) && is_string($input['email'])) {
            $input['email'] = mb_strtolower($input['email']);
        }
        if (isset($input['phone']) && is_string($input['phone'])) {
            $phone = preg_replace('/[\s\-().]/', '', $input['phone']);
            $input['phone'] = str_starts_with($phone, '00') ? '+'.substr($phone, 2) : $phone;
        }
        if (isset($input['country']) && is_string($input['country'])) {
            $input['country'] = strtoupper(trim($input['country']));
        }

        return $input;
    }

    /**
     * @return array<int, Unique|ValidationRule|array<mixed>|string>
     */
    protected function nameRules(): array
    {
        return ['required', 'string', 'max:255'];
    }

    /**
     * @return array<int, Unique|ValidationRule|array<mixed>|string>
     */
    protected function emailRules(?int $userId = null): array
    {
        return [
            'required',
            'string',
            'email',
            'max:255',
            $userId === null
                ? Rule::unique(User::class)
                : Rule::unique(User::class)->ignore($userId),
        ];
    }
}
