<x-mail::message>
# Welcome, {{ $user->first_name }}

Your {{ $site['name'] }} account has been created with the email **{{ $user->email }}**.

Attached is a PDF confirming your account details and a copy of the Terms & Conditions (version {{ $site['documents']['terms']['version'] }}) and the Privacy Policy (version {{ $site['documents']['privacy']['version'] }}) you accepted at registration.

<x-mail::button :url="url('/account')">
Open my account
</x-mail::button>

{{ $site['coin']['name'] }} are a virtual in-game currency with no monetary value. They cannot be withdrawn or transferred.

Questions? Write to {{ $site['support']['email'] }} ({{ $site['support']['hours'] }}).

{{ $site['company']['name'] }}, {{ $site['company']['address'] }}, {{ $site['company']['country'] }}. Company number {{ $site['company']['number'] }}.
</x-mail::message>
