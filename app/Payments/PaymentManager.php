<?php

namespace App\Payments;

use InvalidArgumentException;

class PaymentManager
{
    /**
     * @var array<string, class-string<PaymentGateway>>
     */
    private array $drivers = [
        'demo' => DemoGateway::class,
        // 'provider' => ProviderGateway::class, // added when the provider is known
    ];

    public function driver(?string $name = null): PaymentGateway
    {
        $name ??= (string) config('site.payment.driver', 'demo');

        if (! isset($this->drivers[$name])) {
            throw new InvalidArgumentException("Unknown payment driver [{$name}].");
        }

        return app($this->drivers[$name]);
    }
}
