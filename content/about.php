<?php

/**
 * About page (/about, resources/views/legal/about.blade.php). Words of the world only. Numbers come from
 * resources/game/economy.json and the config, filled in by the template into the placeholders:
 *   {name} site name, {coin} currency, {rivals} rival names, {rival_count} number of rivals in words,
 *   {crust} Crust of age 1, {cost_growth} price growth of a worker, {milestones} first x2 milestones,
 *   {milestone_max} last milestone, {echo_gain} Echoes per age number, {echo_pct} bonus of one Echo,
 *   {offline_base} / {offline_max} offline limit in hours, {offline_eff} offline efficiency,
 *   {flint_cap} daily limit of earned Flint, {fault_mult} Fault Line multiplier, {workers} number of
 *   worker kinds in words, {ages} number of built ages in words.
 */
return [
    'meta' => [
        'title' => 'About {name}',
        'description' => 'How an age works, what you can buy with {coin}, who makes the game.',
    ],

    // Wide picture at the top (shown only when the file exists).
    'lead' => [
        'src' => '/img/site-about.webp',
        'alt' => 'The stone in the Hollow, struck by the tools of many ages',
        'caption' => 'The stone in the Hollow. Every age comes to it with its best tools.',
    ],

    'game' => [
        'title' => 'The game',
        'paragraphs' => [
            '{name} is an incremental game about one stone and the people who tried to break it. It runs in your browser, so there is nothing to install.',
            'You start in the Age of Sticks with a fire-hardened stick and end in the Age of Stars with a hammer of light. After that, the Deep Strata go on without end. It is a single-player game: {rival_count} rival guilds, {rivals}, work the other faces of the stone, and the game runs them.',
        ],
        // Tools shown beside the text: ages by number, names and pictures come from economy.json.
        'tour' => [1, 5, 10, 15, 20],
        'tour_caption' => 'Five of the {ages} built tools, from the first age to the last.',
    ],

    'world' => [
        'title' => 'The world and the seasons',
        'paragraphs' => [
            'The stone stood in the Hollow before the first fire was lit. Its story is told in six short chapters on the [Lore](/lore) page, with a reference to every age.',
            'Play is grouped into seasons. The current one is on the [Seasons](/seasons) page: a free reward track for every player, moved forward by [missions](/missions). Lifetime goals with four ranks are on the [Achievements](/achievements) page. Season and achievement rewards have no money value and cannot be bought, sold or transferred.',
        ],
    ],

    'age' => [
        'title' => 'How an age works',
        'steps' => [
            ['title' => 'Strike.', 'text' => 'Every hit on the stone deals damage and turns it into Rubble. A glowing Fault Line takes {fault_mult} times the damage.'],
            ['title' => 'Hire.', 'text' => '{workers} kinds of workers strike for you. Each one costs {cost_growth} more than the last one of its kind, and its output doubles at {milestones}, and again at later marks up to {milestone_max}.'],
            ['title' => 'Break the Age.', 'text' => 'The first Crust is {crust}. When it falls to zero, a piece of the stone breaks away. You move to the next age with new tools and keep the Echoes.'],
            ['title' => 'Keep the Echoes.', 'text' => 'Breaking an age gives at least {echo_gain} Echoes per age number, more if you keep striking the crack. Every Echo adds {echo_pct} to all damage, for good.'],
            ['title' => 'Leave and return.', 'text' => 'Workers keep going while the tab is closed, at {offline_eff} speed, for up to {offline_base} hours. Night Shift raises the limit up to {offline_max} hours.'],
        ],
    ],

    'flint' => [
        'title' => 'What {coin} buys',
        'intro' => 'Every item has a fixed price in {coin} and a fixed effect, and you see both before you buy. A few examples:',
        // Item keys from site.config.php game.items; icons from /img/icons and /img/skins.
        'examples' => ['grip', 'night_shift', 'work_song', 'gilded', 'time_flask'],
        'outro' => 'Upgrades, abilities, perks and marks are permanent and stay on your account when you break an age. Time Flasks are used up. {coin} is also earned in the game: for every broken age, for missions, for season rewards and for Guild Rank milestones, up to {flint_cap} earned {coin} a day.',
    ],

    // Plans, without dates (PLAYBOOK 2 and 6).
    'plans' => [
        'title' => 'What is next',
        'intro' => 'These are plans, not promises. Each one comes out when it is ready and tested, and some may change on the way.',
        'items' => [
            ['title' => 'Season 2: The Iron Tide.', 'text' => 'Coming soon. A new reward track. The [Seasons](/seasons) page lists the plan, without dates.'],
            ['title' => 'More relic sets.', 'text' => 'Coming soon. New relics for the Hall of Relics.'],
            ['title' => 'A Hall of Relics share card.', 'text' => 'Coming soon. A picture of your relics to show to friends.'],
        ],
    ],

    'company' => [
        'title' => 'Who makes the game',
        'text' => '{name} is made by {company}, a small team that makes browser games. Questions about the game, your account or a payment go to {email}. We answer within {reply}.',
    ],
];
