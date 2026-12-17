<?php

use App\Models\User;

// Throttles without a prefix share one counter per user: the game's own syncs used it up and
// the checkout answered 429.
it('does not count game requests against the checkout and password limits', function () {
    $this->actingAs(User::factory()->create());

    for ($i = 0; $i < 12; $i++) {
        $this->getJson('/api/game/state')->assertOk();
    }

    expect($this->post('/checkout')->status())->not->toBe(429)
        ->and($this->put('/account/password')->status())->not->toBe(429);
});

it('still limits repeated checkouts', function () {
    $this->actingAs(User::factory()->create());

    for ($i = 0; $i < 10; $i++) {
        expect($this->post('/checkout')->status())->not->toBe(429);
    }

    $this->post('/checkout')->assertStatus(429);
});
