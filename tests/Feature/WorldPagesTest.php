<?php

use App\Services\Game\WorldContent;
use Carbon\CarbonImmutable;

test('sitemap lists the public pages and not the hidden shop', function () {
    config(['site.shop.guest_visible' => false]);

    $this->get('/sitemap.xml')
        ->assertOk()
        ->assertHeader('Content-Type', 'application/xml')
        ->assertSee(url('/lore'))
        ->assertSee(url('/achievements'))
        ->assertSee(url('/legal/terms'))
        ->assertDontSee(url('/shop'))
        ->assertDontSee(url('/account'));
});

test('robots.txt points to the sitemap with a full address', function () {
    $this->get('/robots.txt')->assertOk()->assertSee('Sitemap: '.url('/sitemap.xml'));
});

test('daily missions are the same for everyone on a day and change with the date', function () {
    $content = app(WorldContent::class);
    $day = CarbonImmutable::parse('2026-12-02', 'UTC');

    $a = array_column($content->dailyMissions($day), 'key');
    expect($a)->toHaveCount(3)
        ->and(array_column($content->dailyMissions($day->setTime(23, 59)), 'key'))->toBe($a)
        ->and(array_column($content->weeklyMissions($day), 'key'))->toHaveCount(2);

    $changed = collect(range(1, 7))->contains(fn ($i) => array_column($content->dailyMissions($day->addDays($i)), 'key') !== $a);
    expect($changed)->toBeTrue();
});

test('achievement tiers resolve "all" to the total number of upgrade levels', function () {
    $config = collect(config('site.game.achievements.list'))
        ->first(fn (array $a) => end($a['tiers']) === 'all');
    if ($config === null) {
        expect(true)->toBeTrue();

        return;
    }
    $levels = collect(config('site.game.items'))->where('type', 'upgrade')
        ->sum(fn (array $item) => count($item['prices']));
    $resolved = collect(app(WorldContent::class)->achievements()['list'])->firstWhere('key', $config['key']);

    expect(end($resolved['tiers'])['target'])->toBe($levels)
        ->and($resolved['tiers'][1]['reward_label'])->toContain('Title: '.$config['silver_title']);
});

test('achievement badges and the season picture are null or point to files that exist', function () {
    $content = app(WorldContent::class);
    $exists = fn (?string $path) => $path === null || is_file(public_path(ltrim($path, '/')));

    expect(collect($content->achievements()['list'])->pluck('badge')->reject($exists))->toBeEmpty()
        ->and($exists($content->season()['image']))->toBeTrue();

    // Lore figures are optional; when one exists, its phone copy must exist too.
    foreach ((require base_path('content/lore.php'))['figures'] ?? [] as $figure) {
        if (is_file(public_path(ltrim($figure['src'], '/')))) {
            expect(public_path(ltrim($figure['small'], '/')))->toBeFile();
        }
    }
});
