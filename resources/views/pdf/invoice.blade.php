<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Invoice {{ $invoice->number }}</title>
    @include('pdf._style')
</head>
<body>
    @php($money = fn (int $cents) => \App\Support\Site::money($cents, $invoice->currency))
    <table>
        <tr>
            <td style="padding:0">
                <h1>Invoice</h1>
                <div class="muted">{{ $site['name'] }} · {{ $site['domain'] }}</div>
            </td>
            <td style="padding:0" class="right">
                <div><strong>No. {{ $invoice->number }}</strong></div>
                <div>Date: {{ $invoice->issued_at->format('Y-m-d') }}</div>
                <div>Order: {{ $invoice->order->number() }}</div>
            </td>
        </tr>
    </table>

    <table style="margin-top:18px">
        <tr>
            <td style="width:50%; padding-left:0">
                <div class="box">
                    <strong>Seller</strong><br>
                    {{ $invoice->seller['name'] }}<br>
                    {{ $invoice->seller['address'] }}<br>
                    {{ $invoice->seller['country'] }}<br>
                    Company number: {{ $invoice->seller['number'] }}<br>
                    @if(!empty($invoice->seller['vat']))VAT: {{ $invoice->seller['vat'] }}<br>@endif
                    {{ $invoice->seller['email'] }}
                </div>
            </td>
            <td style="width:50%; padding-right:0">
                <div class="box">
                    <strong>Customer</strong><br>
                    {{ $invoice->buyer['name'] }}<br>
                    {{ $invoice->buyer['address_line'] }}<br>
                    {{ $invoice->buyer['postal_code'] }} {{ $invoice->buyer['city'] }}<br>
                    {{ $invoice->buyer['country_name'] ?? $invoice->buyer['country'] }}<br>
                    {{ $invoice->buyer['email'] }}
                </div>
            </td>
        </tr>
    </table>

    <table class="lines" style="margin-top:18px">
        <thead>
            <tr><th>Description</th><th class="right">Qty</th><th class="right">Amount</th></tr>
        </thead>
        <tbody>
            @foreach($invoice->lines as $line)
                <tr>
                    <td>{{ $line['description'] }}</td>
                    <td class="right">{{ $line['quantity'] }}</td>
                    <td class="right">{{ $money($line['amount']) }}</td>
                </tr>
            @endforeach
        </tbody>
    </table>

    <table style="margin-top:8px">
        @if($vatRate)
            @php($net = (int) round($invoice->amount / (1 + $vatRate / 100)))
            <tr><td class="right">Net amount</td><td class="right" style="width:120px">{{ $money($net) }}</td></tr>
            <tr><td class="right">VAT {{ $vatRate }}%</td><td class="right">{{ $money($invoice->amount - $net) }}</td></tr>
        @endif
        <tr class="total"><td class="right">Total ({{ $invoice->currency }})</td><td class="right" style="width:120px">{{ $money($invoice->amount) }}</td></tr>
        @unless($vatRate)
            <tr><td class="right muted" colspan="2">{{ $site['currency']['taxes_note'] }}</td></tr>
        @endunless
    </table>

    <h2>Payment</h2>
    <table>
        <tr><td style="width:180px; padding-left:0">Status</td><td>Paid by card on {{ $invoice->order->paid_at?->format('Y-m-d H:i') }} UTC</td></tr>
        <tr><td style="padding-left:0">Payment number</td><td>{{ $invoice->payment_reference }}</td></tr>
        <tr><td style="padding-left:0">Card statement descriptor</td><td>{{ $invoice->descriptor }}</td></tr>
        <tr><td style="padding-left:0">Delivery</td><td>Digital content, credited to the customer's account immediately after payment.</td></tr>
    </table>

    <p class="muted" style="margin-top:14px">
        {{ $site['coin']['name'] }} are a virtual in-game currency with no monetary value. They cannot be exchanged for money, withdrawn or transferred.
        One-time payment, not a subscription.
    </p>

    <div class="footer">
        {{ $invoice->seller['name'] }} · {{ $invoice->seller['address'] }} · {{ $invoice->seller['country'] }} · Company number {{ $invoice->seller['number'] }} · {{ $invoice->seller['email'] }}
    </div>
</body>
</html>
