<?php

/**
 * Texts of the account pages that explain the game balance (page /account/wallet).
 * Placeholder {coin} is filled in the page. Earned in play = what the server pays for broken
 * ages, Guild Rank, missions, achievements and season steps (source "earned").
 */
return [
    'wallet' => [
        'title' => 'Balance history',
        'meta_description' => 'History of your in-game balance: top-ups, rewards earned in play and Workshop purchases.',
        'balance_label' => 'Current balance:',
        'balance_note' => 'Every change of your balance is listed below.',
        'purchased_label' => 'Purchased',
        'purchased_text' => '{coin} bought with a payment, listed with their invoices under Payments.',
        'earned_label' => 'Earned in play',
        'earned_text' => 'age, Guild Rank, mission, achievement and season rewards. They are not paid for, so they have no invoice and cannot be refunded, cashed out or transferred.',
        'spent_label' => 'Spent',
        'spent_text' => 'items bought in the Workshop.',
    ],

    // Page /shop (signed in only while shop.guest_visible is false).
    'shop' => [
        'title' => 'Prices',
        'meta_description' => 'Flint packages with fixed prices, taxes included. One-time payments, never a subscription, custom amount available.',
        'heading' => '{coin} packages',
        'lead' => '{coin} buys Workshop upgrades, abilities, perks, Breaker\'s Marks and Time Flasks in the game. Every item has a fixed price and a known effect. Choose a package or enter your own amount.',
    ],
];
