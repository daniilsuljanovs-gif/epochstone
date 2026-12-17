<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="utf-8">
    <title>Account confirmation</title>
    @include('pdf._style')
</head>
<body>
    <h1>Account confirmation</h1>
    <div class="muted">{{ $site['name'] }} · {{ $site['domain'] }}</div>

    <h2>Your account</h2>
    <table>
        <tr><td style="width:180px; padding-left:0">Name</td><td>{{ $user->first_name }} {{ $user->last_name }}</td></tr>
        <tr><td style="padding-left:0">Email</td><td>{{ $user->email }}</td></tr>
        <tr><td style="padding-left:0">Phone</td><td>{{ $user->phone }}</td></tr>
        <tr><td style="padding-left:0">Date of birth</td><td>{{ $user->birth_date?->format('Y-m-d') }}</td></tr>
        <tr><td style="padding-left:0">Address</td><td>{{ $user->address_line }}, {{ $user->postal_code }} {{ $user->city }}, {{ \App\Support\Site::countryName($user->country) }}</td></tr>
        <tr><td style="padding-left:0">Registered</td><td>{{ $user->created_at?->format('Y-m-d H:i') }} UTC</td></tr>
    </table>

    @if($consent)
        <h2>Your consent</h2>
        <table>
            <tr><td style="width:180px; padding-left:0">Accepted at</td><td>{{ $consent->accepted_at->format('Y-m-d H:i:s') }} UTC</td></tr>
            <tr><td style="padding-left:0">IP address</td><td>{{ $consent->ip }}</td></tr>
            <tr><td style="padding-left:0">Document versions</td><td>
                @foreach($consent->documents as $doc => $version){{ ucfirst($doc) }} {{ $version }}@if(! $loop->last), @endif @endforeach
            </td></tr>
            <tr><td style="padding-left:0">Statement</td><td>{{ implode(' ', $consent->statements) }}</td></tr>
        </table>
    @endif

    <h2 style="margin-top:24px">Copy of the Terms & Conditions you accepted</h2>
    {!! $terms !!}

    <div class="footer">
        {{ $site['company']['name'] }} · {{ $site['company']['address'] }} · {{ $site['company']['country'] }} · Company number {{ $site['company']['number'] }} · {{ $site['support']['email'] }}
    </div>
</body>
</html>
