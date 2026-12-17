<?php

namespace App\Support;

use App\Services\Game\Economy;
use App\Services\Game\EpochService;

/**
 * Numbers and pictures of the Epochstone home page (BRIEF 9a), all read from
 * resources/game/economy.json and site.config.php, so the landing never repeats a number by
 * hand. No prices: the same data is shown to guests while the shop is hidden.
 */
class EpochHome
{
    /**
     * @return array<string, mixed>
     */
    public static function build(): array
    {
        $ages = (array) Economy::get('ages');
        $built = count($ages);

        return [
            'crust' => Economy::crust(1),
            'crust_growth' => (float) Economy::get('age.crust_growth'),
            'cost_growth' => (float) Economy::get('cost_growth'),
            'built' => $built,
            'milestones' => array_slice((array) Economy::get('milestones'), 0, 4),
            'per_echo' => (float) Economy::get('echo.per_echo'),
            'fault_mult' => (float) Economy::get('events.fault_line.click_mult', 10),
            'heart_nodes' => (int) Economy::get('heart_seam.nodes'),
            'heart_every' => (int) Economy::get('heart_seam.every'),
            // "Hire" step of the how-to-play scene: one worker of each kind in the Age of Flint.
            'one_each_dps' => Economy::baseDps([1, 1, 1, 1, 1], 2),
            'offline_hours' => Economy::offlineCapSeconds([]) / 3600,
            'offline_pct' => Economy::offlineEfficiency([]),
            'ages' => self::layered(array_map(fn (array $age): array => self::age($age), $ages)),
            'marks' => self::marks(),
            'rivals' => self::rivals(),
            'relics' => self::relics($ages),
            'echo_track' => self::echoTrack($built),
            'ranks' => self::ranks(),
            // Crest colour of every guild on the board (rivals and the all time ladder).
            'guilds' => collect(Site::get('game.ladder', []))
                ->concat(Site::get('game.bots', []))
                ->mapWithKeys(fn (array $g) => [$g['key'] => [
                    'color' => $g['color'] ?? '#b4a68f',
                    'image' => self::file("/img/renders/rival-{$g['key']}-256.webp"),
                ]])->all(),
        ];
    }

    /**
     * @param  array<string, mixed>  $age
     * @return array<string, mixed>
     */
    private static function age(array $age): array
    {
        $n = (int) $age['n'];
        $id = str_pad((string) $n, 2, '0', STR_PAD_LEFT);

        return [
            'n' => $n,
            'name' => $age['name'],
            'tool' => $age['tool'],
            'workers' => $age['workers'],
            'group' => $age['group'],
            'material' => $age['material'] ?? 'stone',
            'light' => $age['light'],
            'heart_seam' => Economy::isHeartSeam($n),
            'era' => self::file("/game/eras/era-{$id}-960.webp"),
            'era_wide' => self::file("/game/eras/era-{$id}.webp"),
            'tool_img' => self::file("/img/renders/tool-{$id}-512.webp"),
            'tool_thumb' => self::file("/img/renders/tool-{$id}-256.webp"),
        ];
    }

    /**
     * Depth of every layer of the core on the home page (site.config.php landing): metres from
     * the surface to the top of the layer and its thickness, by group and material of the age.
     *
     * @param  list<array<string, mixed>>  $ages
     * @return list<array<string, mixed>>
     */
    private static function layered(array $ages): array
    {
        $per = (float) Site::get('landing.metres_per_age', 160);
        $groups = (array) Site::get('landing.group_factor', []);
        $materials = (array) Site::get('landing.material_factor', []);
        $top = 0;

        foreach ($ages as $i => $age) {
            $metres = (int) (round($per * ($groups[$age['group']] ?? 1) * ($materials[$age['material']] ?? 1) / 10) * 10);
            $ages[$i]['top_m'] = $top;
            $ages[$i]['metres'] = $metres;
            $top += $metres;
        }

        return $ages;
    }

    /**
     * Breaker's Marks: sold in the Workshop, Guild Rank, achievement honours, the season track.
     *
     * @return list<array<string, mixed>>
     */
    private static function marks(): array
    {
        $coin = (string) Site::get('coin.name');
        $achievements = collect(Site::get('game.achievements.list'))->pluck('title', 'key');
        $ranks = (array) Site::get('game.achievements.ranks');

        $sold = collect(Site::get('game.items'))
            ->where('type', 'skin')
            ->filter(fn (array $item) => ($item['price'] ?? 0) > 0)
            ->map(fn (array $item) => [...$item, 'source' => 'shop', 'unlock' => "Workshop, for {$coin}"]);
        $rank = collect(Site::get('game.rank_skins', []))
            ->map(fn (array $item) => [...$item, 'source' => 'rank', 'unlock' => 'Guild Rank '.$item['rank']]);
        $honours = collect(Site::get('game.achievements.honours', []))
            ->map(fn (array $item) => [
                ...$item,
                'source' => $item['unlock']['rank'],
                'unlock' => ($achievements[$item['unlock']['achievement']] ?? $item['unlock']['achievement']).', '.($ranks[$item['unlock']['rank']] ?? '').' rank',
            ]);
        $season = collect(Site::get('game.season.skins', []))
            ->map(fn (array $item) => [...$item, 'source' => 'season', 'unlock' => Site::get('game.season.name').', step 8 of the free track']);

        return $sold->concat($rank)->concat($honours)->concat($season)
            ->map(fn (array $item) => [
                'key' => $item['key'],
                'title' => $item['title'],
                'description' => $item['description'],
                'color' => $item['color'],
                'accent' => $item['accent'] ?? $item['color'],
                'source' => $item['source'],
                'unlock' => $item['unlock'],
                'image' => self::file("/img/renders/skin-{$item['key']}-512.webp"),
                'thumb' => self::file("/img/renders/skin-{$item['key']}-256.webp"),
                'large' => self::file("/img/renders/skin-{$item['key']}-768.webp"),
            ])->values()->all();
    }

