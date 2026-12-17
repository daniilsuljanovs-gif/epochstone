<?php

/*
|--------------------------------------------------------------------------
| FAQ on the home page
|--------------------------------------------------------------------------
| Groups of questions. Loaded into site.config.php as 'faq'.
|
| Placeholders are filled when the page renders, from site.config.php:
|   {name} {coin} {coin_singular} {descriptor} {support_email} {reply_within}
|   {support_hours} {min_age} {methods} {currency} {taxes} {rivals}
| Only when prices may be shown (shop.guest_visible or a signed-in visitor):
|   {packages} {custom_min} {custom_max}
|
| 'a'      answer for everyone, no prices in it.
| 'a_shop' optional answer with prices, used instead of 'a' when prices may be shown.
| Links: [text](/path), internal paths only.
|
| Numbers in the answers (2 and 12 hours offline, save every 20 seconds, twenty ages) match
| resources/game/economy.json; change them together.
*/

return [
    [
        'title' => 'Gameplay',
        'items' => [
            [
                'q' => 'What kind of game is {name}?',
                'a' => 'An incremental game. You strike a giant stone, hire workers who strike for you, and move through twenty ages of tools. It runs in the browser, on desktop and phone.',
            ],
            [
                'q' => 'Is {name} multiplayer?',
                'a' => 'No. {name} is a single-player game. The rival guilds on the board, {rivals}, are part of the game and are run by it.',
            ],
            [
                'q' => 'Does it end?',
                'a' => 'No. After the Age of Stars come the Deep Strata: Deep 21, Deep 22 and on, with the same rules and bigger numbers.',
            ],
            [
                'q' => 'What happens when I break an age?',
                'a' => 'Rubble, workers and your tool level reset. Echoes, relics, everything bought with {coin}, missions and achievements stay.',
            ],
            [
                'q' => 'Do workers keep going when I close the tab?',
                'a' => 'Yes, for up to 2 hours at half speed. Night Shift raises the limit to 12 hours.',
            ],
            [
                'q' => 'What are seasons, missions and achievements?',
                'a' => 'A season is a free reward track moved forward by missions and broken ages. Every reward is listed in advance on the [Seasons](/seasons) page. Missions are free and give a fixed amount of {coin}; they are on the [Missions](/missions) page. Achievements have four ranks each, and the Gold and Diamond marks of some of them are not sold anywhere: see [Achievements](/achievements).',
            ],
        ],
    ],
    [
        'title' => 'Account',
        'items' => [
            [
                'q' => 'Who can play?',
                'a' => 'Anyone aged {min_age} or older who lives outside the countries listed in the [Terms & Conditions](/legal/terms). Registration checks your date of birth.',
            ],
            [
                'q' => 'Can I delete my account?',
                'a' => 'Yes. Open your account page, choose Close account and confirm. Your profile data are removed, and any {coin} left on the account are lost. Purchases and invoices are kept as long as the law requires. The [Privacy Policy](/legal/privacy) has the details.',
            ],
            [
                'q' => 'Is my progress saved?',
                'a' => 'Yes, on our server, every 20 seconds and on every age break.',
            ],
            [
                'q' => 'How do I reach support and how fast do you answer?',
                'a' => 'Write to {support_email} or use the [contact form](/contact). We answer within {reply_within}. Support works {support_hours}.',
            ],
        ],
    ],
    [
        'title' => '{coin} and payments',
        'items' => [
            [
                'q' => 'What is {coin}?',
                'a' => 'The in-game currency. You can buy it in fixed packages or earn it in the game: for every broken age, for missions, for season rewards and for Guild Rank milestones. You pay once by card ({methods}) on the secure page of our payment provider, with 3-D Secure where your bank uses it. It is never a subscription, and card details never reach this site.',
                'a_shop' => 'The in-game currency. Open the [shop](/shop) and pick a package: {packages}. You can also enter your own amount from {custom_min} to {custom_max}. Prices are in {currency}, {taxes}. You can also earn {coin} in the game: for every broken age, for missions, for season rewards and for Guild Rank milestones. You pay once by card ({methods}) on the secure page of our payment provider, and it is never a subscription.',
            ],
            [
                'q' => 'What can I buy with {coin}?',
                'a' => 'Permanent upgrades, abilities, perks, cosmetic marks and Time Flasks. Every item shows its exact effect and price. There are no random rewards: no chests, spins, bets or prize draws.',
            ],
            [
                'q' => 'Where is my invoice? What shows on my card statement?',
                'a' => 'After each purchase we email you an invoice, and every invoice is also in your account under Payments as a PDF. The charge shows on your card statement as {descriptor}. Invoices cover purchases only, so {coin} earned in the game have none.',
            ],
            [
                'q' => 'Can I get a refund?',
                'a' => '{coin} is credited right after payment, so a purchase cannot be cancelled once delivered. Duplicate charges, failed deliveries and cases where the law requires it are refunded, as the [Refund & Cancellation Policy](/legal/refund) explains.',
            ],
            [
                'q' => 'Can I sell or transfer {coin}?',
                'a' => 'No. {coin} has no cash value and cannot be withdrawn, exchanged or sent to another account. That includes {coin} earned in the game.',
            ],
        ],
    ],
    [
        'title' => 'Technical',
        'items' => [
            [
                'q' => 'What do I need to play?',
                'a' => 'A current browser: Chrome, Edge, Firefox or Safari, on a computer, phone or tablet. Nothing to install.',
            ],
        ],
    ],
];
