<?php

namespace App\Models;

use App\Support\Site;
use Database\Factories\UserFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property string $name
 * @property string|null $first_name
 * @property string|null $last_name
 * @property string $email
 * @property string|null $phone
 * @property Carbon|null $birth_date
 * @property string|null $address_line
 * @property string|null $city
 * @property string|null $country
 * @property string|null $postal_code
 * @property int $balance
 * @property Carbon|null $closed_at
 * @property Carbon|null $email_verified_at
 * @property string $password
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable([
    'first_name', 'last_name', 'email', 'password', 'phone', 'birth_date',
    'address_line', 'city', 'country', 'postal_code',
])]
#[Hidden(['password', 'remember_token'])]
class User extends Authenticatable
{
    /** @use HasFactory<UserFactory> */
    use HasFactory, Notifiable;

    /**
     * Fields a profile must have before the user can pay.
     */
    public const PROFILE_FIELDS = [
        'first_name', 'last_name', 'email', 'phone', 'birth_date',
        'address_line', 'city', 'country', 'postal_code',
    ];

    protected static function booted(): void
    {
        // "name" is kept for the starter kit components: always "First Last".
        static::saving(function (User $user) {
            $full = trim(($user->first_name ?? '').' '.($user->last_name ?? ''));
            if ($full !== '') {
                $user->name = $full;
            }
            $user->name ??= $user->email;
        });
    }

    /**
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'birth_date' => 'date:Y-m-d',
            'closed_at' => 'datetime',
            'balance' => 'integer',
            'password' => 'hashed',
        ];
    }

    /**
     * @return HasMany<Order, $this>
     */
    public function orders(): HasMany
    {
        return $this->hasMany(Order::class);
    }

    /**
     * @return HasMany<Invoice, $this>
     */
    public function invoices(): HasMany
    {
        return $this->hasMany(Invoice::class);
    }

    /**
     * @return HasMany<WalletTransaction, $this>
     */
    public function walletTransactions(): HasMany
    {
        return $this->hasMany(WalletTransaction::class);
    }

    /**
     * @return HasMany<Consent, $this>
     */
    public function consents(): HasMany
    {
        return $this->hasMany(Consent::class);
    }

    public function isClosed(): bool
    {
        return $this->closed_at !== null;
    }

    public function isAdult(): bool
    {
        return $this->birth_date !== null
            && $this->birth_date->lte(now()->subYears((int) Site::get('legal.min_age', 18)));
    }

    public function isCountryAllowed(): bool
    {
        return $this->country !== null
            && array_key_exists($this->country, Site::allowedCountries());
    }

    /**
     * Profile fields that are empty or invalid for payments.
     *
     * @return list<string>
     */
    public function missingProfileFields(): array
    {
        $missing = [];
        foreach (self::PROFILE_FIELDS as $field) {
            if (blank($this->{$field})) {
                $missing[] = $field;
            }
        }
        if (! in_array('birth_date', $missing, true) && ! $this->isAdult()) {
            $missing[] = 'birth_date';
        }
        if (! in_array('country', $missing, true) && ! $this->isCountryAllowed()) {
            $missing[] = 'country';
        }

        return $missing;
    }

    public function isProfileComplete(): bool
    {
        return $this->missingProfileFields() === [];
    }

    /**
     * Billing snapshot stored with orders and invoices. Survives account closure.
     *
     * @return array<string, string|null>
     */
    public function billingSnapshot(): array
    {
        return [
            'name' => trim($this->first_name.' '.$this->last_name),
            'email' => $this->email,
            'phone' => $this->phone,
            'address_line' => $this->address_line,
            'city' => $this->city,
            'postal_code' => $this->postal_code,
            'country' => $this->country,
            'country_name' => Site::countryName($this->country),
        ];
    }
}
