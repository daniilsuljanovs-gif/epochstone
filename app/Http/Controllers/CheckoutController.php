<?php

namespace App\Http\Controllers;

use App\Models\Consent;
use App\Payments\PaymentManager;
use App\Services\ConsentRecorder;
use App\Services\OrderService;
use App\Support\Site;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Symfony\Component\HttpFoundation\Response as HttpResponse;

class CheckoutController extends Controller
{
    public function __construct(
        private readonly OrderService $orders,
        private readonly ConsentRecorder $consents,
        private readonly PaymentManager $payments,
    ) {}

    public function show(Request $request): Response|RedirectResponse
    {
        try {
            $quote = $this->orders->quote(
                $request->query('package'),
                $request->filled('amount') ? (int) round(((float) $request->query('amount')) * 100) : null,
            );
        } catch (InvalidArgumentException) {
            return redirect()->route('shop')->with('error', 'Choose a package or an amount between '.
                Site::money((int) Site::get('custom_amount.min')).' and '.Site::money((int) Site::get('custom_amount.max')).'.');
        }

        $user = $request->user();

        return Inertia::render('checkout', [
            'item' => [
                ...$quote,
                'price_label' => Site::money($quote['amount']),
                'currency' => Site::currency(),
            ],
            'billing' => $user->billingSnapshot(),
            'missing' => $user->missingProfileFields(),
            'statements' => ConsentRecorder::purchaseStatements(),
            'testMode' => config('site.payment.driver') === 'demo',
        ]);
    }

    public function store(Request $request): HttpResponse
    {
        $data = $request->validate([
            'package' => ['nullable', 'string'],
            'amount' => ['nullable', 'integer'],
            'accept_terms' => ['accepted'],
            'accept_delivery' => ['accepted'],
        ], [
            'accept_terms.accepted' => 'Please accept the Terms & Conditions and the Refund Policy.',
            'accept_delivery.accepted' => 'Please confirm immediate delivery and the loss of the right of withdrawal.',
        ]);

        $user = $request->user();

        if (! $user->isProfileComplete()) {
            throw ValidationException::withMessages([
                'profile' => 'Complete your billing details in your account before paying.',
            ]);
        }

        try {
            $quote = $this->orders->quote($data['package'] ?? null, isset($data['amount']) ? (int) $data['amount'] : null);
        } catch (InvalidArgumentException) {
            throw ValidationException::withMessages(['amount' => 'This package or amount is not available.']);
        }

        $gateway = $this->payments->driver();
        $order = $this->orders->create($user, $quote, $gateway->name());

        $this->consents->record($user, Consent::PURCHASE, ConsentRecorder::purchaseStatements(), $request, $order->id);

        $paymentUrl = $gateway->start($order);

        // Same-site payment page (demo driver): normal redirect. Provider's page: full page visit.
        return str_starts_with($paymentUrl, url('/'))
            ? redirect($paymentUrl)
            : Inertia::location($paymentUrl);
    }
}
