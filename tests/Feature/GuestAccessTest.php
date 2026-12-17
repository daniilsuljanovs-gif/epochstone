<?php

use App\Models\User;

test('guests are sent to login from the shop, checkout and the game', function (string $url) {
    config(['site.shop.guest_visible' => false, 'site.game.guest_demo' => false]);

    $this->get($url)->assertRedirect(route('login'));
})->with(['/shop', '/checkout?package=pebble', '/play']);

test('after login the guest returns to the game', function () {
    config(['site.game.guest_demo' => false]);
    $user = User::factory()->create();

    $this->get('/play')->assertRedirect(route('login'));
    $this->post(route('login.store'), ['email' => $user->email, 'password' => 'password'])
        ->assertRedirect('/play');
});

test('guests see no prices or catalog on the home page while the shop is hidden', function () {
    config(['site.shop.guest_visible' => false]);

    $this->get('/')->assertInertia(fn ($page) => $page
        ->where('packages', [])
        ->where('customAmount', null)
        ->where('site.shop_visible', false));
});

test('logged-in users see the shop as before', function () {
    config(['site.shop.guest_visible' => false]);
    $user = User::factory()->create();

    $this->actingAs($user)->get('/shop')->assertOk();
    $this->actingAs($user)->get('/')->assertInertia(fn ($page) => $page
        ->where('site.shop_visible', true)
        ->has('packages', 4));
});

test('the switches bring the guest shop and game back', function () {
    config(['site.shop.guest_visible' => true, 'site.game.guest_demo' => true]);

    $this->get('/shop')->assertOk();
    $this->get('/play')->assertOk();
});

test('hero media flags tell whether the video and poster files exist', function () {
    config(['site.hero' => ['video' => '/video/missing.mp4', 'video_webm' => null, 'poster' => '/favicon.ico']]);

    $this->get('/')->assertInertia(fn ($page) => $page
        ->where('hero.has_video', false)
        ->where('hero.poster', '/favicon.ico'));

    // a poster that does not exist is not sent (no preload of a missing picture)
    config(['site.hero' => ['video' => null, 'video_webm' => null, 'poster' => '/img/missing-poster.webp']]);

    $this->get('/')->assertInertia(fn ($page) => $page->where('hero.poster', null));
});
