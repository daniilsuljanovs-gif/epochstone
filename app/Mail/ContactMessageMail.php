<?php

namespace App\Mail;

use App\Models\ContactMessage;
use App\Support\Site;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

class ContactMessageMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public ContactMessage $contact) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(Site::get('mail_from.address'), Site::get('mail_from.name')),
            replyTo: [new Address($this->contact->email, $this->contact->name)],
            subject: '[Contact form] '.$this->contact->subject,
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.contact-message', with: ['contact' => $this->contact]);
    }
}
