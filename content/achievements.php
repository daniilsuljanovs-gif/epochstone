<?php

/**
 * Achievements (page /achievements, Workshop Honours, age-break window). BRIEF 8.2.
 * metric: lifetime counter kept by the server (EpochService -> GameProgress):
 *   ages_broken, strikes, workers_hired, echoes_earned, fault_lines, night_work (hours of offline
 *   work collected), heart_seams, deep_ages.
 * Rewards: Bronze 25 Flint, Silver 50 Flint and a title (both inside the daily limit of earned
 * Flint); Gold and Diamond of three achievements unlock marks that are not sold (honours).
 * Badge picture: public/img/achievements/ach-<key>.webp.
 */
return [
    'ranks' => ['bronze' => 'Bronze', 'silver' => 'Silver', 'gold' => 'Gold', 'diamond' => 'Diamond'],
    /**
     * Page texts of /achievements. Placeholders: {coin}, {count} (achievements), {honours}, {n}, {title}, {rank}
     * (filled in the page).
     */
    'copy' => [
        'title' => 'Achievements',
        'meta_description' => '{count} achievements with Bronze, Silver, Gold and Diamond ranks.',
        'intro' => 'Lifetime goals that your saved play adds to: strikes, workers, broken ages and more. Each one has four ranks with fixed targets. Bronze and Silver pay out when you reach them, Gold and Diamond count toward the honours marks.',
        'sign_in' => 'Every target and reward is listed below. Sign in to see the ranks you have reached and how far the next one is.',
        'reached' => 'reached',
        'progress_label' => '{title}: progress to {rank}',
        'all_ranks' => 'All four ranks reached.',
        'honours_title' => 'Honours',
        'honours_lead' => '{honours} marks that only achievements unlock. They are not for sale for {coin} or money, and they cannot be traded or sent to another player. When you meet the condition, the mark appears on the Honours shelf in the Workshop.',
        'earned_sr' => 'Earned: ',
        'unlocks_sr' => 'Unlocks with: ',
        'earned' => 'Earned. On your Honours shelf.',
        'not_for_sale' => 'Cannot be bought',
    ],

    'rank_rewards' => [
        'bronze' => ['coins' => 25],
        'silver' => ['coins' => 50, 'title' => true],
    ],

    'list' => [
        ['key' => 'age_breaker', 'group' => 'Ages', 'title' => 'Age Breaker', 'silver_title' => 'Age Breaker', 'metric' => 'ages_broken', 'kind' => 'total', 'tiers' => [1, 5, 10, 20],
            'description' => 'Break ages. Every age you break counts, Deep Strata too.'],
        ['key' => 'strikes', 'group' => 'Work', 'title' => 'Ten Thousand Strikes', 'silver_title' => 'Striker', 'metric' => 'strikes', 'kind' => 'total', 'tiers' => [1000, 10000, 100000, 1000000],
            'description' => 'Strike the stone with your own hand.'],
        ['key' => 'workforce', 'group' => 'Work', 'title' => 'Many Hands', 'silver_title' => 'Foreman', 'metric' => 'workers_hired', 'kind' => 'total', 'tiers' => [100, 1000, 5000, 25000],
            'description' => 'Hire workers across all ages.'],
        ['key' => 'echo_keeper', 'group' => 'Ages', 'title' => 'Echo Keeper', 'silver_title' => 'Echo Keeper', 'metric' => 'echoes_earned', 'kind' => 'total', 'tiers' => [25, 150, 500, 1500],
            'description' => 'Collect Echoes from broken ages and Echo Sparks.'],
        ['key' => 'fault_finder', 'group' => 'Stone', 'title' => 'Fault Finder', 'silver_title' => 'Fault Finder', 'metric' => 'fault_lines', 'kind' => 'total', 'tiers' => [10, 100, 500, 2000],
            'description' => 'Hit the glowing Fault Lines before they close.'],
        ['key' => 'night_work', 'group' => 'Work', 'title' => 'Night Work', 'silver_title' => 'Night Foreman', 'metric' => 'night_work', 'kind' => 'total', 'tiers' => [5, 24, 100, 500],
            'description' => 'Hours of offline work your workers have done and you have collected.'],
        ['key' => 'heart_seam', 'group' => 'Stone', 'title' => 'Heart of the Stone', 'silver_title' => 'Heartcutter', 'metric' => 'heart_seams', 'kind' => 'total', 'tiers' => [1, 2, 3, 5],
            'description' => 'Break the Heart Seam ages: 10, 20, 30 and every tenth after.'],
        ['key' => 'deep_strata', 'group' => 'Ages', 'title' => 'Deep Strata', 'silver_title' => 'Deep Delver', 'metric' => 'deep_ages', 'kind' => 'total', 'tiers' => [1, 5, 10, 25],
            'description' => 'Break ages below the Age of Stars.'],
    ],

    // Marks for achievements only, never sold, never transferred (BRIEF 6.4).
    // unlock: ['achievement' => key, 'rank' => rank]
    'honours' => [
        ['key' => 'gold_age_breaker', 'title' => 'Gold Age Breaker Mark', 'description' => 'Gold sparks with a dark core.', 'unlock' => ['achievement' => 'age_breaker', 'rank' => 'gold'], 'color' => '#e8b23a', 'accent' => '#5a3a10'],
        ['key' => 'gold_heart_seam', 'title' => 'Gold Heart Mark', 'description' => 'Molten gold from the heart of the stone.', 'unlock' => ['achievement' => 'heart_seam', 'rank' => 'gold'], 'color' => '#ffcf5a', 'accent' => '#ff8a3a'],
        ['key' => 'diamond_age_breaker', 'title' => 'Diamond Age Breaker Mark', 'description' => 'Clear diamond shards.', 'unlock' => ['achievement' => 'age_breaker', 'rank' => 'diamond'], 'color' => '#dff4ff', 'accent' => '#ffffff'],
        ['key' => 'diamond_fault_finder', 'title' => 'Diamond Fault Mark', 'description' => 'Diamond dust with a golden line.', 'unlock' => ['achievement' => 'fault_finder', 'rank' => 'diamond'], 'color' => '#e8f0ff', 'accent' => '#f2b544'],
    ],
];
