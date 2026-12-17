<?php

namespace App\Mail;

use App\Models\User;
use App\Support\Site;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Attachment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Sent after registration. PDF: account confirmation and a copy of the accepted Terms.
 */
class WelcomeMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public User $user) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(Site::get('mail_from.address'), Site::get('mail_from.name')),
            replyTo: [new Address(Site::get('support.email'), Site::name().' Support')],
            subject: 'Welcome to '.Site::name().': your account is ready',
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.welcome', with: [
            'user' => $this->user,
            'site' => config('site'),
        ]);
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        return [
            Attachment::fromData(fn () => self::pdf($this->user), 'account-confirmation.pdf')
                ->withMime('application/pdf'),
        ];
    }

    public static function pdf(User $user): string
    {
        $consent = $user->consents()->where('type', 'registration')->latest('id')->first();

        return Pdf::loadView('pdf.welcome', [
            'user' => $user,
            'consent' => $consent,
            'site' => config('site'),
            'terms' => view('legal.terms', Site::legalViewData())->render(),
        ])->setPaper('a4')->output();
    }
}
