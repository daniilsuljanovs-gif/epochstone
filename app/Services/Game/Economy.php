<?php

namespace App\Services\Game;

/**
 * Epochstone formulas on the server (BRIEF 3), the same as resources/js/game/epochstone/economy.ts.
 * Both read resources/game/economy.json. Pure functions, no database.
 */
class Economy
{
    /** @var array<string, mixed>|null */
    private static ?array $data = null;

    /**
     * @return array<string, mixed>
     */
    public static function data(): array
    {
        return self::$data ??= json_decode((string) file_get_contents(resource_path('game/economy.json')), true, 512, JSON_THROW_ON_ERROR);
    }

    public static function get(string $path, mixed $default = null): mixed
    {
        return data_get(self::data(), $path, $default);
    }

    // ------------------------------------------------------------------ ages

    public static function ageScale(int $n): float
    {
        return (float) self::get('age.scale_base') ** ($n - 1);
    }

    public static function isHeartSeam(int $n): bool
    {
        return $n % (int) self::get('heart_seam.every') === 0;
    }

    public static function crust(int $n): float
    {
        $base = (float) self::get('age.crust_base') * ((float) self::get('age.crust_growth') ** ($n - 1));

        return self::isHeartSeam($n) ? $base * (float) self::get('heart_seam.crust_mult') : $base;
    }

    public static function crustMult(int $heartNodes): float
    {
        return $heartNodes > 0 ? (float) self::get('heart_seam.node_mult') ** $heartNodes : 1.0;
    }

    /**
     * @return array{n: int, name: string, short: string, tool: string, light: string, deep: bool, heart_seam: bool, art: int}
     */
    public static function ageInfo(int $n): array
    {
        $ages = self::get('ages');
        $built = count($ages);
        $a = $ages[min($n, $built) - 1];
        $deep = $n > $built;

        return [
            'n' => $n,
            'name' => $deep ? 'Deep Stratum '.$n : $a['name'],
            'short' => $deep ? 'Deep '.$n : 'Age '.$n,
            'tool' => $deep ? $a['tool'].' +'.($n - $built) : $a['tool'],
            'light' => $a['light'],
            'deep' => $deep,
            'heart_seam' => self::isHeartSeam($n),
            'art' => min($n, $built),
        ];
    }

    // ------------------------------------------------------------------ prices

    public static function bulkCost(int $i, int $owned, int $m, int $n): float
    {
        if ($m <= 0) {
            return 0.0;
        }
        $r = (float) self::get('cost_growth');

        return (float) self::get("workers.$i.cost") * self::ageScale($n) * ($r ** $owned) * (($r ** $m) - 1) / ($r - 1);
    }

    public static function toolBulkCost(int $tool, int $m, int $n): float
    {
        if ($m <= 0) {
            return 0.0;
        }
        $r = (float) self::get('tool.cost_growth');
        $first = (float) self::get('tool.base_cost') * self::ageScale($n) * ($r ** $tool);

        return $first * (($r ** $m) - 1) / ($r - 1);
    }

    public static function milestoneMult(int $k): float
    {
        $reached = 0;
        foreach (self::get('milestones') as $m) {
            if ($k >= $m) {
                $reached++;
            }
        }

        return (float) self::get('milestone_mult') ** $reached;
    }

    /** Milestones passed when a worker count goes from $before to $after. */
    public static function milestonesCrossed(int $before, int $after): int
    {
        $count = 0;
        foreach (self::get('milestones') as $m) {
            if ($before < $m && $after >= $m) {
                $count++;
            }
        }

        return $count;
    }

    // ------------------------------------------------------------------ damage

    /**
     * @param  array<string, int|string|null>  $mods
     */
    public static function echoMult(int $echoes, array $mods): float
    {
        return 1 + (float) self::get('echo.per_echo') * $echoes * (1 + (float) self::get('echo.long_memory_bonus') * (int) ($mods['long_memory'] ?? 0));
    }

    /**
     * @param  array<string, int|string|null>  $mods
     * @param  array<string, bool>  $active  quake, sharpStart
     */
    public static function commonMult(int $echoes, array $mods, array $active = []): float
    {
        $m = self::echoMult($echoes, $mods);
        if (($active['sharpStart'] ?? false) && ($mods['perk'] ?? null) === 'sharp_start') {
            $m *= (float) self::get('shop.sharp_start.mult');
        }
        if ($active['quake'] ?? false) {
            $m *= (float) self::get('events.quake_night.mult');
        }

        return $m;
    }

