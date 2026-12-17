<?php

namespace App\Actions\Fortify;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Mail\WelcomeMail;
use App\Models\Consent;
use App\Models\User;
use App\Services\ConsentRecorder;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Mail;
use Illuminate\Support\Facades\Validator;
use Laravel\Fortify\Contracts\CreatesNewUsers;

class CreateNewUser implements CreatesNewUsers
{
    use PasswordValidationRules, ProfileValidationRules;

    public function __construct(private readonly ConsentRecorder $consents) {}

    /**
     * Validate and create a newly registered user. All fields are required (checklist item 7).
     *
     * @param  array<string, mixed>  $input
     */
    public function create(array $input): User
    {
        $input = $this->normaliseProfile($input);

        $data = Validator::make($input, [
            ...$this->profileRules(),
            'password' => $this->passwordRules(),
            'terms' => ['accepted'],
        ], [
            ...$this->profileMessages(),
            'terms.accepted' => 'You must accept the Terms & Conditions and the Privacy Policy.',
        ])->validate();

        $user = DB::transaction(function () use ($data) {
            $user = User::create([
                'email' => $data['email'],
                'password' => $data['password'],
                'first_name' => $data['first_name'],
                'last_name' => $data['last_name'],
                'phone' => $data['phone'],
                'birth_date' => $data['birth_date'],
                'address_line' => $data['address_line'],
                'city' => $data['city'],
                'country' => $data['country'],
                'postal_code' => $data['postal_code'],
            ]);

            $this->consents->record(
                $user,
                Consent::REGISTRATION,
                [ConsentRecorder::registrationStatement()],
                request(),
            );

            return $user;
        });

        Mail::to($user->email)->send(new WelcomeMail($user));

        return $user;
    }
}
