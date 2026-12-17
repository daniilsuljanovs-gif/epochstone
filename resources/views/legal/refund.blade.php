<p><strong>Version {{ $documents['refund']['version'] }}</strong>, effective {{ $documents['refund']['date'] }}</p>

<p>This Refund & Cancellation Policy explains when you can get a refund for a purchase of {{ $coin['name'] }} on {{ $siteName }}. It applies together with our <a href="{{ $links['terms'] }}">Terms & Conditions</a>.</p>

<h2>Digital content and the right of withdrawal</h2>
<p>{{ $coin['name'] }} is digital content. It is credited to your account immediately after the payment is confirmed. At checkout you expressly ask us to start delivery immediately, and you acknowledge that you lose your right of withdrawal once the {{ $coin['name'] }} is credited. For this reason, purchases cannot be cancelled once the {{ $coin['name'] }} has been credited, except as set out below.</p>
<p>Your mandatory consumer rights under the law of the country where you live are not affected.</p>

<h2>When you can get a refund</h2>
<p>We will refund a purchase in these cases:</p>
<ul>
<li><strong>Duplicate charge:</strong> you were charged more than once for the same order;</li>
<li><strong>Technical failure:</strong> you paid, but the {{ $coin['name'] }} was not delivered to your account and we cannot fix this;</li>
<li><strong>Where required by law.</strong></li>
</ul>

<h2>Unused {{ $coin['name'] }}</h2>
<p>Unused {{ $coin['name'] }} is not refundable after delivery, except in the cases listed above. {{ $coin['name'] }} has no monetary value and cannot be exchanged back into money.</p>
<p>{{ $coin['name'] }} earned in play (age break, Guild Rank, mission, achievement and season rewards) was never paid for, so they cannot be refunded, cashed out or transferred.</p>

<h2>How to request a refund</h2>
<ol>
<li>Contact support at <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a> within 14 days of your payment.</li>
<li>Include your order number (it is shown on your invoice in your <a href="{{ $links['account'] }}">account</a>) and a short description of the problem.</li>
<li>We will reply within {{ $support['reply_within'] }}.</li>
</ol>
<p>Approved refunds are paid back to the original payment card.</p>

<h2>Chargebacks</h2>
<p>If you have a problem with a charge, please contact us first so that we can try to solve it. If a chargeback (a dispute raised with your bank) is made, we may suspend your account and remove the {{ $coin['name'] }} from it.</p>

<h2>Closing your account</h2>
<p>You can close your account at any time from your <a href="{{ $links['account'] }}">account page</a>. Any {{ $coin['name'] }} you still hold when you close the account is lost and is not refunded. Payment records and invoices are kept for accounting purposes for as long as the law requires ({{ $legal['retention']['payments'] }}).</p>

<h2>Contact</h2>
<ul>
<li><strong>Email:</strong> <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a></li>
<li><strong>Hours:</strong> {{ $support['hours'] }}</li>
<li><strong>Contact page:</strong> <a href="{{ $links['contact'] }}">{{ $links['contact'] }}</a></li>
</ul>
