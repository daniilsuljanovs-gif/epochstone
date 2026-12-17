<p><strong>Version {{ $documents['delivery']['version'] }}</strong>, effective {{ $documents['delivery']['date'] }}</p>

<p>This Payment & Delivery Policy describes how you pay for {{ $coin['name'] }} on {{ $siteName }} and how we deliver it. It applies together with our <a href="{{ $links['terms'] }}">Terms & Conditions</a>.</p>

<h2>What you buy</h2>
<p>{{ $coin['name'] }} is a virtual in-game currency for the browser game. You can buy it in fixed packages or, where offered, in a custom amount.</p>
<table>
<tr><th>Package</th><th>{{ $coin['name'] }}</th><th>Price</th></tr>
@foreach($packages as $package)
<tr><td>{{ $package['title'] }}</td><td>{{ $package['coins'] }}</td><td>{{ $package['price_label'] }}</td></tr>
@endforeach
</table>
@if($customAmount['enabled'])
<p>For a custom amount, you choose any sum from {{ $customAmount['min'] }} to {{ $customAmount['max'] }}. Each {{ $currency['symbol'] }}1 gives {{ $customAmount['coins_per_unit'] }} {{ $coin['name'] }}.</p>
@endif
<p>All prices are shown in {{ $currency['code'] }}. {{ $currency['taxes_note'] }}. Each payment is one-time. There are no subscriptions and no automatic renewals.</p>

<h2>How you pay</h2>
<p>You pay by card ({{ implode(', ', $paymentMethods) }}) on the hosted payment page of our payment provider. You enter your card details only on that page. Card data never reaches the Site and is not stored on it.</p>
<p>Before you pay, you must tick two checkboxes: one to agree to the Terms and the Refund & Cancellation Policy, and one to agree to immediate delivery and to losing your right of withdrawal once the {{ $coin['name'] }} is credited. You cannot pay until your profile is complete.</p>
<p>The charge appears on your card statement as <strong>{{ $descriptor }}</strong>.</p>

<h2>How we deliver</h2>
<p>{{ $coin['name'] }} is digital. There is no physical delivery and no shipping.</p>
<ul>
<li>The {{ $coin['name'] }} is credited to your account immediately after the payment is confirmed, usually within a few minutes.</li>
<li>You receive a confirmation email with a PDF invoice.</li>
<li>Your invoices are also available for download in your <a href="{{ $links['account'] }}">account</a>, in the payment history.</li>
</ul>

<h2>If your {{ $coin['name'] }} is not credited</h2>
<p>If the {{ $coin['name'] }} has not been credited within 24 hours of your payment, contact support at <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a>. Include the order number from your invoice. We will reply within {{ $support['reply_within'] }}.</p>

<h2>Invoices</h2>
<p>Each invoice has a sequential number, the date, the seller's details, your details (name, address, country and email), the item, the amount and currency, the note that taxes are included, the payment reference and the statement descriptor.</p>

<h2>Refunds</h2>
<p>If you need a refund, see our <a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a>.</p>

<h2>Contact</h2>
<ul>
<li><strong>Email:</strong> <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a></li>
<li><strong>Hours:</strong> {{ $support['hours'] }}</li>
</ul>
