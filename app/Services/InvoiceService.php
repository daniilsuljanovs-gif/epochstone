<?php

namespace App\Services;

use App\Models\Invoice;
use App\Models\Order;
use App\Support\Site;
use Barryvdh\DomPDF\Facade\Pdf;
use Illuminate\Support\Facades\DB;

class InvoiceService
{
    /**
     * Create the invoice for a paid order (once). Numbers are sequential without gaps.
     */
    public function issue(Order $order): Invoice
    {
        return DB::transaction(function () use ($order) {
            $existing = Invoice::query()->where('order_id', $order->id)->first();
            if ($existing) {
                return $existing;
            }

            $number = Site::get('invoice.prefix').'-'.str_pad(
                (string) Sequence::next('invoice'),
                (int) Site::get('invoice.pad', 6),
                '0',
                STR_PAD_LEFT,
            );

            return Invoice::create([
                'number' => $number,
                'order_id' => $order->id,
                'user_id' => $order->user_id,
                'issued_at' => $order->paid_at ?? now(),
                'seller' => Site::seller(),
                'buyer' => $order->customer,
                'lines' => [[
                    'description' => $order->title.' ('.number_format($order->coins).' '.Site::get('coin.name').', virtual in-game currency)',
                    'quantity' => 1,
                    'amount' => $order->amount,
                ]],
                'amount' => $order->amount,
                'currency' => $order->currency,
                'payment_reference' => (string) $order->payment_reference,
                'descriptor' => (string) Site::get('descriptor'),
            ]);
        });
    }

    public function pdf(Invoice $invoice): string
    {
        return Pdf::loadView('pdf.invoice', [
            'invoice' => $invoice,
            'site' => config('site'),
            'vatRate' => Site::get('invoice.vat_rate'),
        ])->setPaper('a4')->output();
    }
}
