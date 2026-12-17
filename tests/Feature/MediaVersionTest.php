<?php

use App\Http\Middleware\VersionMediaUrls;

test('media paths in the page carry the build version so redone art is not taken from an old cache', function () {
    $version = VersionMediaUrls::version();

    $this->get('/')
        ->assertOk()
        ->assertSee('/img/hero/stone-720.avif?v='.$version, false)
        ->assertDontSee('stone-720.avif"', false);
});
