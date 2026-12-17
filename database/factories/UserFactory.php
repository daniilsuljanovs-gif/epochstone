<?php

namespace Database\Factories;

use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends Factory<User>
 */
class UserFactory extends Factory
{
    protected static ?string $password;

    /**
     * A user with a complete profile.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'first_name' => fake()->firstName(),
            'last_name' => fake()->lastName(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'phone' => '+4420'.fake()->numerify('########'),
            'birth_date' => fake()->dateTimeBetween('-60 years', '-20 years')->format('Y-m-d'),
            'address_line' => fake()->streetAddress(),
            'city' => fake()->city(),
            'country' => 'DE',
            'postal_code' => fake()->numerify('#####'),
            'balance' => 0,
        ];
    }

    /**
     * A user whose profile is not complete (cannot pay).
     */
    public function incomplete(): static
    {
        return $this->state(fn () => [
            'phone' => null,
            'address_line' => null,
        ]);
    }

    public function unverified(): static
    {
        return $this->state(fn () => ['email_verified_at' => null]);
    }
}
