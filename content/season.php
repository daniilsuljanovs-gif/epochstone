<?php

/**
 * Current season (page /seasons, home page, Workshop). BRIEF 8.3.
 * Season XP comes from missions and from breaking ages (10 + n per age, EpochService).
 * Free track of 10 fixed rewards, never random, no paid track. No past seasons, no winners.
 * Reward types: coins (Flint), lives (Time Flasks), frame (profile frame), skin (season mark), title.
 */
return [
    'key' => 'season-1',
    'name' => 'Season 1: The Copper Dawn',
    'ends' => 'Ends when Season 2 is announced',
    'image' => '/img/season-1.webp',
    'theme' => 'The first season of the stone. Missions and broken ages give Season XP, and the XP opens ten fixed rewards on a free track.',
    'points_label' => 'Season XP',

    // points = Season XP needed to reach the step (cumulative)
    'track' => [
        ['step' => 1, 'points' => 30, 'reward' => ['coins' => 20]],
        ['step' => 2, 'points' => 80, 'reward' => ['lives' => 1]],
        ['step' => 3, 'points' => 150, 'reward' => ['coins' => 40]],
        ['step' => 4, 'points' => 250, 'reward' => ['frame' => 'copper']],
        ['step' => 5, 'points' => 380, 'reward' => ['coins' => 60]],
        ['step' => 6, 'points' => 540, 'reward' => ['lives' => 2]],
        ['step' => 7, 'points' => 730, 'reward' => ['coins' => 80]],
        ['step' => 8, 'points' => 950, 'reward' => ['skin' => 'copper_dawn']],
        ['step' => 9, 'points' => 1200, 'reward' => ['coins' => 100]],
        ['step' => 10, 'points' => 1500, 'reward' => ['title' => 'Dawnbreaker']],
    ],

    'frames' => [
        'copper' => ['title' => 'Copper frame', 'description' => 'A copper frame around your name on the board.', 'color' => '#c97a4a'],
    ],
    'trails' => [],
    'skins' => [
        ['key' => 'copper_dawn', 'title' => 'Copper Dawn Mark', 'description' => 'Copper sparks at first light. Only on the Season 1 track.', 'color' => '#d9864a', 'accent' => '#ffe0b0'],
    ],

    'carries_over' => 'Flint, Workshop purchases, marks, relics, Echoes and achievements stay with you for good. Only Season XP and the season track reset.',

    /**
     * Page texts of /seasons. Placeholders: {site} {coin} {points} (points_label), {season}
     * (name before the colon), {short} (name after it), {count} (track steps), {reward} (last
     * reward), {n}/{step} (filled in the page).
     */
    'copy' => [
        'title' => 'Seasons',
        'meta_title' => 'Seasons: {short}',
        'meta_description' => '{season}: the free reward track, its ten steps and how missions and broken ages move you along it.',
        'intro' => 'A season is a set of shared goals in {site}. Missions and broken ages give {points}, and it moves you along a reward track that is the same for everyone and costs nothing.',
        'current_label' => 'Current season',
        'schedule_label' => 'Schedule',
        'track_label' => 'Reward track',
        'track_value' => '{count} steps, free for everyone. There is no paid track.',
        'points_title' => '{points}',
        'points_from' => 'From',
        'points_link' => 'daily and weekly missions',
        'points_and' => 'and from breaking ages',
        'track_title' => 'Season track',
        'track_lead' => 'Every reward is fixed and listed here before you reach it. A step opens when your {points} pass its mark, and its reward is added to your account once. The last step is the {reward}, which is never sold in the Workshop.',
        'progress_total' => '{n} {points}',
        'progress_bar' => '{points} to step {step}',
        'all_reached' => 'Every step of this season is reached.',
        'sign_in' => 'Sign in to see your {points} and the steps you have reached. Your {points} come from missions and from breaking ages.',
        'step_points' => '{n} XP',
        'claimed' => 'Claimed',
        'reached' => 'Reached',
        'carry_title' => 'What carries over',
        'rewards_note' => 'Season rewards have no money value. They cannot be bought, sold, exchanged or sent to another player. {coin} from the track are the same as {coin} earned by playing.',
        'next_title' => 'Coming next',
        'next_lead' => 'These are plans, not promises. There are no dates yet: a season starts when it is ready and tested.',
    ],

    'next' => [
        ['name' => 'Season 2: The Iron Tide', 'status' => 'Coming soon', 'text' => 'A new season track and a new set of relic frames.'],
        ['name' => 'Season 3: The Long Night', 'status' => 'Coming soon', 'text' => 'A season about the offline shift and the Deep Strata.'],
    ],
];
