<?php

/**
 * Missions (page /missions, age-break window). BRIEF 8.1. The server counts progress from checked
 * syncs (EpochService): 3 daily from the pool (change at 00:00 UTC), 2 weekly (Monday 00:00 UTC),
 * career one-time and in order. Rewards: 'coins' = earned Flint (inside the daily limit of earned
 * Flint), 'season_points' = Season XP.
 *
 * metric (summed over the day or week, all checked by the server):
 *   strikes         strikes on the stone (clicks, taps, Tireless Hands)
 *   fault_lines     Fault Lines hit                   geodes          Geode Pockets opened
 *   workers_hired   workers hired                     tool_upgrades   tool levels bought
 *   abilities_used  abilities used                    milestones      x2 milestones reached
 *   ages_broken     ages broken                       echoes_earned   Echoes earned
 *   offline_collected  offline work collected         rivals_passed   rival guilds passed this week
 *   crust_permille  damage in thousandths of the Crust of the current age
 * career metrics: max_age_broken, heart_seams, deep_ages, relics, guild_rank.
 */
return [
    'daily_count' => 3,
    'weekly_count' => 2,

    /**
     * Page texts of /missions. Placeholders: {coin}, {points} (Season XP label), {count}
     * (missions in the tab), {n} (filled in the page).
     */
    'copy' => [
        'title' => 'Missions',
        'meta_description' => 'Daily, weekly and career missions and their {coin} rewards.',
        'intro' => 'Short goals for your work on the stone. Each mission gives a fixed amount of {coin}, and daily and weekly ones also give {points} for the season track. Missions are free and progress counts from your saved play.',
        'sign_in' => 'You can read every mission without an account. Sign in to see your progress and collect the rewards.',
        'tabs_label' => 'Mission types',
        'tab_daily' => 'Daily',
        'tab_weekly' => 'Weekly',
        'tab_career' => 'Career',
        'note_daily' => '{count} missions a day, the same for everyone. New ones at 00:00 UTC.',
        'note_weekly' => '{count} missions a week, the same for everyone. New ones on Monday at 00:00 UTC.',
        'note_career' => 'One-time goals, in order. The next one opens when the one before it is done.',
        'next_change' => 'Next change:',
        'done' => 'Done',
        'locked' => 'Opens after the one before it',
        'progress_label' => 'Progress: {title}',
        'reward_label' => 'Reward',
        'points_unit' => '{points}',
        'footer_before' => 'Rewards are fixed and shown before you start. A daily or weekly mission pays once in its day or week, a career mission pays once for good. {points} moves you along the',
        'footer_season_link' => 'season track',
        'footer_middle' => ', and lifetime goals with ranks are on the',
        'footer_ach_link' => 'achievements',
        'footer_after' => 'page.',
    ],

    'daily' => [
        ['key' => 'strike_1500', 'title' => 'Strike the stone 1,500 times', 'metric' => 'strikes', 'scope' => 'period', 'target' => 1500, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'fault_5', 'title' => 'Hit 5 Fault Lines', 'metric' => 'fault_lines', 'scope' => 'period', 'target' => 5, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'hire_150', 'title' => 'Hire 150 workers', 'metric' => 'workers_hired', 'scope' => 'period', 'target' => 150, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'ability_4', 'title' => 'Use any ability 4 times', 'metric' => 'abilities_used', 'scope' => 'period', 'target' => 4, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'break_1', 'title' => 'Break one age', 'metric' => 'ages_broken', 'scope' => 'period', 'target' => 1, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'echoes_5', 'title' => 'Earn 5 Echoes', 'metric' => 'echoes_earned', 'scope' => 'period', 'target' => 5, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'geode_2', 'title' => 'Open 2 Geode Pockets', 'metric' => 'geodes', 'scope' => 'period', 'target' => 2, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'tool_25', 'title' => 'Upgrade your tool 25 times', 'metric' => 'tool_upgrades', 'scope' => 'period', 'target' => 25, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'offline_1', 'title' => 'Collect offline work once', 'metric' => 'offline_collected', 'scope' => 'period', 'target' => 1, 'reward' => ['coins' => 15, 'season_points' => 10]],
        ['key' => 'milestone_6', 'title' => 'Reach a ×2 milestone 6 times', 'metric' => 'milestones', 'scope' => 'period', 'target' => 6, 'reward' => ['coins' => 15, 'season_points' => 10]],
    ],

    'weekly' => [
        ['key' => 'break_4', 'title' => 'Break 4 ages', 'metric' => 'ages_broken', 'scope' => 'period', 'target' => 4, 'reward' => ['coins' => 60, 'season_points' => 40]],
        ['key' => 'pass_rival', 'title' => 'Pass a rival guild on the weekly board', 'metric' => 'rivals_passed', 'scope' => 'period', 'target' => 1, 'reward' => ['coins' => 60, 'season_points' => 40]],
        ['key' => 'crusts_10', 'title' => 'Deal damage equal to 10 Crusts', 'metric' => 'crust_permille', 'scope' => 'period', 'target' => 10000, 'display_divisor' => 1000, 'reward' => ['coins' => 60, 'season_points' => 40]],
    ],

    // One-time, in this order (the next one opens when the previous is done).
    'career' => [
        ['key' => 'break_age_5', 'title' => 'Break Age 5', 'description' => 'Break the Age of Iron.', 'metric' => 'max_age_broken', 'scope' => 'period', 'target' => 5, 'reward' => ['coins' => 25]],
        ['key' => 'first_heart', 'title' => 'First Heart Seam', 'description' => 'Break the Heart Seam of the Age of Steam.', 'metric' => 'heart_seams', 'scope' => 'period', 'target' => 1, 'reward' => ['coins' => 50]],
        ['key' => 'relics_10', 'title' => 'Fill 10 relics', 'description' => 'Ten relics in the Hall of Relics.', 'metric' => 'relics', 'scope' => 'period', 'target' => 10, 'reward' => ['coins' => 50]],
        ['key' => 'break_age_15', 'title' => 'Break Age 15', 'description' => 'Break the Age of Light.', 'metric' => 'max_age_broken', 'scope' => 'period', 'target' => 15, 'reward' => ['coins' => 75]],
        ['key' => 'break_age_20', 'title' => 'Break Age 20', 'description' => 'Break the Age of Stars.', 'metric' => 'max_age_broken', 'scope' => 'period', 'target' => 20, 'reward' => ['coins' => 100]],
        ['key' => 'first_deep', 'title' => 'First Deep Stratum', 'description' => 'Break Deep Stratum 21.', 'metric' => 'deep_ages', 'scope' => 'period', 'target' => 1, 'reward' => ['coins' => 100]],
        ['key' => 'rank_25', 'title' => 'Guild Rank 25', 'description' => 'Reach Guild Rank 25.', 'metric' => 'guild_rank', 'scope' => 'period', 'target' => 25, 'reward' => ['coins' => 150]],
    ],
];
