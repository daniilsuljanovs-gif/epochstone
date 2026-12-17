<p><strong>Version {{ $documents['privacy']['version'] }}</strong>, effective {{ $documents['privacy']['date'] }}</p>

<p>This Privacy Policy explains how we collect and use your personal data when you use {{ $siteName }} at <a href="{{ $siteUrl }}">{{ $siteUrl }}</a>. It is written to follow the General Data Protection Regulation (GDPR).</p>

<h2>Who is responsible for your data</h2>
<p>The controller of your personal data is:</p>
<ul>
<li><strong>Company name:</strong> {{ $company['name'] }}</li>
<li><strong>Registration number:</strong> {{ $company['number'] }}</li>
<li><strong>Registered address:</strong> {{ $company['address'] }}</li>
<li><strong>Country:</strong> {{ $company['country'] }}</li>
<li><strong>Contact:</strong> <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a></li>
</ul>

<h2>Which data we collect</h2>
<ul>
<li><strong>Account and profile data:</strong> email, password, first and last name, phone number, date of birth, and address (street, house and apartment, city, country and postal code).</li>
<li><strong>Consent records:</strong> the date and time you accepted our documents, the versions of those documents, and your IP address.</li>
<li><strong>Order and invoice data:</strong> the packages or amounts you buy, the price and currency, the payment reference, and the details shown on your invoice.</li>
<li><strong>Support messages:</strong> your messages to us and the contact details you give in them.</li>
<li><strong>Technical logs:</strong> technical data, including your IP address, that the Site needs to run and to stay secure.</li>
<li><strong>Cookies and browser storage:</strong> see our <a href="{{ $links['cookies'] }}">Cookie Policy</a>.</li>
</ul>
<p>We do not receive or store your card number or other card details. You enter them only on the payment provider's own page.</p>

<h2>Why we use your data and our legal bases</h2>
<table>
<tr><th>Purpose</th><th>Legal basis (GDPR Article 6)</th></tr>
<tr><td>Creating and running your account, selling and delivering {{ $coin['name'] }}, sending the welcome and payment emails</td><td>Performance of a contract (6(1)(b))</td></tr>
<tr><td>Answering your support messages</td><td>Performance of a contract (6(1)(b)) or our legitimate interest in handling requests (6(1)(f))</td></tr>
<tr><td>Issuing invoices and keeping accounting and tax records</td><td>Legal obligation (6(1)(c))</td></tr>
<tr><td>Keeping consent records, preventing fraud and misuse, checking age and country, and keeping the Site secure</td><td>Legitimate interest (6(1)(f))</td></tr>
<tr><td>Optional Preferences and Analytics cookies</td><td>Consent (6(1)(a))</td></tr>
</table>

<h2>Automated decision-making</h2>
<p>We do not make decisions about you based solely on automated processing, including profiling, that have legal or similarly significant effects.</p>

<h2>Who receives your data</h2>
<p>We share your data only with the recipients that need it:</p>
<ul>
<li><strong>Payment provider:</strong> processes card payments and the billing details of your orders. Card details are entered only on the provider's page.</li>
<li><strong>Hosting provider:</strong> stores the Site and its data.</li>
<li><strong>Email delivery provider:</strong> sends our account and payment emails from our domain.</li>
<li><strong>Public authorities and courts:</strong> only when the law requires us to share data.</li>
</ul>

<h2>International transfers</h2>
<p>Some of our providers may process data outside your country, including outside the European Economic Area. Where this happens, we use the safeguards that data protection law requires. To ask for details, contact <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a>.</p>

<h2>How long we keep your data</h2>
<ul>
<li><strong>Account data:</strong> {{ $legal['retention']['account'] }}.</li>
<li><strong>Payment and invoice records:</strong> {{ $legal['retention']['payments'] }}.</li>
<li><strong>Support messages:</strong> {{ $legal['retention']['support'] }}.</li>
<li><strong>Technical logs:</strong> {{ $legal['retention']['logs'] }}.</li>
<li><strong>Consent records:</strong> {{ $legal['retention']['consents'] }}.</li>
</ul>
<p>When you close your account, your personal profile data are removed. Payment records and invoices are kept as described above; they contain the billing details given at the time of each purchase (name, email, phone, address and country), because accounting law requires them on invoices.</p>

<h2>Your rights</h2>
<p>You have the right to:</p>
<ul>
<li>access the personal data we hold about you;</li>
<li>have inaccurate data corrected;</li>
<li>have your data erased;</li>
<li>restrict how we process your data;</li>
<li>receive your data in a portable format;</li>
<li>object to processing based on our legitimate interests;</li>
<li>withdraw your consent at any time, without affecting processing that happened before you withdrew it.</li>
</ul>
<p>To use these rights, email <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a>. We may ask you to confirm your identity first. You can also close your account yourself from your <a href="{{ $links['account'] }}">account page</a>.</p>

<h2>Right to complain</h2>
<p>If you think we have handled your data unlawfully, you have the right to complain to {{ $legal['supervisory_authority'] }}. We encourage you to contact us first at <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a> so that we can try to resolve the issue.</p>

<h2>Children</h2>
<p>The Site is not intended for anyone under {{ $minAge }} years old. We do not knowingly collect personal data from people under that age. If you believe we have, contact us and we will delete the account.</p>

<h2>Cookies</h2>
<p>We use strictly necessary cookies and browser storage by default. Optional cookies are used only if you enable them. Details are in our <a href="{{ $links['cookies'] }}">Cookie Policy</a>.</p>

<h2>Contact</h2>
<p>For any question about this policy, email <a href="mailto:{{ $support['email'] }}">{{ $support['email'] }}</a> or use our <a href="{{ $links['contact'] }}">contact page</a>.</p>
