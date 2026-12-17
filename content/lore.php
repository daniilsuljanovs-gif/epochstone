<?php

/**
 * Lore page (/lore). Legend of the world, not real history. Six chapters, then the reference of the
 * ages. The reference rows (age name, tool, five workers, opening event) are read from
 * resources/game/economy.json by the page, so only its heading and intro live here.
 * No past seasons, winners or player numbers. Rivals are guilds run by the game.
 * Each chapter: anchor id, numeral, title, paragraphs; 'tool' = tool picture number (1-20, from
 * /game/tools) for the margin, null = none.
 */
return [
    'title' => 'The Long Strike',
    'meta' => [
        'title' => 'The Long Strike: lore of Epochstone',
        'description' => 'The story of the stone in the Hollow and the ages that tried to split it.',
    ],
    'intro' => 'The story of the stone in the Hollow and the ages that tried to split it.',
    'chapters' => [
        ['id' => 'the-stone-in-the-hollow', 'numeral' => 'I', 'title' => 'The Stone in the Hollow', 'tool' => null, 'paragraphs' => [
            'Before the first fire, the valley called the Hollow already had its stone: taller than forty people standing on each other\'s shoulders, banded like a cut tree, warm to the touch in winter. Nobody saw it arrive. The oldest stories begin with it already there.',
        ]],
        ['id' => 'the-first-strike', 'numeral' => 'II', 'title' => 'The First Strike', 'tool' => 1, 'paragraphs' => [
            'A clan of fire keepers decided the stone was holding something. They beat it with fire-hardened sticks, heated it with fire and cooled it with river water. On the ninth night a piece the size of a child broke away, and inside the crack something glowed gold.',
            'The piece was warm for a year. The clan called that warmth the Echo.',
        ]],
        ['id' => 'what-the-echo-does', 'numeral' => 'III', 'title' => 'What the Echo Does', 'tool' => 5, 'paragraphs' => [
            'Hands that hold a relic strike harder. Every age learned it again: the bronze smiths, the iron quarrymen, the clock makers. Each age broke one piece and passed its echo to the next.',
            'That is why the stone gets harder and the strikes still get stronger.',
        ]],
        ['id' => 'the-guilds', 'numeral' => 'IV', 'title' => 'The Guilds', 'tool' => null, 'paragraphs' => [
            'By the Age of Keeps the stone had four faces and four guilds. Redhand Lodge works fast and loud. The Ninefold Brotherhood keeps one rhythm for years. Quiet Hammer Co. works at night and says nothing.',
            'Your guild, the Hollow Guild, keeps the first face, the one the fire keepers opened.',
        ]],
        ['id' => 'the-heart-seam', 'numeral' => 'V', 'title' => 'The Heart Seam', 'tool' => 10, 'paragraphs' => [
            'In the Age of Steam the crack reached a vein of light running down the middle of the stone. It took five knots of it to pass. Engineers measured the vein and could not find its end.',
            'In the Age of Stars the vein appeared again, brighter.',
        ]],
        ['id' => 'down-without-end', 'numeral' => 'VI', 'title' => 'Down Without End', 'tool' => 20, 'paragraphs' => [
            'After the Age of Stars the stone did not split in two. It went deeper. The guilds call the layers below the Deep Strata and number them.',
            'Nobody knows what is at the bottom. The work goes on.',
        ]],
    ],

    // Wide pictures between chapters: each is shown after the chapter with its id
    // ('small' is the copy for phones). Pictures that do not exist are not shown.
    'figures' => [
        [
            'after' => 'the-stone-in-the-hollow',
            'src' => '/img/lore-fall.webp',
            'small' => '/img/lore-fall-800.webp',
            'alt' => 'The great stone standing in the Hollow',
            'caption' => 'The stone in the Hollow.',
        ],
        [
            'after' => 'what-the-echo-does',
            'src' => '/img/lore-ages.webp',
            'small' => '/img/lore-ages-800.webp',
            'alt' => 'Tools of many ages laid side by side',
            'caption' => 'Each age came with its best tools.',
        ],
        [
            'after' => 'the-heart-seam',
            'src' => '/img/lore-heart.webp',
            'small' => '/img/lore-heart-800.webp',
            'alt' => 'A vein of light in the heart of the stone',
            'caption' => 'The vein of light in the Heart Seam.',
        ],
    ],

    // Reference of the ages at the end of the page; rows come from economy.json.
    'ages_reference' => [
        'title' => 'Ages reference',
        'intro' => 'Every age has its own tool, its own five workers and its own opening event. After the twentieth, the stone keeps going down: each Deep Stratum has the same rules and bigger numbers.',
        'columns' => ['Age', 'Tool', 'Workers', 'Opens with'],
        'deep_row' => ['Deep Stratum N', 'The last tool, upgraded again and again', 'The same five workers', 'Nothing new, only deeper'],
        // Names of the events by their key in economy.json (events and abilities that open on an age).
        'events' => [
            'fault_line' => 'Fault Lines',
            'fire_rush' => 'Fire Rush ability',
            'geode' => 'Geode Pockets',
            'hardened_vein' => 'Hardened Veins',
            'quake_night' => 'Quake Night',
            'heart_seam' => 'Heart Seam',
        ],
        'no_event' => 'No new event',
    ],
];
