<x-mail::message>
# Payment received

Thank you. Your payment for order **{{ $order->number() }}** was successful and **{{ number_format($order->coins) }} {{ $site['coin']['name'] }}** have been credited to your account.

<x-mail::table>
| Item | Amount |
| :--- | ---: |
| {{ $order->title }} ({{ number_format($order->coins) }} {{ $site['coin']['name'] }}) | {{ $amount }} |
| {{ $site['currency']['taxes_note'] }} | |
</x-mail::table>

- Invoice: **{{ $invoice?->number }}** (PDF attached, also available in your account)
- Payment number: {{ $order->payment_reference }}
- On your card statement: **{{ $site['descriptor'] }}**

@if($consent)
**Your confirmation at checkout** ({{ $consent->accepted_at->format('Y-m-d H:i') }} UTC, IP {{ $consent->ip }}):
@foreach($consent->statements as $statement)
- {{ $statement }}
@endforeach
@endif

The {{ $site['coin']['name'] }} were delivered immediately at your request, so the right of withdrawal no longer applies. See the Refund & Cancellation Policy: {{ url('/legal/refund') }}

<x-mail::button :url="url('/account/payments')">
My payments
</x-mail::button>

{{ $site['company']['name'] }}, {{ $site['company']['address'] }}, {{ $site['company']['country'] }}. Support: {{ $site['support']['email'] }}
</x-mail::message>