    /**
     * @param  list<int>  $workers
     */
    public static function baseDps(array $workers, int $n): float
    {
        $sum = 0.0;
        foreach (self::get('workers') as $i => $w) {
            $k = (int) ($workers[$i] ?? 0);
            if ($k > 0) {
                $sum += $k * (float) $w['dps'] * self::milestoneMult($k);
            }
        }

        return $sum * self::ageScale($n);
    }

    /**
     * @param  list<int>  $workers
     * @param  array<string, int|string|null>  $mods
     * @param  array<string, bool>  $active  quake, sharpStart, workSong, vein
     */
    public static function dps(array $workers, int $n, int $echoes, array $mods, array $active = []): float
    {
        $f = 1 + (float) self::get('shop.steady_hands.dps_pct') / 100 * (int) ($mods['steady_hands'] ?? 0);
        if ($active['workSong'] ?? false) {
            $f *= (float) self::get('abilities.work_song.dps_mult');
        }
        if ($active['vein'] ?? false) {
            $f *= (float) self::get('events.hardened_vein.dps_mult');
        }

        return self::baseDps($workers, $n) * self::commonMult($echoes, $mods, $active) * $f;
    }

    /**
     * @param  array<string, int|string|null>  $mods
     * @param  array<string, bool>  $active  quake, sharpStart, fireRush, vein
     */
    public static function click(int $tool, int $n, int $echoes, array $mods, array $active, float $dps): float
    {
        $f = 1 + (float) self::get('shop.grip.click_pct') / 100 * (int) ($mods['grip'] ?? 0);
        if ($active['fireRush'] ?? false) {
            $f *= (float) self::get('abilities.fire_rush.click_mult');
        }
        if ($active['vein'] ?? false) {
            $f *= (float) self::get('events.hardened_vein.click_mult');
        }
        $base = (1 + $tool) * self::ageScale($n) * (2 ** intdiv($tool, (int) self::get('tool.double_every')));

        return $base * self::commonMult($echoes, $mods, $active) * $f + (float) self::get('tool.dps_share') * $dps;
    }

    /**
     * @param  array<string, int|string|null>  $mods
     */
    public static function rubbleMult(array $mods): float
    {
        return 1 + (float) self::get('shop.quarry_ledger.rubble_pct') / 100 * (int) ($mods['quarry_ledger'] ?? 0);
    }

    // ------------------------------------------------------------------ age break, offline, rank

    /**
     * @param  array<string, int|string|null>  $mods
     */
    public static function echoGain(int $n, float $earnedThisAge, array $mods): int
    {
        $gain = (float) self::get('echo.gain_factor') * $n * sqrt(max(1.0, $earnedThisAge / self::crust($n)));
        if (($mods['perk'] ?? null) === 'echo_chamber') {
            $gain *= 1 + (float) self::get('echo.echo_chamber_bonus');
        }
        if (self::isHeartSeam($n)) {
            $gain *= 1 + (float) self::get('echo.heart_seam_bonus');
        }

        return (int) floor($gain + 1e-9);
    }

    public static function flintForAge(int $n): int
    {
        return (int) self::get('flint.per_age_base') + $n;
    }

    /**
     * @return list<int>
     */
    public static function headStartWorkers(int $level): array
    {
        $workers = [0, 0, 0, 0, 0];
        $workers[0] = $level * (int) self::get('shop.head_start.worker1_per_level');
        if ($level >= (int) self::get('shop.head_start.worker2_from_level')) {
            $workers[1] = (int) self::get('shop.head_start.worker2_count');
        }

        return $workers;
    }

    /**
     * @param  array<string, int|string|null>  $mods
     */
    public static function offlineCapSeconds(array $mods): int
    {
        $hours = min((float) self::get('offline.max_cap_hours'), (float) self::get('offline.base_cap_hours') + (float) self::get('offline.night_shift_hours') * (int) ($mods['night_shift'] ?? 0));

        return (int) round($hours * 3600);
    }

    /**
     * @param  array<string, int|string|null>  $mods
     */
    public static function offlineEfficiency(array $mods): float
    {
        $bonus = ($mods['perk'] ?? null) === 'patient_stone' ? (float) self::get('offline.patient_stone_bonus') : 0.0;

        return (float) self::get('offline.efficiency') * (1 + $bonus);
    }

    public static function guildRank(float $lifetimeDamage): int
    {
        $g = self::get('guild_rank');
        if ($lifetimeDamage < 1) {
            return (int) $g['min'];
        }

        return max((int) $g['min'], min((int) $g['max'], (int) floor(log10($lifetimeDamage) * $g['log_mult'] + 1e-9) - (int) $g['offset']));
    }

