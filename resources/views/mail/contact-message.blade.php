<x-mail::message>
# New message from the contact form

- Name: {{ $contact->name }}
- Email: {{ $contact->email }}
- Subject: {{ $contact->subject }}

{{ $contact->message }}
</x-mail::message>
