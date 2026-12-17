<?php

namespace App\Payments;

use App\Models\Order;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\URL;
use Illuminate\Support\Str;

/**
 * Test driver: a page on this site that stands in for the provider's hosted page.
 * No card fields, no real money. Switched by site.payment.driver.
 */
class DemoGateway implements PaymentGateway
{
    public function name(): string
    {
        return 'demo';
    }

    public function start(Order $order): string
    {
        return URL::temporarySignedRoute('payment.demo.show', now()->addHour(), ['order' => $order->id]);
    }

    public function parseNotification(Request $request): ?PaymentResult
    {
        // The demo page calls PaymentController directly; there are no webhooks.
        return null;
    }

    public static function newReference(): string
    {
        return 'DEMO-'.strtoupper(Str::random(12));
    }
}
