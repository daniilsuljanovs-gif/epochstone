<?php

/*
|--------------------------------------------------------------------------
| Epochstone home page: texts and the scroll metaphor
|--------------------------------------------------------------------------
| Read by App\Support\Site::home() and passed to resources/js/pages/welcome.tsx as `home`.
| Layout: tasks/14-landing-epochstone.md, docs/DESIGN-REGISTRY.md (Epochstone column):
| a museum catalogue of a core drilled through the stone. Every block is a "plate" with a
| number, the layer it was taken from and its depth in metres. Components hold no copy of their
| own; "Create account" and "Sign in" stay fixed in the code.
|
| Numbers are never typed here: placeholders are filled in the browser from the `epoch` prop
| (App\Support\EpochHome, read from resources/game/economy.json) and the site config:
|   site    {name} {coin} {min_age} {currency} {taxes} {cheapest}
|   game    {crust} Crust of the first age, {crust_growth}, {ages} hand-built ages,
|           {milestones} "10, 25, 50 and 100", {per_echo} "2%", {fault_mult} "10",
|           {cost_growth} "15%", {heart_nodes} "5", {heart_every} "10", {echo_max} multiplier
|           after age 20 at the least Echoes, {marks} number of marks, {rivals} rival guilds,
|           {offline_hours}, {offline_pct}, {bottom} metres to the floor of the last hand-built age
|
| Tone (docs/PLAYBOOK.md section 6): short sentences, museum captions. No "immersive",
| "unleash", "seamless", no exclamation marks. Rivals are guilds run by the game: never people,
| no "online", "multiplayer", "real players", no player counts, no invented history.
|
| Scroll metaphor: the page is a core. The hero and the field journal sit on the surface, the
| column of the ages goes down through the twenty hand-built layers (site.config.php landing
| sets their thickness), every later plate lies one Deep layer lower, and the last one is the
| Heart Seam of Deep 30. The side rail shows the layer and the depth on screen.
*/

