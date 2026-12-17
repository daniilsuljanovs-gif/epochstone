<?php

use App\Mail\PaymentConfirmationMail;
use App\Mail\PaymentFailedMail;
use App\Models\Consent;
use App\Models\Invoice;
use App\Models\Order;
use App\Models\User;
use App\Services\OrderService;
use App\Services\Wallet;
use Illuminate\Support\Facades\Mail;

function checkout(User $user, array $data = []): Order
{
    test()->actingAs($user)->post(route('checkout.store'), array_merge([
        'package' => 'pebble',
        'accept_terms' => '1',
        'accept_delivery' => '1',
    ], $data));

    return Order::query()->latest('id')->firstOrFail();
}

test('packages and prices are shown on the shop page', function () {
    $this->actingAs(User::factory()->create())->get(route('shop'))->assertOk()
        ->assertInertia(fn ($page) => $page->component('shop')->has('packages', count(config('site.packages'))));
});

test('checkout requires login', function () {
    $this->get(route('checkout', ['package' => 'pebble']))->assertRedirect(route('login'));
});

test('checkout page shows the package, billing data and statements', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->get(route('checkout', ['package' => 'pebble']))
        ->assertOk()
        ->assertInertia(fn ($page) => $page->component('checkout')
            ->where('item.amount', 499)
            ->where('item.coins', 500)
            ->where('missing', [])
            ->where('billing.email', $user->email)
            ->has('statements', 2));
});

test('both checkboxes are required', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('checkout.store'), ['package' => 'pebble'])
        ->assertSessionHasErrors(['accept_terms', 'accept_delivery']);
    expect(Order::count())->toBe(0);
});

test('payment is blocked while the profile is incomplete', function () {
    $user = User::factory()->incomplete()->create();

    $this->actingAs($user)->get(route('checkout', ['package' => 'pebble']))
        ->assertInertia(fn ($page) => $page->where('missing', ['phone', 'address_line']));

    $this->actingAs($user)->post(route('checkout.store'), [
        'package' => 'pebble', 'accept_terms' => '1', 'accept_delivery' => '1',
    ])->assertSessionHasErrors('profile');
    expect(Order::count())->toBe(0);
});

test('custom amount must be within min and max', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->post(route('checkout.store'), [
        'amount' => config('site.custom_amount.min') - 1, 'accept_terms' => '1', 'accept_delivery' => '1',
    ])->assertSessionHasErrors('amount');

    $this->actingAs($user)->post(route('checkout.store'), [
        'amount' => config('site.custom_amount.max') + 1, 'accept_terms' => '1', 'accept_delivery' => '1',
    ])->assertSessionHasErrors('amount');

    $order = checkout($user, ['package' => null, 'amount' => 2500]);
    expect($order->amount)->toBe(2500)
        ->and($order->coins)->toBe(25 * config('site.custom_amount.coins_per_unit'));
});

test('demo payment credits coins, issues an invoice and sends the email', function () {
    Mail::fake();
    $user = User::factory()->create();

    $order = checkout($user);
    expect($order->status)->toBe(Order::PENDING)
        ->and(Consent::where('order_id', $order->id)->where('type', Consent::PURCHASE)->count())->toBe(1);

    $url = URL::temporarySignedRoute('payment.demo.complete', now()->addHour(), ['order' => $order->id]);
    $this->actingAs($user)->post($url)->assertRedirect(route('payment.result', $order));

    $order->refresh();
    expect($order->status)->toBe(Order::PAID)
        ->and($order->payment_reference)->toStartWith('DEMO-')
        ->and($user->fresh()->balance)->toBe(500)
        ->and($user->walletTransactions()->count())->toBe(1)
        ->and($order->invoice->number)->toBe('INV-000001');

    Mail::assertSent(PaymentConfirmationMail::class, fn ($mail) => count($mail->attachments()) === 1);

    $this->actingAs($user)->get(route('account.invoice', $order->invoice))
        ->assertOk()
        ->assertHeader('Content-Type', 'application/pdf');
});

test('demo page needs a valid signature', function () {
    $user = User::factory()->create();
    $order = checkout($user);

    $this->actingAs($user)->post(route('payment.demo.complete', $order))->assertForbidden();
    expect($order->fresh()->status)->toBe(Order::PENDING);
});

test('declined demo payment does not credit coins', function () {
    $user = User::factory()->create();
    $order = checkout($user);

    $url = URL::temporarySignedRoute('payment.demo.complete', now()->addHour(), ['order' => $order->id]);
    $this->actingAs($user)->post($url, ['outcome' => 'decline']);

    expect($order->fresh()->status)->toBe(Order::FAILED)
        ->and($user->fresh()->balance)->toBe(0)
        ->and(Invoice::count())->toBe(0);
});

test('a payment confirmed twice is credited once', function () {
    Mail::fake();
    $user = User::factory()->create();
    $order = checkout($user);

    app(OrderService::class)->markPaid($order, 'REF-1');
    app(OrderService::class)->markPaid($order, 'REF-2');

    expect($user->fresh()->balance)->toBe(500)
        ->and(Invoice::count())->toBe(1);
});

test('invoice numbers are sequential', function () {
    Mail::fake();
    $user = User::factory()->create();

    foreach (range(1, 3) as $i) {
        app(OrderService::class)->markPaid(checkout($user), 'REF-'.$i);
    }

    expect(Invoice::orderBy('id')->pluck('number')->all())->toBe(['INV-000001', 'INV-000002', 'INV-000003']);
});

test('users cannot see invoices or orders of others', function () {
    Mail::fake();
    $owner = User::factory()->create();
    $order = app(OrderService::class)->markPaid(checkout($owner), 'REF-1');
    $other = User::factory()->create();

    $this->actingAs($other)->get(route('account.invoice', $order->invoice))->assertNotFound();
    $this->actingAs($other)->get(route('payment.result', $order))->assertNotFound();
});

test('wallet debit records a row and refuses a negative balance', function () {
    $user = User::factory()->create(['balance' => 100]);
    $wallet = app(Wallet::class);

    $wallet->debit($user, 60, 'spend', 'Extra life');
    expect($user->fresh()->balance)->toBe(40)
        ->and($user->walletTransactions()->first()->amount)->toBe(-60);

    expect(fn () => $wallet->debit($user, 50, 'spend', 'Too much'))->toThrow(RuntimeException::class);
    expect($user->fresh()->balance)->toBe(40);
});

test('a declined payment sends one email to the customer', function () {
    Mail::fake();
    $user = User::factory()->create();
    $order = checkout($user);

    $url = URL::temporarySignedRoute('payment.demo.complete', now()->addHour(), ['order' => $order->id]);
    $this->actingAs($user)->post($url, ['outcome' => 'decline']);
    app(OrderService::class)->markFailed($order->fresh());

    Mail::assertSent(PaymentFailedMail::class, 1);
    Mail::assertSent(PaymentFailedMail::class, fn ($mail) => $mail->hasTo($order->customer['email']));
    Mail::assertNotSent(PaymentConfirmationMail::class);
});

test('the payment failed email renders with the order and support address', function () {
    $user = User::factory()->create();
    $order = checkout($user);

    $html = (new PaymentFailedMail($order))->render();

    expect($html)->toContain($order->number())
        ->and($html)->toContain(config('site.support.email'))
        ->and($html)->toContain(config('site.company.name'));
});
