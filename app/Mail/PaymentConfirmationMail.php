<?php

namespace App\Mail;

use App\Models\Consent;
use App\Models\Order;
use App\Services\InvoiceService;
use App\Support\Site;
use Illuminate\Bus\Queueable;
use Illuminate\Mail\Attachment;
use Illuminate\Mail\Mailable;
use Illuminate\Mail\Mailables\Address;
use Illuminate\Mail\Mailables\Content;
use Illuminate\Mail\Mailables\Envelope;
use Illuminate\Queue\SerializesModels;

/**
 * Sent after a successful payment: invoice PDF and confirmation of the consent to immediate delivery.
 */
class PaymentConfirmationMail extends Mailable
{
    use Queueable, SerializesModels;

    public function __construct(public Order $order) {}

    public function envelope(): Envelope
    {
        return new Envelope(
            from: new Address(Site::get('mail_from.address'), Site::get('mail_from.name')),
            replyTo: [new Address(Site::get('support.email'), Site::name().' Support')],
            subject: 'Payment received: invoice '.$this->order->invoice?->number,
        );
    }

    public function content(): Content
    {
        $consent = Consent::query()->where('order_id', $this->order->id)->latest('id')->first();

        return new Content(markdown: 'mail.payment-confirmation', with: [
            'order' => $this->order,
            'invoice' => $this->order->invoice,
            'consent' => $consent,
            'site' => config('site'),
            'amount' => Site::money($this->order->amount, $this->order->currency),
        ]);
    }

    /**
     * @return array<int, Attachment>
     */
    public function attachments(): array
    {
        $invoice = $this->order->invoice;
        if ($invoice === null) {
            return [];
        }

        return [
            Attachment::fromData(fn () => app(InvoiceService::class)->pdf($invoice), $invoice->fileName())
                ->withMime('application/pdf'),
        ];
    }
}
