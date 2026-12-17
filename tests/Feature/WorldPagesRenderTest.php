<?php

use Inertia\Testing\AssertableInertia as Assert;

test('lore page renders for guests with chapters and the ages reference', function () {
    $lore = require base_path('content/lore.php');

    $this->get('/lore')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('world/lore')
        ->where('lore.title', $lore['title'])
        ->has('lore.chapters', count($lore['chapters']))
        ->has('lore.chapters.0', fn (Assert $chapter) => $chapter
            ->hasAll(['id', 'numeral', 'title', 'tool', 'paragraphs']))
        ->has('lore.chapters', 6)
        ->has('lore.ages_reference.events'));
});

test('seasons page renders for guests with the track and no progress', function () {
    $this->get('/seasons')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('world/seasons')
        ->where('season.name', config('site.game.season.name'))
        ->has('season.track', count(config('site.game.season.track')))
        ->has('season.track.0', fn (Assert $step) => $step
            ->hasAll(['step', 'points', 'reward', 'reward_label']))
        ->has('season.next')
        ->where('season.progress', null));
});

test('missions page renders for guests with the three lists and no progress', function () {
    $this->get('/missions')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('world/missions')
        ->has('missions.resets.daily_at')
        ->has('missions.resets.weekly_at')
        ->has('missions.daily', (int) config('site.game.missions.daily_count'))
        ->has('missions.weekly', (int) config('site.game.missions.weekly_count'))
        ->has('missions.career', count(config('site.game.missions.career')))
        ->where('missions.daily.0.progress', null)
        ->where('missions.career.0.progress', null));
});

test('achievements page renders for guests with ranks, groups and honours', function () {
    $this->get('/achievements')->assertOk()->assertInertia(fn (Assert $page) => $page
        ->component('world/achievements')
        ->where('achievements.ranks.diamond', 'Diamond')
        ->has('achievements.groups')
        ->has('achievements.list', count(config('site.game.achievements.list')))
        ->has('achievements.list.0.tiers', 4)
        ->where('achievements.list.0.progress', null)
        ->has('achievements.honours', count(config('site.game.achievements.honours')))
        ->where('achievements.honours.0.owned', null));
});
