<?php

/*
|--------------------------------------------------------------------------
| Site configuration
|--------------------------------------------------------------------------
| Everything that differs from one site to another lives here and only here:
| name, domain, company details, support contacts, currency, packages, prices,
| descriptor, forbidden countries, legal document versions, look (theme), hero
| media and the whole game economy (items, rivals, ladder, earning, levels).
| Page texts live in content/*.php (loaded below). Code, pages and legal
| templates read these values through config('site.*').
|
| Placeholders (COMPANY NAME, COMPANY ADDRESS, COMPANY NUMBER, ...) are allowed
| until the real company details are known.
|
| Template values below are neutral examples for a generic arena game. A new site
| replaces names, prices and numbers from its BRIEF.md (docs/PLAYBOOK.md, tasks/NEW-SITE.md).
*/

return [

    // Public name of the site and the game. new-site.ps1 replaces it.
    'name' => 'Epochstone',

    // Short line under the name (header, meta description, emails).
    'tagline' => 'One stone. Twenty ages. Keep striking.',

    // Domain without protocol. new-site.ps1 replaces it.
    'domain' => 'epochstone-game.com',

    // Seller. Must match the acquirer application letter for letter.
    'company' => [
        'name' => 'CUR NOVA LTD',
        'number' => '17240836',
        'address' => 'Dept 6831, 196 High Road, Wood Green, London, N22 8HH',
        'country' => 'United Kingdom',
        'vat' => null, // VAT number, null if the company has none
    ],

    // Support contacts. The email must be on the site domain.
    'support' => [
        'email' => 'info@epochstone-game.com',
        'hours' => 'Monday to Friday, 09:00 to 18:00 (CET)',
        'reply_within' => '2 business days',
    ],

    // Address the emails are sent from (domain of the site).
    'mail_from' => [
        'address' => 'no-reply@epochstone-game.com',
        'name' => 'Epochstone',
    ],

    // Law and supervision. Fill in together with the company details.
    'legal' => [
        'governing_law' => 'England and Wales',
        'courts' => 'the courts of England and Wales',
        'supervisory_authority' => 'Information Commissioner\'s Office (ICO), United Kingdom',
        'min_age' => 18,
        // Data retention, shown in the Privacy Policy. Check with a lawyer.
        'retention' => [
            'account' => 'while the account is open and up to 30 days after it is closed',
            'payments' => 'for the period required by accounting and tax law of England and Wales',
            'support' => 'up to 24 months after the request is resolved',
            'logs' => 'up to 90 days',
            'consents' => 'while the account is open and afterwards for as long as claims related to it can be brought',
        ],
    ],

    // Look of the site. Colours override the CSS variables of resources/css/app.css (printed into
    // <head> by app.blade.php), so a site changes its palette here without touching components.
    // Key = name of the colour token in app.css @theme without "--color-". One accent, one
    // characteristic heading font per site (PLAYBOOK 4a, docs/DESIGN-REGISTRY.md): never repeat
    // the previous site. Fonts: woff2 in resources/fonts, families in vite.config.ts and app.css.
    // Epochstone (task 16, "ember dusk", after the reviewer found the limestone catalogue dry):
    // warm charcoal and dusk, the glowing seam of the stone as the one motif. Accent: ember
    // orange running into seam gold (never a plain yellow button).
    // Headings Cinzel 700, the carved capitals the game already uses; text Inter.
    'theme' => [
        'colors' => [
            'canvas' => '#14100d',     // warm charcoal, page background
            'panel' => '#211913',      // raised surface, "warm stone"
            'deep' => '#0c0907',       // darkest tone (footer, the deepest ages)
            'edge' => '#3d2d21',       // hairlines and borders
            'ink' => '#f6eadb',        // text
            'dim' => '#c4b19b',        // secondary text
            'brand' => '#ff8c3a',      // ember, the one accent (buttons, links)
            'brand-ink' => '#1d0b02',  // text on the accent
            'brand-soft' => '#ffd27a', // seam gold: the light inside the stone, glows
            'brand-2' => '#e0703a',    // firelight of the early ages (game)
            'glow' => '#c4492f',       // torch red for atmospheres (game)
        ],
        'fonts' => [
            'display' => 'Cinzel',
            'text' => 'Inter',
        ],
        // Last line of the footer (site-footer.tsx).
        'colophon' => 'Set in Cinzel and Inter.',
        // Colour of the browser UI on phones (<meta name="theme-color">): the dusk of the hero.
        'browser' => '#14100d',
    ],

    // Price currency. Payments are one-time, there are no subscriptions.
    'currency' => [
        'code' => 'EUR',
        'symbol' => '€',
        'taxes_note' => 'Taxes included',
    ],

    // In-game currency. Virtual, no monetary value, cannot be withdrawn or transferred.
    // The name comes from the brief (never the currency name of an earlier site).
    'coin' => [
        'name' => 'Flint',
        'singular' => 'Flint',
    ],

    // Shop for guests. false: prices, packages and the item catalog are shown only after login,
    // /shop and /checkout send guests to the login page (owner's decision 2026-12-02, PLAYBOOK 1).
    // Note: the acquirer checklist wants prices visible; re-check before the review.
    'shop' => [
        'guest_visible' => false,
    ],

    // Inner pages: the picture of the first screen (LCP) is preloaded from the server HTML, so it is
    // not discovered only after the app script (app.blade.php). Key = URL path without the slash.
    // boot: the server HTML also paints that backdrop (dim, like WorldIntro) until React takes over.
    'page_preload' => [
        'lore' => ['srcset' => '/img/site-bg-960.avif 960w, /img/site-bg.avif 1920w', 'sizes' => '(max-width: 40rem) 50vw, 100vw', 'type' => 'image/avif', 'boot' => '/img/site-bg-960.webp'],
        'seasons' => ['srcset' => '/img/season-1-960.webp 960w, /img/season-1.webp 1920w', 'sizes' => '(max-width: 40rem) 50vw, 100vw', 'type' => 'image/webp', 'boot' => '/img/season-1-960.webp'],
        'missions' => ['srcset' => '/img/world/missions-bg-960.webp 960w, /img/world/missions-bg.webp 1920w', 'sizes' => '(max-width: 40rem) 50vw, 100vw', 'type' => 'image/webp', 'boot' => '/img/world/missions-bg-960.webp'],
        'achievements' => ['srcset' => '/game/eras/era-20-960.webp 960w, /game/eras/era-20.webp 1920w', 'sizes' => '(max-width: 40rem) 50vw, 100vw', 'type' => 'image/webp', 'boot' => '/game/eras/era-20-960.webp'],
        'about' => ['srcset' => '/img/site-about-800.webp 800w, /img/site-about.webp 1600w', 'sizes' => '(min-width: 72rem) 64rem, 100vw', 'type' => 'image/webp', 'boot' => '/img/site-about-800.webp'],
    ],

    // Home page hero (task 16, bright 3D art): the dusk valley of the Hollow, the stone standing in
    // the middle; the visitor strikes it (components/epoch/hero.tsx). The valley (poster) and the
    // uncracked stone (LCP) are painted from the server HTML (partials/hero-boot.blade.php). Built
    // from art/raw by logs/16-work/rebuild-3d.py; the crack stages load after the page.
    // 'hills' (an optional layer over the sky) is not used with this art.
    'hero' => [
        'poster' => '/img/hero/sky-960.webp',
        'poster_set' => '/img/hero/sky',
        'poster_widths' => [640, 960, 1440, 1920],
        'poster_size' => [1920, 1072],
        'poster_sizes' => '100vw',
        'poster_alt' => '',
        'stone' => [
            'set' => '/img/hero/stone',
            'widths' => [480, 720, 960],
            'sizes' => '(min-width: 1024px) min(58svh, 38rem), (min-width: 640px) 52svh, 74vw',
            'alt' => 'The stone of the Hollow, banded like a cut tree, a seam of light across it',
        ],
        'stages' => ['stone-crack-1', 'stone-crack-2', 'stone-heart'],
        // "60 seconds in an age" block: a recording of the real game (tests/record-gameplay.mjs).
        'gameplay' => [
            'mp4' => '/video/gameplay.mp4',
            'webm' => '/video/gameplay.webm',
            'poster' => '/img/landing/gameplay-poster-806',
            'size' => [806, 463],
        ],
    ],

    // Scroll metaphor of the home page (task 14): the page is a core drilled down through the
    // stone, one layer per age. A layer is metres_per_age thick, times the factor of the age's
    // group and material (resources/game/economy.json ages[].group, ages[].material), so the
    // ages of energy lie thicker than the ages of wood. App\Support\EpochHome turns this into the
    // depth (metres from the surface) shown in the side rail, the plate heads and the age column.
    // A look of the page only: the game has no metres.
    'landing' => [
        'metres_per_age' => 160,
        'group_factor' => ['ancient' => 0.75, 'classic' => 1.0, 'industrial' => 1.3, 'future' => 1.6],
        'material_factor' => ['wood' => 0.8, 'stone' => 0.9, 'metal' => 1.0, 'energy' => 1.15],
    ],

    // Home page FAQ: groups of questions with {placeholders} filled from this config.
    'faq' => require __DIR__.'/content/faq.php',

    // Fixed packages. price is in cents of currency.code.
    'packages' => [
        // BRIEF 6: 100 Flint = 1 EUR.
        ['key' => 'pebble', 'title' => 'Pebble', 'coins' => 500, 'price' => 499],
        ['key' => 'cobble', 'title' => 'Cobble', 'coins' => 1100, 'price' => 999, 'badge' => '+10% Flint'],
        ['key' => 'boulder', 'title' => 'Boulder', 'coins' => 2400, 'price' => 1999, 'badge' => 'Popular'],
        ['key' => 'monolith', 'title' => 'Monolith', 'coins' => 6500, 'price' => 4999, 'badge' => 'Best value'],
    ],

    // Custom amount top-up. min and max are in cents, rate is coins per 1 unit of currency.
    'custom_amount' => [
        'enabled' => true,
        'min' => 500,
        'max' => 50000,
        'coins_per_unit' => 100,
    ],

    // Text on the cardholder statement.
    'descriptor' => 'EPOCHSTONE-GAME.COM',

    // Payment driver: demo (test page, no real money) or the provider driver later.
    'payment' => [
        'driver' => env('PAYMENT_DRIVER', 'demo'),
        'methods' => ['Visa', 'Mastercard'],
    ],

    // Invoices: sequential numbers PREFIX-000001.
    'invoice' => [
        'prefix' => 'INV',
        'pad' => 6,
        'vat_rate' => null, // null means "taxes included" note instead of a VAT line
    ],

    // ISO 3166-1 alpha-2 codes. Removed from country lists and rejected by the server.
    'forbidden_countries' => [
        'SD', // Sudan
        'CD', // DR Congo
        'IR', // Iran
        'ML', // Mali
        'MM', // Myanmar
        'KP', // North Korea
        'SS', // South Sudan
        'SY', // Syria
        'YE', // Yemen
        'AF', // Afghanistan
        'BY', // Belarus
        'CF', // Central African Republic
        'CU', // Cuba
        'HT', // Haiti
        'IQ', // Iraq
        'RU', // Russia
        'SO', // Somalia
        'VE', // Venezuela
        'ZW', // Zimbabwe
    ],

    // Versions of the legal documents. A change of version is stored with each consent.
    'documents' => [
        'terms' => ['version' => '1.0', 'date' => '2026-12-02'],
        'privacy' => ['version' => '1.0', 'date' => '2026-12-02'],
        'cookies' => ['version' => '1.0', 'date' => '2026-12-02'],
        'refund' => ['version' => '1.0', 'date' => '2026-12-02'],
        'delivery' => ['version' => '1.0', 'date' => '2026-12-02'],
    ],

    // Game: catalog of items bought with the virtual currency. Every item has a fixed price
    // and a known effect. No random rewards. Prices are in currency units of the game (coin.name).
    'game' => [
        // false: /play only after login (no guest demo, PLAYBOOK 1).
        'guest_demo' => false,

        // Missions, achievements (with honours skins) and the current season, see content/.
        'missions' => require __DIR__.'/content/missions.php',
        'achievements' => require __DIR__.'/content/achievements.php',
        'season' => require __DIR__.'/content/season.php',

        'title' => 'Epochstone',
        // Numbers of the game itself (formulas, ages, events, abilities, shop effects) live in
        // resources/game/economy.json: the game and the server read that one file (BRIEF 3).

        // Flint earned in play (BRIEF 6.6): 10 + n for breaking age n (once per account), missions
        // and achievement ranks. At most daily_cap per UTC day; Guild Rank milestones and the season
        // track do not count against the cap. Earned Flint is stored with source "earned" and never
        // appears on invoices.
        'earn' => [
            'per_age_base' => 10,
            'per_day_max' => 200,
            'capped_types' => ['age_reward', 'mission_reward', 'achievement_reward'],
        ],

        // Guild Rank (BRIEF 5.3) = floor(log10(lifetime damage) * 2) - 4, 1..50. Fixed rewards at
        // these ranks, granted once by the server: coins and/or a rank mark (never sold).
        'guild_ranks' => [
            5 => ['coins' => 20],
            10 => ['coins' => 30],
            15 => ['coins' => 40],
            20 => ['coins' => 50, 'item' => 'rank_bronze'],
            30 => ['coins' => 80],
            40 => ['coins' => 100, 'item' => 'rank_starlit'],
            50 => ['coins' => 150],
        ],
        // Marks for Guild Rank, never sold (award "rank").
        'rank_skins' => [
            ['key' => 'rank_bronze', 'title' => 'Bronze Guild Mark', 'description' => 'Bronze sparks and warm numbers. Guild Rank 20.', 'rank' => 20, 'color' => '#c98a4a', 'accent' => '#f3c99a'],
            ['key' => 'rank_starlit', 'title' => 'Starlit Guild Mark', 'description' => 'Pale starlight sparks. Guild Rank 40.', 'rank' => 40, 'color' => '#cbd5f5', 'accent' => '#ffffff'],
        ],

        // Shop for Flint (BRIEF 6). Fixed price, fixed effect, nothing random. Effects (percent,
        // seconds) are in economy.json -> shop / abilities; these lines are what the player buys.
        'items' => [
            // 6.1 Permanent upgrades: price per level.
            ['key' => 'grip', 'type' => 'upgrade', 'title' => 'Hardened Grip', 'description' => '+25% strike damage per level.', 'prices' => [150, 250, 400, 600, 900]],
            ['key' => 'steady_hands', 'type' => 'upgrade', 'title' => 'Steady Hands', 'description' => '+10% worker damage per level.', 'prices' => [150, 220, 320, 450, 650, 900, 1200]],
            ['key' => 'keen_eye', 'type' => 'upgrade', 'title' => 'Keen Eye', 'description' => 'Fault Lines 10% more often and 1 s longer per level.', 'prices' => [120, 200, 320, 500, 750]],
            ['key' => 'long_memory', 'type' => 'upgrade', 'title' => 'Long Memory', 'description' => 'Each Echo 25% stronger per level (2% becomes 2.5%, and so on).', 'prices' => [300, 500, 800, 1200]],
            ['key' => 'night_shift', 'type' => 'upgrade', 'title' => 'Night Shift', 'description' => '+2 h to the offline limit per level (2 h up to 12 h).', 'prices' => [120, 180, 260, 360, 500]],
            ['key' => 'head_start', 'type' => 'upgrade', 'title' => 'Head Start', 'description' => '10 free first workers per level at the start of every age; from level 4 also 10 second workers.', 'prices' => [200, 300, 450, 650, 900]],
            ['key' => 'quarry_ledger', 'type' => 'upgrade', 'title' => 'Quarry Ledger', 'description' => '+10% Rubble from damage per level.', 'prices' => [150, 240, 360, 520, 750]],
            // 6.2 Abilities: bought once, used in the game with a cooldown.
            ['key' => 'fire_rush', 'type' => 'ability', 'title' => 'Fire Rush', 'description' => 'Strikes x5 for 15 s. Cooldown 5 min. Free from the Age of Flint.', 'price' => 0, 'from_age' => 2],
            ['key' => 'work_song', 'type' => 'ability', 'title' => 'Work Song', 'description' => 'Workers x3 for 30 s. Cooldown 8 min.', 'price' => 400],
            ['key' => 'rockfall', 'type' => 'ability', 'title' => 'Rockfall', 'description' => '60 s of worker damage at once. Cooldown 10 min.', 'price' => 600],
            ['key' => 'tireless_hands', 'type' => 'ability', 'title' => 'Tireless Hands', 'description' => '10 strikes per second by themselves for 60 s. Cooldown 15 min.', 'price' => 900],
            // 6.3 Perks: bought once, one is active, changed between ages.
            ['key' => 'patient_stone', 'type' => 'perk', 'title' => 'Patient Stone', 'description' => 'Offline work at 75% instead of 50%.', 'price' => 500],
            ['key' => 'sharp_start', 'type' => 'perk', 'title' => 'Sharp Start', 'description' => 'All damage x2 for the first 90 s of every age.', 'price' => 500],
            ['key' => 'echo_chamber', 'type' => 'perk', 'title' => 'Echo Chamber', 'description' => '+10% Echoes when you break an age.', 'price' => 700],
            // 6.4 Breaker's Marks: look of the strike only (sparks and damage numbers).
            ['key' => 'plain', 'type' => 'skin', 'title' => 'Quarry Mark', 'description' => 'Plain stone dust and parchment numbers.', 'price' => 0, 'color' => '#efe3cc', 'accent' => '#b4a68f'],
            ['key' => 'ember', 'type' => 'skin', 'title' => 'Ember Mark', 'description' => 'Glowing coals in every strike.', 'price' => 300, 'color' => '#f26b3a', 'accent' => '#ffc48a'],
            ['key' => 'frost', 'type' => 'skin', 'title' => 'Frost Mark', 'description' => 'Cold blue chips and frost numbers.', 'price' => 300, 'color' => '#8cc8f0', 'accent' => '#e6f6ff'],
            ['key' => 'verdigris', 'type' => 'skin', 'title' => 'Verdigris Mark', 'description' => 'Old copper green sparks.', 'price' => 350, 'color' => '#5fb39a', 'accent' => '#c8f0de'],
            ['key' => 'ink', 'type' => 'skin', 'title' => 'Ink Mark', 'description' => 'Dark ink drops with a violet edge.', 'price' => 350, 'color' => '#6b5fb0', 'accent' => '#d6ccff'],
            ['key' => 'rosequartz', 'type' => 'skin', 'title' => 'Rose Quartz Mark', 'description' => 'Pink crystal shards.', 'price' => 450, 'color' => '#f0a0b8', 'accent' => '#ffe4ee'],
            ['key' => 'aurora', 'type' => 'skin', 'title' => 'Aurora Mark', 'description' => 'Green and violet light in the dust.', 'price' => 600, 'color' => '#7fe0b0', 'accent' => '#c8a0ff'],
            ['key' => 'obsidian', 'type' => 'skin', 'title' => 'Obsidian Mark', 'description' => 'Black glass with a red core.', 'price' => 600, 'color' => '#3a2a30', 'accent' => '#ff6a4a'],
            ['key' => 'gilded', 'type' => 'skin', 'title' => 'Gilded Mark', 'description' => 'Gold leaf in every strike.', 'price' => 900, 'color' => '#f2b544', 'accent' => '#fff0c0'],
            // 6.5 Consumable: 2 hours of current worker damage at once, at most 3 bought per UTC day.
            ['key' => 'time_flask', 'type' => 'flask', 'title' => 'Time Flask', 'description' => 'Two hours of your current worker damage as Rubble, at once. Kept until used.', 'price' => 150, 'max_stock' => 9, 'per_day' => 3],
        ],

        // Rival guilds (BRIEF 5.1): three guilds strike other faces of the same stone. The game is
        // single-player: rivals are run by the game and never presented as people (no "online",
        // "real players" or "multiplayer"), and they are called rivals without an AI marker.
        // Their weekly progress is computed by the server (economy.json -> rivals).
        'bots' => [
            ['key' => 'redhand', 'name' => 'Redhand Lodge', 'style' => 'sprinter', 'color' => '#c4492f', 'sprite' => 'rival-redhand'],
            ['key' => 'ninefold', 'name' => 'Ninefold Brotherhood', 'style' => 'steady', 'color' => '#8fa3b8', 'sprite' => 'rival-ninefold'],
            ['key' => 'quiethammer', 'name' => 'Quiet Hammer Co.', 'style' => 'bursts', 'color' => '#7fae6b', 'sprite' => 'rival-quiethammer'],
        ],
        // All time board ladder: rival guilds with a fixed depth (age + crack), so the board always
        // shows a top 10 and is never empty. No dates, no history, never presented as people.
        'ladder' => [
            ['key' => 'ninefold', 'name' => 'Ninefold Brotherhood', 'age' => 27, 'crack' => 0.41, 'echoes' => 860],
            ['key' => 'saltmarsh', 'name' => 'Saltmarsh Cutters', 'age' => 24, 'crack' => 0.18, 'echoes' => 690, 'color' => '#6fa0a8'],
            ['key' => 'quiethammer', 'name' => 'Quiet Hammer Co.', 'age' => 22, 'crack' => 0.77, 'echoes' => 560],
            ['key' => 'redhand', 'name' => 'Redhand Lodge', 'age' => 19, 'crack' => 0.52, 'echoes' => 410],
            ['key' => 'greyvault', 'name' => 'Greyvault Masons', 'age' => 17, 'crack' => 0.30, 'echoes' => 330, 'color' => '#9a948a'],
            ['key' => 'emberwardens', 'name' => 'Ember Wardens', 'age' => 14, 'crack' => 0.64, 'echoes' => 215, 'color' => '#e0703a'],
            ['key' => 'longchisel', 'name' => 'The Long Chisel', 'age' => 12, 'crack' => 0.12, 'echoes' => 150, 'color' => '#c9a86a'],
            ['key' => 'sixthseam', 'name' => 'Sixth Seam Society', 'age' => 9, 'crack' => 0.85, 'echoes' => 90, 'color' => '#b08ac8'],
            ['key' => 'lantern', 'name' => 'Lantern Crew', 'age' => 7, 'crack' => 0.40, 'echoes' => 50, 'color' => '#e8c66a'],
            ['key' => 'oldledge', 'name' => 'Old Ledge Company', 'age' => 4, 'crack' => 0.66, 'echoes' => 16, 'color' => '#a07850'],
        ],
    ],

    // Test account for the acquirer reviewer (created by the seeder).
    'reviewer' => [
        'email' => env('REVIEWER_EMAIL', 'reviewer@epochstone-game.com'),
        'password' => env('REVIEWER_PASSWORD'), // only in .env
    ],
];