    public static function damageForRank(int $rank): float
    {
        $g = self::get('guild_rank');

        return 10 ** (($rank + $g['offset']) / $g['log_mult']);
    }

    /**
     * Shortest time in an age (game seconds) before the server accepts its break:
     * 25% of the lower bound of the corridor (BRIEF 7.4).
     */
    public static function minBreakSeconds(int $n): float
    {
        $c = self::get('corridors');
        $low = match (true) {
            $n === 1 => $c['age_1'][0],
            $n >= 20 => $c['age_20'][0],
            default => $c['ages_2_15'][0],
        };

        return $low * 60 * (float) $c['min_break_share'];
    }

    // ------------------------------------------------------------------ schedule (same hash as economy.ts)

    private static function imul(int $a, int $b): int
    {
        $a &= 0xFFFFFFFF;
        $b &= 0xFFFFFFFF;
        $lo = (($a & 0xFFFF) * $b) & 0xFFFFFFFF;
        $hi = ((($a >> 16) * $b) & 0xFFFF) << 16;

        return ($lo + $hi) & 0xFFFFFFFF;
    }

    public static function hash01(int $a, int $b): float
    {
        $h = (($a & 0xFFFFFFFF) ^ self::imul($b, 0x9E3779B1)) & 0xFFFFFFFF;
        $h = self::imul($h ^ ($h >> 16), 0x85EBCA6B);
        $h = self::imul($h ^ ($h >> 13), 0xC2B2AE35);
        $h = ($h ^ ($h >> 16)) & 0xFFFFFFFF;

        return $h / 4294967296;
    }

    public static function ageSeed(int $seed, int $n): int
    {
        return (($seed & 0xFFFFFFFF) ^ self::imul($n, 2654435761)) & 0xFFFFFFFF;
    }

    /**
     * Start times (age seconds) of a repeating event up to $until.
     *
     * @return list<float>
     */
    public static function eventTimes(string $kind, int $seed, int $n, float $until, int $keenEye = 0): array
    {
        $e = self::get("events.$kind");
        if ($n < (int) $e['from_age']) {
            return [];
        }
        $s = self::ageSeed($seed, $n);
        $salt = match ($kind) {
            'fault_line' => 101,
            'geode' => 202,
            default => 303,
        };
        $out = [];
        $t = 0.0;
        for ($k = 0; $k < 100000; $k++) {
            $r = self::hash01($s, $salt * 100000 + $k);
            if ($kind === 'echo_spark') {
                $step = (float) $e['interval'] * (0.9 + 0.2 * $r);
            } else {
                [$lo, $hi] = $e['interval'];
                $step = $lo + ($hi - $lo) * $r;
                if ($kind === 'fault_line') {
                    $step /= 1 + (float) self::get('shop.keen_eye.frequency_pct') / 100 * $keenEye;
                }
            }
            $t += $step;
            if ($t >= $until) {
                break;
            }
            $out[] = $t;
        }

        return $out;
    }

    public static function onceTime(string $kind, int $seed, int $n): ?float
    {
        $e = self::get("events.$kind");
        if ($n < (int) $e['from_age']) {
            return null;
        }
        [$lo, $hi] = $e['window'];

        return $lo + ($hi - $lo) * self::hash01(self::ageSeed($seed, $n), $kind === 'hardened_vein' ? 404 : 505);
    }

    /** Whether a once-per-age event overlaps the window [from, to) of age seconds. */
    public static function onceOverlaps(string $kind, int $seed, int $n, float $from, float $to): bool
    {
        $start = self::onceTime($kind, $seed, $n);
        if ($start === null) {
            return false;
        }

        return $start < $to && $start + (float) self::get("events.$kind.duration") > $from;
    }

    // ------------------------------------------------------------------ rivals

    /** Depth (age + crack share) of a rival guild $hours after the start of the week (BRIEF 5.1). */
    public static function rivalDepth(string $key, float $hours, int $week): float
    {
        $r = collect(self::get('rivals'))->firstWhere('key', $key);
        if ($r === null || $hours <= 0) {
            return 1.0;
        }

        return match ($r['formula']) {
            'sprinter' => 1 + $r['early_ages'] * (1 - exp(-$hours / $r['early_hours'])) + $r['late_per_day'] * $hours / 24,
            'steady' => 1 + $hours / $r['hours_per_age'],
            default => (function () use ($r, $hours, $week): float {
                $depth = 1.0;
                $steps = $r['steps'];
                for ($k = 0, $full = (int) floor($hours / $r['block_hours']); $k < $full; $k++) {
                    $depth += $steps[(int) floor(self::hash01($week, 7000 + $k) * count($steps))];
                }

                return $depth;
            })(),
        };
    }
}
