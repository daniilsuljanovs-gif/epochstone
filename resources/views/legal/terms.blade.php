<p><strong>Version {{ $documents['terms']['version'] }}</strong>, effective {{ $documents['terms']['date'] }}</p>

<p>These Terms & Conditions ("Terms") apply to your use of {{ $siteName }} at <a href="{{ $siteUrl }}">{{ $siteUrl }}</a> (the "Site") and to your purchases of {{ $coin['name'] }} for the browser game offered on the Site. Please read them before you create an account or buy anything. By creating an account or making a purchase, you agree to these Terms.</p>

<h2>Seller</h2>
<p>The Site and the game are operated by the company below. In these Terms, "we", "us" and "our" mean this company. "You" means the person using the Site.</p>
<ul>
<li><strong>Company name:</strong> {{ $company['name'] }}</li>
<li><strong>Registration number:</strong> {{ $company['number'] }}</li>
<li><strong>Registered address:</strong> {{ $company['address'] }}</li>
<li><strong>Country of registration:</strong> {{ $company['country'] }}</li>
@if($company['vat'])
<li><strong>VAT number:</strong> {{ $company['vat'] }}</li>
@endif
</ul>

<h2>Eligibility (18+)</h2>
<p>You may use the Site and buy {{ $coin['name'] }} only if you are at least {{ $minAge }} years old. Registration checks your date of birth. If we find that an account belongs to a person under {{ $minAge }}, we may close it.</p>
<p>You must give accurate information when you register and keep it up to date.</p>

<h2>Forbidden countries and sanctions</h2>
<p>You cannot register or pay if you live in, or are located in, one of the following countries:</p>
<ul>
@foreach($forbiddenCountries as $forbiddenCountry)
<li>{{ $forbiddenCountry }}</li>
@endforeach
</ul>
<p>We reject registrations and payments from these countries. We also comply with applicable sanctions rules. We may refuse or end access where those rules require it.</p>
<p>Using a VPN, proxy or any other tool to hide your location or to get around these restrictions is prohibited.</p>

<h2>Your account</h2>
<p>To use the Site you need an account. Registration requires an email address, a password, your first and last name, a phone number in international format, your date of birth and your address (street, house and apartment, city, country and postal code). All fields are required.</p>
<p>You are responsible for keeping your password confidential and for activity in your account. If you think someone else has access to your account, contact us at <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a> straight away.</p>
<p>You can change your details and password at any time in your <a href="{{ $links['account'] }}">account</a>.</p>

<h2>Virtual currency rules</h2>
<p>{{ $coin['name'] }} is a virtual in-game currency. It can be used only inside the browser game.</p>
<ul>
<li>{{ $coin['name'] }} has no monetary value.</li>
<li>It cannot be exchanged back into money or any other currency.</li>
<li>It cannot be withdrawn, transferred between players or given as a gift.</li>
<li>{{ $coin['name'] }} earned in play (age break, Guild Rank, mission, achievement and season rewards) cannot be refunded, cashed out or transferred.</li>
<li>Seasonal and honour items (season rewards, titles and honour Marks) have no monetary value and cannot be sold, transferred or exchanged.</li>
<li>It can be spent only on in-game items with a known, fixed result, such as Workshop upgrades, abilities, perks, Breaker's Marks and Time Flasks.</li>
<li>The game has no random rewards, loot boxes, gambling or betting. You cannot spend {{ $coin['name'] }} on any outcome that is uncertain.</li>
</ul>
<p>We may change which items are available in the game and what they cost in {{ $coin['name'] }}.</p>

<h2>Prices and currency</h2>
<p>All prices are shown in {{ $currency['code'] }}. {{ $currency['taxes_note'] }}.</p>
<table>
<tr><th>Package</th><th>{{ $coin['name'] }}</th><th>Price</th></tr>
@foreach($packages as $package)
<tr><td>{{ $package['title'] }}</td><td>{{ $package['coins'] }}</td><td>{{ $package['price_label'] }}</td></tr>
@endforeach
</table>
@if($customAmount['enabled'])
<p>You can also choose a custom amount from {{ $customAmount['min'] }} to {{ $customAmount['max'] }}. Each {{ $currency['symbol'] }}1 gives {{ $customAmount['coins_per_unit'] }} {{ $coin['name'] }}.</p>
@endif
<p>Each payment is a one-time payment. There are no subscriptions and no automatic renewals.</p>

<h2>Payment methods</h2>
<p>We accept the following payment cards:</p>
<ul>
@foreach($paymentMethods as $paymentMethod)
<li>{{ $paymentMethod }}</li>
@endforeach
</ul>
<p>You cannot pay until your profile is complete.</p>

<h2>Card security</h2>
<p>Payments are processed by our payment provider on the provider's own hosted payment page. You enter your card details only on that page. Your card data does not reach the Site and is not stored on it.</p>
<p>The payment provider is PCI DSS compliant and uses 3-D Secure where your bank requires it.</p>

