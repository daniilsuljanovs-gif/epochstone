<?php

use App\Mail\WelcomeMail;
use App\Models\Consent;
use App\Models\User;
use Illuminate\Support\Facades\Mail;

function registrationData(array $overrides = []): array
{
    return array_merge([
        'email' => 'player@example.com',
        'password' => 'secret-Pass-123',
        'password_confirmation' => 'secret-Pass-123',
        'first_name' => 'Anna',
        'last_name' => 'Berg',
        'phone' => '+49 151 2345 6789',
        'birth_date' => now()->subYears(25)->toDateString(),
        'address_line' => 'Hauptstrasse 5, Apt 3',
        'city' => 'Berlin',
        'country' => 'DE',
        'postal_code' => '10115',
        'terms' => '1',
    ], $overrides);
}

test('registration screen lists countries without the forbidden ones', function () {
    $this->get(route('register'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('auth/register')
            ->where('countries', fn ($countries) => collect($countries)->pluck('code')->contains('DE')
                && ! collect($countries)->pluck('code')->intersect(['RU', 'IR', 'KP', 'BY', 'SY', 'CU'])->count()));
});

test('new users can register with all fields and consent is stored', function () {
    Mail::fake();

    $response = $this->withServerVariables(['REMOTE_ADDR' => '203.0.113.7'])
        ->post(route('register.store'), registrationData());

    $this->assertAuthenticated();
    $response->assertRedirect(route('account.index', absolute: false));

    $user = User::firstWhere('email', 'player@example.com');
    expect($user->phone)->toBe('+4915123456789')
        ->and($user->name)->toBe('Anna Berg')
        ->and($user->isProfileComplete())->toBeTrue();

    $consent = $user->consents()->first();
    expect($consent->type)->toBe(Consent::REGISTRATION)
        ->and($consent->ip)->toBe('203.0.113.7')
        ->and($consent->documents['terms'])->toBe(config('site.documents.terms.version'))
        ->and($consent->accepted_at)->not->toBeNull();

    Mail::assertSent(WelcomeMail::class, fn ($mail) => $mail->hasTo('player@example.com'));
});

test('welcome mail has the account confirmation pdf', function () {
    $user = User::factory()->create();
    $mail = new WelcomeMail($user);

    expect($mail->attachments())->toHaveCount(1)
        ->and(WelcomeMail::pdf($user))->toStartWith('%PDF');
});

test('every field is required', function (string $field) {
    $this->post(route('register.store'), registrationData([$field => '']))
        ->assertSessionHasErrors($field);
    $this->assertGuest();
})->with([
    'email', 'password', 'first_name', 'last_name', 'phone', 'birth_date',
    'address_line', 'city', 'country', 'postal_code', 'terms',
]);

test('users under 18 are rejected', function () {
    $this->post(route('register.store'), registrationData([
        'birth_date' => now()->subYears(18)->addDay()->toDateString(),
    ]))->assertSessionHasErrors('birth_date');
    $this->assertGuest();
});

test('forbidden countries are rejected by the server', function (string $code) {
    $this->post(route('register.store'), registrationData(['country' => $code]))
        ->assertSessionHasErrors('country');
    $this->assertGuest();
})->with(['SD', 'CD', 'IR', 'ML', 'MM', 'KP', 'SS', 'SY', 'YE', 'AF', 'BY', 'CF', 'CU', 'HT', 'IQ', 'RU', 'SO', 'VE', 'ZW']);

test('phone must be in international format', function () {
    $this->post(route('register.store'), registrationData(['phone' => '0151 2345678']))
        ->assertSessionHasErrors('phone');
});

test('password must be repeated', function () {
    $this->post(route('register.store'), registrationData(['password_confirmation' => 'other-Pass-123']))
        ->assertSessionHasErrors('password');
});

test('each registration step is validated on the server', function () {
    $this->from('/register')->post(route('register.step', 1), ['email' => 'bad', 'password' => 'x'])
        ->assertSessionHasErrors(['email', 'password']);

    $this->from('/register')->post(route('register.step', 1), registrationData())
        ->assertSessionHasNoErrors();

    $this->from('/register')->post(route('register.step', 2), registrationData(['birth_date' => now()->subYears(10)->toDateString()]))
        ->assertSessionHasErrors('birth_date');

    $this->from('/register')->post(route('register.step', 3), registrationData(['country' => 'RU', 'terms' => '']))
        ->assertSessionHasErrors(['country', 'terms']);
});
