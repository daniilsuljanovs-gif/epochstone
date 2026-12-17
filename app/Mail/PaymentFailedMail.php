<?php

namespace App\Mail;

use App\Models\Order;
use App\Support\Site;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Sent when a payment is declined or fails: nothing was charged or credited, how to try again.
 */
class PaymentFailedMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(Site::get('mail_from.address'), Site::get('mail_from.name')),
            replyTo: [new Address(Site::get('support.email'), Site::name().' Support')],
            subject: 'Payment not completed: order '.$this->order->number(),
        );
    }

    public function content(): Content
    {
        return new Content(markdown: 'mail.payment-failed', with: [
            'order' => $this->order,
            'site' => config('site'),
            'amount' => Site::money($this->order->amount, $this->order->currency),
        ]);
    }
}
