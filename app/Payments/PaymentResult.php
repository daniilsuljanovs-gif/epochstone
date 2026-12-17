<?php

namespace App\Payments;

final readonly class PaymentResult
{
    public function __construct(
        public int $orderId,
        public bool $successful,
        public string $reference,
        public ?string $message = null,
    ) {}
}
