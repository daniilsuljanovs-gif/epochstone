<?php

use App\Mail\ContactMessageMail;
use App\Support\Site;
use Illuminate\Support\Facades\Mail;

test('public pages open', function (string $url) {
    $this->get($url)->assertOk();
})->with(['/', '/about', '/contact', '/login', '/register', '/forgot-password',
    '/legal/terms', '/legal/privacy', '/legal/cookies', '/legal/refund', '/legal/delivery']);

test('legal pages use values from the site config', function () {
    $html = $this->get('/legal/terms')->viewData('page')['props']['html'];

    $forbidden = Site::forbiddenCountries();

    expect($html)->toContain(config('site.company.name'))
        ->not->toContain('Statement descriptor')
        ->not->toContain('lorem');

    if ($forbidden !== []) {
        expect($html)->toContain(Site::countryName($forbidden[0]));
    }
});

test('home page gets its texts from content/home.php', function () {
    $home = require base_path('content/home.php');

    $this->get('/')->assertOk()->assertInertia(fn ($page) => $page
        ->component('welcome')
        ->where('home.hero.lead', $home['hero']['lead'])
        ->where('home.ages.title', $home['ages']['title'])
        ->has('home.how.steps', count($home['how']['steps']))
        ->where('home.final.title', $home['final']['title']));
});

test('home content has no words that the acquirer review flags', function () {
    $text = strtolower(json_encode(require base_path('content/home.php')));

    foreach (['immersive', 'unleash', 'seamless', 'multiplayer', 'real players', ' online', 'lorem', '!', ' ai ', 'bots'] as $word) {
        expect($text)->not->toContain($word);
    }
});

test('home pictures whose files are missing become null', function () {
    $home = Site::home();
    expect($home)->toHaveKeys(['hero', 'how', 'ages', 'final']);

    $check = function (mixed $value) use (&$check): void {
        if (! is_array($value)) {
            return;
        }
        if (isset($value['src']) && is_string($value['src'])) {
            expect(public_path(ltrim($value['src'], '/')))->toBeFile();

            return;
        }
        array_walk($value, $check);
    };
    $check($home);
});

test('the payment and delivery page names the card statement descriptor', function () {
    $html = $this->get('/legal/delivery')->viewData('page')['props']['html'];

    expect($html)->toContain(config('site.descriptor'));
});

test('site config is shared with every page', function () {
    $this->get('/about')->assertInertia(fn ($page) => $page
        ->where('site.company.name', config('site.company.name'))
        ->has('site.legal_pages', count(Site::legalPages())));
});

test('contact form stores and sends the message', function () {
    Mail::fake();

    $this->post(route('contact.send'), [
        'name' => 'Anna', 'email' => 'anna@example.com', 'subject' => 'Question', 'message' => 'How do I top up my balance?',
    ])->assertSessionHasNoErrors();

    $this->assertDatabaseHas('contact_messages', ['email' => 'anna@example.com']);
    Mail::assertSent(ContactMessageMail::class);
});

test('unknown legal page is 404', function () {
    $this->get('/legal/unknown')->assertNotFound();
});
