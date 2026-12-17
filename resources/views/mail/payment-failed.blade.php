<x-mail::message>
# Payment not completed

Your payment for order **{{ $order->number() }}** ({{ $order->title }}, {{ $amount }}) did not go through. No {{ $site['coin']['name'] }} were credited, and if your bank shows a pending hold for this amount, it will be released by the bank.

Common reasons: the card was declined by the bank, 3-D Secure was not confirmed, or the card does not allow online payments. You can try again with the same or another card.

<x-mail::button :url="url('/shop')">
Try again
</x-mail::button>

If you need help, reply to this email or write to {{ $site['support']['email'] }}.

{{ $site['company']['name'] }}, {{ $site['company']['address'] }}, {{ $site['company']['country'] }}.
</x-mail::message>