<h2>Statement descriptor</h2>
<p>The charge appears on your card statement as <strong>{{ $descriptor }}</strong>.</p>

<h2>Orders and consent</h2>
<p>Before you pay, you must tick two checkboxes:</p>
<ol>
<li>you agree to these Terms and to the <a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a>;</li>
<li>you ask us to deliver the {{ $coin['name'] }} immediately, and you acknowledge that you lose your right of withdrawal once the {{ $coin['name'] }} is credited.</li>
</ol>
<p>We record your consent with the date and time, the versions of the documents and your IP address. Purchases record consent in the same way.</p>

<h2>Delivery</h2>
<p>{{ $coin['name'] }} is digital. It is credited to your account immediately after the payment is confirmed, usually within a few minutes. You will receive a confirmation email with a PDF invoice. Invoices are also available in your account.</p>
<p>If your {{ $coin['name'] }} is not credited within 24 hours, contact support at <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a>. See the <a href="{{ $links['delivery'] }}">Payment & Delivery Policy</a> for details.</p>

<h2>Right of withdrawal for digital content</h2>
<p>Because {{ $coin['name'] }} is digital content delivered immediately, you lose your right of withdrawal once the {{ $coin['name'] }} has been credited to your account. At checkout you expressly ask us to start delivery immediately and acknowledge this loss of the right of withdrawal.</p>
<p>This does not affect any mandatory consumer rights that you have under the law of the country where you live.</p>

<h2>Refunds and chargebacks</h2>
<p>Refunds are handled under our <a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a>. Refunds are available for duplicate charges, for technical failures where {{ $coin['name'] }} was not delivered, and where the law requires them. Unused {{ $coin['name'] }} is not refundable after delivery except as set out in that policy.</p>
<p>If you have a problem with a charge, contact us first. If a chargeback is made, we may suspend your account and remove the {{ $coin['name'] }} from it.</p>

<h2>Acceptable use and fair play</h2>
<p>You agree not to:</p>
<ul>
<li>use bots, scripts, macros, cheats or any other tool that changes how the game works;</li>
<li>exploit bugs or errors in the game or on the Site instead of reporting them to us;</li>
<li>share or sell your account, or create accounts to gain an unfair advantage;</li>
<li>try to access other players' accounts or data;</li>
<li>pay with a card that is not yours or that was obtained illegally;</li>
<li>interfere with the security or operation of the Site.</li>
</ul>
<p>{{ $siteName }} is a single-player game. The rival guilds on the leaderboard are controlled by the game.</p>

<h2>Suspension and closure of your account</h2>
<p>We may suspend or close your account if you break these Terms, if we suspect fraud, if a chargeback has been made, or if the law requires it.</p>
<p>You can close your account at any time from your <a href="{{ $links['account'] }}">account page</a>. When you close it:</p>
<ul>
<li>your personal profile data are removed;</li>
<li>payment records and invoices are kept for accounting purposes for as long as the law requires ({{ $legal['retention']['payments'] }});</li>
<li>any {{ $coin['name'] }} you still hold is lost and is not refunded.</li>
</ul>

<h2>Liability</h2>
<p>We provide the Site and the game with reasonable care, but we do not promise that they will always be available or free of errors.</p>
<p>To the extent the law allows, we are not liable for indirect losses. Nothing in these Terms limits or excludes liability that cannot be limited or excluded under applicable law, or your mandatory consumer rights.</p>

<h2>Changes to these Terms</h2>
<p>We may update these Terms. The current version is published on this page with its version number and date. When you accept the Terms, we record the version you accepted. We send you a welcome email with a PDF copy of the Terms you accepted at registration.</p>

<h2>Complaints</h2>
<p>If you have a complaint, send it to <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a>. We will reply within {{ $support['reply_within'] }}.</p>

<h2>Governing law and courts</h2>
<p>These Terms are governed by the law of {{ $legal['governing_law'] }}. {{ ucfirst($legal['courts']) }} have jurisdiction, without affecting your mandatory consumer rights under the law of the country where you live.</p>

<h2>Contact</h2>
<ul>
<li><strong>Email:</strong> <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a></li>
<li><strong>Hours:</strong> {{ $support['hours'] }}</li>
<li><strong>Contact page:</strong> <a href="{{ $links['contact'] }}">{{ $links['contact'] }}</a></li>
</ul>

<h2>Other policies</h2>
<ul>
<li><a href="{{ $links['privacy'] }}">Privacy Policy</a></li>
<li><a href="{{ $links['cookies'] }}">Cookie Policy</a></li>
<li><a href="{{ $links['refund'] }}">Refund & Cancellation Policy</a></li>
<li><a href="{{ $links['delivery'] }}">Payment & Delivery Policy</a></li>
<li><a href="{{ $links['about'] }}">About Us</a></li>
</ul>
