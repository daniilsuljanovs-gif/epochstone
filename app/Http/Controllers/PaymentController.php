<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Payments\DemoGateway;
use App\Payments\PaymentManager;
use App\Services\OrderService;
use App\Support\Site;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Response as HttpResponse;
use Inertia\Inertia;
use Inertia\Response;

class PaymentController extends Controller
{
    public function __construct(private readonly OrderService $orders) {}

    /**
     * Demo stand-in for the provider's hosted payment page. Only when the demo driver is on.
     */
    public function demoShow(Request $request, Order $order): Response
    {
        $this->authorizeDemo($request, $order);

        return Inertia::render('payment/demo', [
            'order' => [
                'id' => $order->id,
                'number' => $order->number(),
                'title' => $order->title,
                'coins' => $order->coins,
                'amount_label' => Site::money($order->amount, $order->currency),
            ],
            'payUrl' => $request->fullUrl(),
        ]);
    }

    public function demoComplete(Request $request, Order $order): RedirectResponse
    {
        $this->authorizeDemo($request, $order);

        if ($request->input('outcome') === 'decline') {
            $this->orders->markFailed($order);
        } else {
            $this->orders->markPaid($order, DemoGateway::newReference());
        }

        return redirect()->route('payment.result', $order);
    }

    public function result(Request $request, Order $order): Response
    {
        abort_unless($order->user_id === $request->user()->id, 404);
        $order->load('invoice');

        return Inertia::render('payment/result', [
            'order' => [
                'id' => $order->id,
                'number' => $order->number(),
                'status' => $order->status,
                'title' => $order->title,
                'coins' => $order->coins,
                'amount_label' => Site::money($order->amount, $order->currency),
                'payment_reference' => $order->payment_reference,
                'invoice' => $order->invoice ? [
                    'number' => $order->invoice->number,
                    'url' => route('account.invoice', $order->invoice),
                ] : null,
            ],
            'balance' => $request->user()->fresh()->balance,
        ]);
    }

    /**
     * Provider notifications (webhooks). Used by real drivers; the demo driver ignores them.
     */
    public function webhook(Request $request, PaymentManager $payments, string $driver): HttpResponse
    {
        $result = $payments->driver($driver)->parseNotification($request);
        if ($result === null) {
            return response('ignored', 400);
        }

        $order = Order::query()->where('driver', $driver)->findOrFail($result->orderId);
        $result->successful
            ? $this->orders->markPaid($order, $result->reference)
            : $this->orders->markFailed($order);

        return response('ok');
    }

    private function authorizeDemo(Request $request, Order $order): void
    {
        abort_unless(config('site.payment.driver') === 'demo' && $order->driver === 'demo', 404);
        abort_unless($order->user_id === $request->user()->id, 404);
    }
}