return [
    'meta' => [
        'title' => 'Epochstone: one stone, twenty ages',
        'description' => 'A browser incremental game. Strike an ancient stone with the tools of every age, from sticks to starlight, and break it piece by piece.',
        'shop' => ' Optional {coin} packages with fixed prices, {taxes}.',
        'free' => ' Free account, nothing to install.',
    ],

    // Side rail and plate heads. `layer`: 0 = surface, 1–20 the hand-built ages (the column
    // spans them all), 21 and on = Deep Strata. Labels = the contents list in the rail.
    'scroll' => [
        'label' => 'Depth of the core',
        'contents' => 'Plates',
        'surface' => 'Surface',
        'deep' => 'Deep',
        'age' => 'Age',
        'plate' => 'Plate',
        'metres' => 'm',
        'blocks' => [
            ['id' => 'hero', 'layer' => 0, 'label' => 'The stone'],
            ['id' => 'how-to-play', 'layer' => 0, 'label' => 'Field journal'],
            ['id' => 'ages', 'layer' => 1, 'label' => 'The column'],
            ['id' => 'gameplay', 'layer' => 21, 'label' => 'Viewing window'],
            ['id' => 'cabinet', 'layer' => 22, 'label' => 'Tool cabinet'],
            ['id' => 'shop-items', 'layer' => 23, 'label' => 'Quarry Store'],
            ['id' => 'relics', 'layer' => 24, 'label' => 'Relics'],
            ['id' => 'rivals', 'layer' => 25, 'label' => 'Rival guilds'],
            ['id' => 'progress', 'layer' => 26, 'label' => 'What you keep'],
            ['id' => 'season', 'layer' => 27, 'label' => 'Season'],
            ['id' => 'leaderboard', 'layer' => 28, 'label' => 'Deepest strike'],
            ['id' => 'questions', 'layer' => 29, 'label' => 'Index'],
            ['id' => 'final', 'layer' => 30, 'label' => 'Heart Seam'],
        ],
    ],

    // First screen (task 16). The h1 is the site name (server HTML). The visitor strikes the stone
    // right here: {age} {tool} {left} are filled in by components/epoch/hero.tsx.
    'hero' => [
        'eyebrow' => 'One stone · twenty ages',
        'lead' => 'An incremental game in your browser. Start with a stick and a fire, hire workers, crack the stone and carry its echo into the next age.',
        'note_guest' => 'Free to play. {min_age}+. {coin} is optional and only buys fixed items.',
        'note_user' => 'Free to play. Your stone is where you left it.',
        'play' => 'Back to the stone',
        'prices' => 'See prices',
        'cue' => 'Through the ages',
        'hint' => 'Strike the stone',
        'crust' => 'Crust',
        'strike' => 'strike',
        'strikes' => 'strikes',
        'broken' => '{age} is broken. {left} more ages wait in the game.',
        'again' => 'Strike again: the next age has a harder crust.',
    ],

    // Plate II: field journal. A big live scene in the middle, three numbered entries.
    'how' => [
        'title' => 'How an age goes',
        'italic' => 'field journal',
        'entry' => 'Entry',
        'steps' => [
            ['title' => 'Strike', 'time' => 't+00:00', 'text' => 'Every hit on the stone deals damage and turns it into Rubble. Look for the glowing Fault Line: it takes {fault_mult} times the damage.'],
            ['title' => 'Hire', 'time' => 't+00:40', 'text' => 'Spend Rubble on five kinds of workers. Each one strikes on its own. At {milestones} of a kind, their output doubles.'],
            ['title' => 'Break the Age', 'time' => 't+12:00', 'text' => 'When the Crust falls to zero, a piece of the stone breaks away. Move to the next age with new tools and keep the Echoes: every Echo adds {per_echo} to all damage, for good.'],
        ],
        'scene' => [
            'crust' => 'Crust',
            'dps' => 'per second',
            'fault' => 'Fault Line',
            'echoes' => 'Echoes',
            'break' => 'Break the Age',
            'specimen' => 'Specimen 002 · Age of Flint',
        ],
        'controls_title' => 'Field notes',
        'controls' => [
            ['title' => 'Mouse', 'text' => 'Click the stone to strike. Hold the button for a steady series.'],
            ['title' => 'Phone', 'text' => 'Tap the stone, hold your finger for a series. Workers, tools and abilities sit in tabs below.'],
            ['title' => 'Away', 'text' => 'Workers keep going when the tab is closed: up to {offline_hours} hours at {offline_pct} of their pace.'],
        ],
    ],

    // "Twenty ages" (task 16): a pinned screen, the painting of each age as the background, one age
    // per scroll step, ticks to jump. `italic` is the small line above the title.
    'ages' => [
        'title' => 'Twenty ages',
        'italic' => 'From sticks to starlight',
        'lead' => 'One stone, struck through all of history. Every age brings its own tool, its own five workers and a harder crust.',
        'age' => 'Age',
        'tool' => 'Tool',
        'workers' => 'Workers',
        'heart' => 'Heart Seam',
        'deep_title' => 'Deep Strata',
        'deep_text' => 'After the twentieth age the stone keeps going: the same five workers with a rank, bigger numbers, a Heart Seam every {heart_every} ages.',
    ],

    // Plate IV: recording of a real session (site.config.php hero.gameplay). Hidden while missing.
    'gameplay' => [
        'title' => 'Through the viewing window',
        'italic' => 'sixty seconds, no edits',
        'lead' => 'Recorded in the browser, straight from the game: strikes on the stone in the Age of Dynamite, the workers on the job and the Crust going down.',
        'alt' => 'Recording of the game: strikes on the stone in the Age of Dynamite with the workers on the job',
        'labels' => ['Rec. Age of Dynamite', 'Workers and strikes', 'Recorded in the game'],
        'play' => 'Play the recording',
        'pause' => 'Pause the recording',
    ],

    // Plate V: tool cabinet. Drawers with the Breaker's Marks, the look of the strike.
    'cabinet' => [
        'title' => 'The tool cabinet',
        'italic' => "Breaker's Marks",
        'lead' => 'A mark changes how your strike looks: the sparks, the dust and the colour of the numbers. {marks} marks in all. Pull a drawer.',
        'drawers' => 'Drawers of the cabinet',
        'number' => 'No.',
        'source' => 'Kept in',
        'unlock' => 'How to get it',
        'sources' => [
            'shop' => 'Workshop',
            'rank' => 'Guild Rank',
            'gold' => 'Gold rank',
            'diamond' => 'Diamond rank',
            'season' => 'Season',
        ],
        'note' => 'Marks change the look only. Every mark strikes with the same numbers.',
        'alt' => '{mark}',
    ],

    // Quarry Store: only where the shop may be shown (signed in). Items and prices come from
    // site.config.php game.items, packs from site.config.php packages.
    'shop' => [
        'title' => 'Quarry Store',
        'italic' => 'what {coin} buys',
        'lead' => 'Permanent upgrades, abilities, perks, cosmetic marks and Time Flasks. Every item shows its exact effect and price. There are no random rewards.',
        'groups' => [
            'upgrade' => 'Upgrades',
            'ability' => 'Abilities',
            'perk' => 'Perks',
            'skin' => "Breaker's Marks",
            'flask' => 'Time Flask',
        ],
        'from' => 'from',
        'levels' => '{n} levels',
        'prices_title' => 'Packs of {coin}',
        'prices_lead' => '{coin} is optional. Packs have a fixed amount and price, {taxes}. You pay on the payment provider page; the invoice is in your account.',
        'tag' => 'Lot',
        'buy' => 'Buy',
        'custom_title' => 'Your own amount',
        'custom_note' => 'From {custom_min} to {custom_max}.',
        'custom_cta' => 'Choose an amount',
    ],

    // Plate: relics on plinths, the Heart of the Stone apart.
    'relics' => [
        'title' => 'A relic from every age',
        'italic' => 'the hall of relics',
        'lead' => 'Each broken piece goes to your Hall of Relics: one relic for every two ages, and a special one from each Heart Seam.',
        'heart_title' => 'Heart of the Stone',
        'heart_text' => 'Ages {heart_every}, 20, 30 and on hide a vein of light with {heart_nodes} knots. Strike every knot to free it.',
        'ages' => 'Ages',
        'number' => 'No.',
        'locked' => 'Not yet broken',
        'shown' => 6,
    ],

    // Plate: rival guilds on standards. Lines from CONTENT.md, curves from the server formula.
    'rivals' => [
        'title' => 'Three guilds work the other faces',
        'italic' => 'standards of the Hollow',
        'lead' => 'They strike the same stone from other sides, and they keep their own pace. The weekly board starts again every Monday at 00:00 UTC.',
        'notes' => [
            'redhand' => 'Fast starters. They reach the Age of Powder before most guilds finish their first fire. Then the stone slows them down.',
            'ninefold' => 'Steady and patient. About one age every three and a half hours, every week.',
            'quiethammer' => 'Silent for hours, then two ages in one night.',
        ],
        'styles' => ['sprinter' => 'sprinter', 'steady' => 'steady', 'bursts' => 'in bursts'],
        'pace' => 'Pace',
        'now' => 'Now',
        'age' => 'Age',
        'chart' => 'Depth this week',
        'mon' => 'Mon',
        'sun' => 'Sun',
    ],

    // Plate: what grows, as two measuring rulers. Numbers from economy.json.
    'progress' => [
        'title' => 'The echo grows',
        'italic' => 'what you keep',
        'lead' => 'Break an age at once and it still gives Echoes. Break all {ages} that way and every strike is ×{echo_max} by the Age of Stars. Strike the crack longer and it is more.',
        'age' => 'Age',
        'echo_title' => 'Echo multiplier at the least Echoes',
        'rank_title' => 'Guild Rank',
        'rank_lead' => 'Rank 1 to 50, from all the damage you have ever dealt. Fixed rewards on these ranks, once each.',
        'rank' => 'Rank',
    ],

    // Plate: the season as a grid of its ten steps, numbers and rewards from content/season.php.
    'season' => [
        'italic' => 'the season ledger',
        'lead' => 'Ten free rewards for missions and broken ages: Flint, Time Flasks, a Copper frame, the Copper Dawn mark and the Dawnbreaker title. No dates on the grid: a step opens by Season XP, not by the calendar.',
        'points' => 'Your Season XP:',
        'xp' => 'XP',
        'guest' => 'Sign in to track your Season XP.',
        'all' => 'All season rewards',
        'step' => 'Step',
        'row' => 'Steps {from}–{to}',
        'track_label' => 'Season reward grid',
        'alt' => 'Season art: copper light at dawn over the Hollow',
    ],

    'leaderboard' => [
        'title' => 'Deepest strike',
        'italic' => 'all time, every guild',
        'lead' => 'Every guild on one board: yours, the rival guilds of the Hollow and everyone who keeps the first face. Depth is the age plus how much of its Crust is gone.',
        'surface' => 'Surface',
        'chart_label' => 'Depth of the ten deepest guilds',
        'cols' => ['#', 'Guild', 'Age', 'Crack', 'Echoes'],
        'list_label' => 'The board as a list',
        'you' => 'You',
        'cta_user' => 'Back to the stone',
        'cta_guest' => 'Create account',
    ],

    'faq' => [
        'title' => 'Index',
        'italic' => 'questions, A to Z of the stone',
        'contact_before' => 'Something else?',
        'contact_link' => 'Contact support',
        'contact_after' => ', we reply within {reply_within}.',
    ],

    // The last plate: the Heart Seam at the bottom, the call and the sign-in form under it.
    'final' => [
        'title' => 'The stone is waiting',
        'line' => 'It always is.',
        'lead_guest' => 'A free account is all you need. Your stone, your workers and your relics are saved on our server.',
        'lead_user' => 'Your workers kept striking while you were away.',
        'cta_user' => 'Back to the stone',
        'login_title' => 'Already have an account?',
        'or' => 'or sign in',
        'alt' => 'The heart of the stone: a pillar of banded rock with a vein of light',
    ],

];