    /**
     * The three guilds of the weekly race with their depth every 4 hours of a week,
     * by the same formula the server uses for the board.
     *
     * @return list<array<string, mixed>>
     */
    private static function rivals(): array
    {
        [$week, $hours] = app(EpochService::class)->weekClock();
        $styles = collect(Site::get('game.bots'))->keyBy('key');

        return collect((array) Economy::get('rivals'))->map(fn (array $r) => [
            'key' => $r['key'],
            'name' => $r['name'],
            'color' => $r['color'],
            'style' => $r['style'],
            'image' => self::file("/img/renders/rival-{$r['key']}-512.webp"),
            'thumb' => self::file("/img/renders/rival-{$r['key']}-256.webp"),
            'series' => array_map(fn (int $h) => round(Economy::rivalDepth($r['key'], $h, $week), 3), range(0, 168, 4)),
            'now' => round(Economy::rivalDepth($r['key'], $hours, $week), 3),
            'hours' => round($hours, 1),
            'sprite' => $styles[$r['key']]['sprite'] ?? null,
        ])->values()->all();
    }

    /**
     * One relic picture per two ages (BRIEF 4.6) plus the Heart Seam relic.
     *
     * @param  list<array<string, mixed>>  $ages
     * @return array<string, mixed>
     */
    private static function relics(array $ages): array
    {
        $list = [];
        for ($i = 1; $i <= intdiv(count($ages), 2); $i++) {
            $first = $ages[($i - 1) * 2];
            $id = str_pad((string) $i, 2, '0', STR_PAD_LEFT);
            $list[] = [
                'n' => $first['n'],
                'to' => $first['n'] + 1,
                'name' => 'Relic of the '.$first['name'],
                'light' => $first['light'],
                'image' => self::file("/img/renders/relic-{$id}-512.webp"),
                'thumb' => self::file("/img/renders/relic-{$id}-256.webp"),
            ];
        }

        return [
            'list' => $list,
            'heart' => self::file('/img/renders/stone-heart-512.webp'),
        ];
    }

    /**
     * Echo multiplier after breaking ages 1..n at once, with the least Echoes per age.
     *
     * @return list<array{n: int, echoes: int, mult: float}>
     */
    private static function echoTrack(int $built): array
    {
        $echoes = 0;
        $track = [['n' => 0, 'echoes' => 0, 'mult' => 1.0]];
        for ($n = 1; $n <= $built; $n++) {
            $echoes += Economy::echoGain($n, Economy::crust($n), []);
            $track[] = ['n' => $n, 'echoes' => $echoes, 'mult' => round(Economy::echoMult($echoes, []), 2)];
        }

        return $track;
    }

    /**
     * Guild Rank milestones with their fixed rewards.
     *
     * @return list<array{rank: int, label: string, mark: string|null}>
     */
    private static function ranks(): array
    {
        $titles = collect(Site::get('game.rank_skins', []))->keyBy('key');
        $coin = (string) Site::get('coin.name');

        return collect(Site::get('game.guild_ranks'))->map(fn (array $reward, int $rank) => [
            'rank' => $rank,
            'label' => number_format($reward['coins']).' '.$coin.(isset($reward['item']) ? ' + '.($titles[$reward['item']]['title'] ?? $reward['item']) : ''),
            'mark' => isset($reward['item']) ? self::file("/img/renders/skin-{$reward['item']}-256.webp") : null,
        ])->values()->all();
    }

    /**
     * What Flint buys (site.config.php game.items), grouped by kind, for the home page shop block.
     * Only for visitors who may see the shop; free items are left out.
     *
     * @return list<array{type: string, items: list<array{key: string, title: string, description: string, price: int, levels: int, image: ?string}>}>
     */
    public static function catalog(): array
    {
        return collect(Site::get('game.items', []))
            ->map(function (array $item): array {
                $prices = $item['prices'] ?? [$item['price'] ?? 0];
                $image = $item['type'] === 'skin'
                    ? self::file("/img/renders/skin-{$item['key']}-256.webp")
                    : self::file("/img/icons/icon-{$item['key']}.webp");

                return [
                    'type' => (string) $item['type'],
                    'key' => (string) $item['key'],
                    'title' => (string) $item['title'],
                    'description' => (string) $item['description'],
                    'price' => (int) min($prices),
                    'levels' => count($prices),
                    'image' => $image,
                ];
            })
            ->filter(fn (array $item): bool => $item['price'] > 0)
            ->groupBy('type')
            ->map(fn ($items, string $type): array => [
                'type' => $type,
                'items' => $items->map(fn (array $item): array => collect($item)->except('type')->all())->values()->all(),
            ])
            ->values()
            ->all();
    }

    private static function file(string $path): ?string
    {
        return is_file(public_path(ltrim($path, '/'))) ? $path : null;
    }
}
