<?php

namespace App\Payments;

use App\Models\Order;
use Illuminate\Http\Request;

/**
 * A payment provider. Card data never reaches this site: the customer pays on the
 * provider's hosted page, the provider then tells us the result (return URL or webhook).
 */
interface PaymentGateway
{
    public function name(): string;

    /**
     * Start the payment and return the URL of the provider's payment page.
     */
    public function start(Order $order): string;

    /**
     * Read a notification from the provider (webhook). Returns null if it is not valid.
     */
    public function parseNotification(Request $request): ?PaymentResult;
}
