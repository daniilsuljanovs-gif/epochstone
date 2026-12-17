<?php

namespace App\Http\Controllers\Account;

use App\Concerns\PasswordValidationRules;
use App\Concerns\ProfileValidationRules;
use App\Http\Controllers\Controller;
use App\Models\Invoice;
use App\Models\Order;
use App\Providers\FortifyServiceProvider;
use App\Services\InvoiceService;
use App\Services\Wallet;
use App\Support\Site;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Validator;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

/**
 * Personal account (checklist item 13): profile, password, payments with invoices,
 * balance history and account closure.
 */
class AccountController extends Controller
{
    use PasswordValidationRules, ProfileValidationRules;

    public function index(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('account/index', [
            'balance' => $user->balance,
            'missing' => $user->missingProfileFields(),
            'recent' => $user->walletTransactions()->latest('id')->limit(5)->get()
                ->map(fn ($t) => self::transactionRow($t)),
            'orders_count' => $user->orders()->where('status', Order::PAID)->count(),
        ]);
    }

    public function profile(Request $request): Response
    {
        $user = $request->user();

        return Inertia::render('account/profile', [
            'profile' => [
                'first_name' => $user->first_name ?? '',
                'last_name' => $user->last_name ?? '',
                'email' => $user->email,
                'phone' => $user->phone ?? '',
                'birth_date' => $user->birth_date?->toDateString() ?? '',
                'address_line' => $user->address_line ?? '',
                'city' => $user->city ?? '',
                'country' => $user->country ?? '',
                'postal_code' => $user->postal_code ?? '',
            ],
            'missing' => $user->missingProfileFields(),
            'countries' => FortifyServiceProvider::countryOptions(),
            'maxBirthDate' => now()->subYears((int) Site::get('legal.min_age', 18))->toDateString(),
            'returnTo' => $request->query('return') === 'checkout' ? url()->previous() : null,
        ]);
    }

    public function updateProfile(Request $request): RedirectResponse
    {
        $user = $request->user();
        $data = Validator::make(
            $this->normaliseProfile($request->all()),
            $this->profileRules($user->id),
            $this->profileMessages(),
        )->validate();

        $user->fill($data);
        if ($user->isDirty('email')) {
            $user->email_verified_at = null;
        }
        $user->save();

        $return = $request->input('return_to');
        if (is_string($return) && str_starts_with($return, url('/checkout'))) {
            return redirect($return)->with('success', 'Billing details saved.');
        }

        return back()->with('success', 'Profile saved.');
    }

    public function password(): Response
    {
        return Inertia::render('account/password');
    }

    public function updatePassword(Request $request): RedirectResponse
    {
        $data = $request->validate([
            'current_password' => $this->currentPasswordRules(),
            'password' => $this->passwordRules(),
        ]);

        $request->user()->update(['password' => $data['password']]);

        return back()->with('success', 'Password changed.');
    }

    public function payments(Request $request): Response
    {
        $orders = $request->user()->orders()->with('invoice')->latest('id')->paginate(20)
            ->through(fn (Order $o) => [
                'id' => $o->id,
                'number' => $o->number(),
                'date' => $o->created_at->toDateTimeString(),
                'title' => $o->title,
                'coins' => $o->coins,
                'amount_label' => Site::money($o->amount, $o->currency),
                'status' => $o->status,
                'payment_reference' => $o->payment_reference,
                'invoice' => $o->invoice ? [
                    'number' => $o->invoice->number,
                    'url' => route('account.invoice', $o->invoice),
                ] : null,
            ]);

        return Inertia::render('account/payments', ['orders' => $orders]);
    }

    public function wallet(Request $request): Response
    {
        $rows = $request->user()->walletTransactions()->latest('id')->paginate(30)
            ->through(fn ($t) => self::transactionRow($t));

        return Inertia::render('account/wallet', [
            'balance' => $request->user()->balance,
            'transactions' => $rows,
            'copy' => (require base_path('content/account.php'))['wallet'],
        ]);
    }

    public function invoice(Request $request, Invoice $invoice, InvoiceService $service): \Symfony\Component\HttpFoundation\Response
    {
        abort_unless($invoice->user_id === $request->user()->id, 404);

        return response($service->pdf($invoice), 200, [
            'Content-Type' => 'application/pdf',
            'Content-Disposition' => 'attachment; filename="'.$invoice->fileName().'"',
        ]);
    }

    public function close(): Response
    {
        return Inertia::render('account/close');
    }

    /**
     * Close the account: personal data removed, orders, invoices and consents kept for accounting.
     */
    public function destroy(Request $request, Wallet $wallet): RedirectResponse
    {
        $request->validate([
            'password' => $this->currentPasswordRules(),
            'confirm' => ['accepted'],
        ], ['confirm.accepted' => 'Please confirm that you understand the consequences.']);

        $user = $request->user();

        DB::transaction(function () use ($user, $wallet) {
            if ($user->balance > 0) {
                $wallet->debit($user, $user->balance, 'closure', 'Account closed: remaining balance forfeited');
            }

            $user->forceFill([
                'first_name' => null,
                'last_name' => null,
                'name' => 'Closed account #'.$user->id,
                'email' => 'closed-'.$user->id.'-'.Str::lower(Str::random(8)).'@closed.invalid',
                'phone' => null,
                'birth_date' => null,
                'address_line' => null,
                'city' => null,
                'country' => null,
                'postal_code' => null,
                'password' => Hash::make(Str::random(64)),
                'remember_token' => null,
                'closed_at' => now(),
            ])->save();
        });

        Auth::logout();
        $request->session()->invalidate();
        $request->session()->regenerateToken();

        return redirect('/')->with('success', 'Your account has been closed.');
    }

    /**
     * @return array<string, mixed>
     */
    private static function transactionRow($t): array
    {
        return [
            'id' => $t->id,
            'date' => $t->created_at->toDateTimeString(),
            'amount' => $t->amount,
            'balance_after' => $t->balance_after,
            'type' => $t->type,
            'source' => $t->source,
            'description' => $t->description,
        ];
    }
}
