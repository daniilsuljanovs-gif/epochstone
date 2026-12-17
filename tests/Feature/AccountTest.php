<?php

use App\Models\Game\GameState;
use App\Models\Order;
use App\Models\User;
use App\Services\OrderService;
use Database\Seeders\ReviewerSeeder;
use Illuminate\Support\Facades\Mail;

test('account pages open for a logged-in user', function (string $route) {
    $user = User::factory()->create();
    $this->actingAs($user)->get(route($route))->assertOk();
})->with(['account.index', 'account.profile', 'account.password', 'account.payments', 'account.wallet', 'account.close']);

test('profile can be updated and is validated', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->patch(route('account.profile.update'), [
        ...$user->only(User::PROFILE_FIELDS),
        'birth_date' => $user->birth_date->toDateString(),
        'city' => 'Hamburg',
    ])->assertSessionHasNoErrors();
    expect($user->fresh()->city)->toBe('Hamburg');

    $this->actingAs($user)->patch(route('account.profile.update'), [
        ...$user->only(User::PROFILE_FIELDS),
        'birth_date' => $user->birth_date->toDateString(),
        'country' => 'IR',
    ])->assertSessionHasErrors('country');
});

test('password can be changed', function () {
    $user = User::factory()->create();

    $this->actingAs($user)->put(route('account.password.update'), [
        'current_password' => 'password',
        'password' => 'new-Pass-4567',
        'password_confirmation' => 'new-Pass-4567',
    ])->assertSessionHasNoErrors();

    expect(Hash::check('new-Pass-4567', $user->fresh()->password))->toBeTrue();
});

test('closing the account removes personal data but keeps payments and invoices', function () {
    Mail::fake();
    $user = User::factory()->create();
    $order = Order::create([
        'user_id' => $user->id, 'title' => 'Starter package', 'coins' => 500, 'amount' => 499,
        'currency' => 'EUR', 'status' => Order::PENDING, 'driver' => 'demo', 'customer' => $user->billingSnapshot(),
    ]);
    app(OrderService::class)->markPaid($order, 'REF-1');
    $email = $user->email;

    $this->actingAs($user)->delete(route('account.destroy'), ['password' => 'password', 'confirm' => '1'])
        ->assertRedirect('/');

    $this->assertGuest();
    $user->refresh();
    expect($user->isClosed())->toBeTrue()
        ->and($user->email)->not->toBe($email)
        ->and($user->phone)->toBeNull()
        ->and($user->orders()->count())->toBe(1)
        ->and($user->invoices()->first()->buyer['email'])->toBe($email);

    $this->post(route('login.store'), ['email' => $email, 'password' => 'password']);
    $this->assertGuest();
});

test('closing requires the password', function () {
    $user = User::factory()->create();
    $this->actingAs($user)->delete(route('account.destroy'), ['password' => 'wrong', 'confirm' => '1'])
        ->assertSessionHasErrors('password');
    expect($user->fresh()->isClosed())->toBeFalse();
});

test('reviewer seeder creates a complete account', function () {
    config(['site.reviewer.password' => 'Reviewer-Test-Pass-1']);
    $this->seed(ReviewerSeeder::class);
    $user = User::firstWhere('email', config('site.reviewer.email'));

    expect($user->isProfileComplete())->toBeTrue();
});

test('reviewer seeder starts the reviewer game again at Age 1', function () {
    config(['site.reviewer.password' => 'Reviewer-Test-Pass-1']);
    $this->seed(ReviewerSeeder::class);
    $user = User::firstWhere('email', config('site.reviewer.email'));
    $this->actingAs($user)->get('/play')->assertOk();
    expect(GameState::where('user_id', $user->id)->count())->toBe(1);

    $this->seed(ReviewerSeeder::class);

    expect(GameState::where('user_id', $user->id)->count())->toBe(0);
});

test('reviewer seeder skips the account when no password is set', function () {
    config(['site.reviewer.password' => null]);
    $this->seed(ReviewerSeeder::class);

    expect(User::firstWhere('email', config('site.reviewer.email')))->toBeNull();
});

test('closing the account forfeits the remaining balance with a wallet row', function () {
    $user = User::factory()->create(['balance' => 700]);

    $this->actingAs($user)->delete(route('account.destroy'), ['password' => 'password', 'confirm' => '1']);

    $user->refresh();
    expect($user->balance)->toBe(0)
        ->and($user->walletTransactions()->latest('id')->first())
        ->type->toBe('closure')
        ->amount->toBe(-700);
});
