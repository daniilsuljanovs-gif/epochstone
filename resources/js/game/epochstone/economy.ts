/**
 * Epochstone economy (BRIEF 3): pure functions, no DOM. The numbers come from
 * resources/game/economy.json, which the server (app/Services/Game/Economy.php) reads too.
 * Used by the game (/play), the balance simulation (sim.ts) and the unit tests.
 */
import data from '../../../game/economy.json';

export const ECON = data;

export type WorkerCounts = [number, number, number, number, number];

/** Levels of the permanent shop items and the chosen perk (bought with Flint, BRIEF 6). */
export interface Mods {
    grip: number;
    steady_hands: number;
    keen_eye: number;
    long_memory: number;
    night_shift: number;
    head_start: number;
    quarry_ledger: number;
    perk: 'patient_stone' | 'sharp_start' | 'echo_chamber' | null;
}

export const NO_MODS: Mods = {
    grip: 0,
    steady_hands: 0,
    keen_eye: 0,
    long_memory: 0,
    night_shift: 0,
    head_start: 0,
    quarry_ledger: 0,
    perk: null,
};

/** Temporary multipliers active right now (events, abilities, perk, Heart Seam nodes). */
export interface Active {
    fireRush?: boolean;
    workSong?: boolean;
    quake?: boolean;
    vein?: boolean;
    sharpStart?: boolean;
    heartNodes?: number;
}

export interface AgeInfo {
    n: number;
    name: string;
    short: string;
    tool: string;
    workers: string[];
    group: 'ancient' | 'classic' | 'industrial' | 'future';
    material: 'wood' | 'metal' | 'energy';
    light: string;
    deep: boolean;
    heartSeam: boolean;
    /** picture index of the era background (1..20, Deep Strata reuse age 20) */
    art: number;
}

const ROMAN = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];

function roman(n: number): string {
    if (n <= 10) {
        return ROMAN[n];
    }

    return String(n);
}

// ------------------------------------------------------------------ ages

/** S(n) = 10^(n-1): price and damage scale of age n. */
export function ageScale(n: number): number {
    return Math.pow(ECON.age.scale_base, n - 1);
}

export function isHeartSeam(n: number): boolean {
    return n % ECON.heart_seam.every === 0;
}

/** Crust(n) = 5e5 * 16^(n-1), x3 on Heart Seam ages (10, 20, 30, ...). */
export function crust(n: number): number {
    const base = ECON.age.crust_base * Math.pow(ECON.age.crust_growth, n - 1);

    return isHeartSeam(n) ? base * ECON.heart_seam.crust_mult : base;
}

export function ageInfo(n: number): AgeInfo {
    const built = ECON.ages.length;
    if (n <= built) {
        const a = ECON.ages[n - 1];

        return {
            n,
            name: a.name,
            short: `Age ${n}`,
            tool: a.tool,
            workers: a.workers,
            group: a.group as AgeInfo['group'],
            material: a.material as AgeInfo['material'],
            light: a.light,
            deep: false,
            heartSeam: isHeartSeam(n),
            art: n,
        };
    }
    const last = ECON.ages[built - 1];
    const rank = n - built + 1;

    return {
        n,
        name: `Deep Stratum ${n}`,
        short: `Deep ${n}`,
        tool: `${last.tool} +${n - built}`,
        workers: last.workers.map((w) => `${w} ${roman(rank)}`),
        group: 'future',
        material: 'energy',
        light: last.light,
        deep: true,
        heartSeam: isHeartSeam(n),
        art: built,
    };
}

// ------------------------------------------------------------------ workers

export function workerCost(i: number, owned: number, n: number): number {
    return (
        ECON.workers[i].cost * ageScale(n) * Math.pow(ECON.cost_growth, owned)
    );
}

/** Price of m workers of kind i at once (x1, x10, x100). */
export function bulkCost(
    i: number,
    owned: number,
    m: number,
    n: number,
): number {
    if (m <= 0) {
        return 0;
    }
    const r = ECON.cost_growth;

    return (
        (ECON.workers[i].cost *
            ageScale(n) *
            Math.pow(r, owned) *
            (Math.pow(r, m) - 1)) /
        (r - 1)
    );
}

/** How many workers of kind i the Rubble buys (the Max button). */
export function maxAfford(
    i: number,
    owned: number,
    rubble: number,
    n: number,
): number {
    const r = ECON.cost_growth;
    const first = ECON.workers[i].cost * ageScale(n) * Math.pow(r, owned);
    if (rubble < first) {
        return 0;
    }
    let m = Math.floor(Math.log((rubble * (r - 1)) / first + 1) / Math.log(r));
    // floating point guard: never return a count that is not affordable
    while (m > 0 && bulkCost(i, owned, m, n) > rubble * (1 + 1e-12)) {
        m--;
    }

    return m;
}

/** 2^(number of milestones reached). */
export function milestoneMult(k: number): number {
    let reached = 0;
    for (const m of ECON.milestones) {
        if (k >= m) {
            reached++;
        }
    }

    return Math.pow(ECON.milestone_mult, reached);
}

/** Next milestone for k workers, or null after the last one. */
export function nextMilestone(k: number): number | null {
    for (const m of ECON.milestones) {
        if (k < m) {
            return m;
        }
    }

    return null;
}

// ------------------------------------------------------------------ multipliers

/** Echo multiplier: 1 + 0.02 * Echoes * (1 + 0.25 * Long Memory level). */
export function echoMult(echoes: number, longMemory = 0): number {
    return (
        1 +
        ECON.echo.per_echo *
            echoes *
            (1 + ECON.echo.long_memory_bonus * longMemory)
    );
}

/** M without the shop items that touch only clicks or only workers. */
export function commonMult(
    echoes: number,
    mods: Mods,
    active: Active = {},
): number {
    let m = echoMult(echoes, mods.long_memory);
    if (active.sharpStart && mods.perk === 'sharp_start') {
        m *= ECON.shop.sharp_start.mult;
    }
    if (active.quake) {
        m *= ECON.events.quake_night.mult;
    }

    return m;
}

/** Damage per second of the workers without any multiplier. */
export function baseDps(workers: number[], n: number): number {
    let sum = 0;
    for (let i = 0; i < ECON.workers.length; i++) {
        const k = workers[i] ?? 0;
        if (k > 0) {
            sum += k * ECON.workers[i].dps * milestoneMult(k);
        }
    }

    return sum * ageScale(n);
}

export function dpsFactor(mods: Mods, active: Active = {}): number {
    let f = 1 + (ECON.shop.steady_hands.dps_pct / 100) * mods.steady_hands;
    if (active.workSong) {
        f *= ECON.abilities.work_song.dps_mult;
    }
    if (active.vein) {
        f *= ECON.events.hardened_vein.dps_mult;
    }

    return f;
}

export function clickFactor(mods: Mods, active: Active = {}): number {
    let f = 1 + (ECON.shop.grip.click_pct / 100) * mods.grip;
    if (active.fireRush) {
        f *= ECON.abilities.fire_rush.click_mult;
    }
    if (active.vein) {
        f *= ECON.events.hardened_vein.click_mult;
    }
    return f;
}

/** DPS = sum of dps_i * M. */
export function dps(
    workers: number[],
    n: number,
    echoes: number,
    mods: Mods,
    active: Active = {},
): number {
    return (
        baseDps(workers, n) *
        commonMult(echoes, mods, active) *
        dpsFactor(mods, active)
    );
}

/** click = (1 + t) * S(n) * 2^floor(t/25) * M + 0.01 * DPS. */
export function clickDamage(
    tool: number,
    n: number,
    echoes: number,
    mods: Mods,
    active: Active = {},
    currentDps = 0,
): number {
    const base =
        (1 + tool) *
        ageScale(n) *
        Math.pow(2, Math.floor(tool / ECON.tool.double_every));

    return (
        base * commonMult(echoes, mods, active) * clickFactor(mods, active) +
        ECON.tool.dps_share * currentDps
    );
}

export function toolCost(tool: number, n: number): number {
    return (
        ECON.tool.base_cost *
        ageScale(n) *
        Math.pow(ECON.tool.cost_growth, tool)
    );
}

/** Price of m tool levels at once. */
export function toolBulkCost(tool: number, m: number, n: number): number {
    if (m <= 0) {
        return 0;
    }
    const r = ECON.tool.cost_growth;

    return (toolCost(tool, n) * (Math.pow(r, m) - 1)) / (r - 1);
}

/**
 * Heart Seam: every cleared node x1.5 to the damage dealt to the Crust until the end of the age.
 * Rubble still comes from the plain damage (DECISIONS S3: otherwise the bonus snowballs purchases).
 */
export function crustMult(heartNodes: number): number {
    return heartNodes > 0 ? Math.pow(ECON.heart_seam.node_mult, heartNodes) : 1;
}

/** Rubble per point of damage (Quarry Ledger +10% per level). */
export function rubbleMult(mods: Mods): number {
    return 1 + (ECON.shop.quarry_ledger.rubble_pct / 100) * mods.quarry_ledger;
}

// ------------------------------------------------------------------ age break

/** Echoes for breaking age n: floor(2n * sqrt(max(1, earned / Crust)) * (1 + 0.10 * Echo Chamber)), +50% on Heart Seam. */
export function echoGain(
    n: number,
    rubbleEarnedThisAge: number,
    mods: Mods,
): number {
    const ratio = Math.max(1, rubbleEarnedThisAge / crust(n));
    let gain = ECON.echo.gain_factor * n * Math.sqrt(ratio);
    if (mods.perk === 'echo_chamber') {
        gain *= 1 + ECON.echo.echo_chamber_bonus;
    }
    if (isHeartSeam(n)) {
        gain *= 1 + ECON.echo.heart_seam_bonus;
    }

    return Math.floor(gain + 1e-9);
}

/** Flint for breaking age n the first time: 10 + n. */
export function flintForAge(n: number): number {
    return ECON.flint.per_age_base + n;
}

/** Workers given for free at the start of an age by Head Start. */
export function headStartWorkers(level: number): WorkerCounts {
    const h = ECON.shop.head_start;
    const w: WorkerCounts = [0, 0, 0, 0, 0];
    w[0] = level * h.worker1_per_level;
    if (level >= h.worker2_from_level) {
        w[1] = h.worker2_count;
    }

    return w;
}

// ------------------------------------------------------------------ offline

export function offlineCapSeconds(mods: Mods): number {
    const o = ECON.offline;

    return (
        Math.min(
            o.max_cap_hours,
            o.base_cap_hours + o.night_shift_hours * mods.night_shift,
        ) * 3600
    );
}

export function offlineEfficiency(mods: Mods): number {
    const o = ECON.offline;

    return (
        o.efficiency *
        (1 + (mods.perk === 'patient_stone' ? o.patient_stone_bonus : 0))
    );
}

/** offline damage = DPS at last sync * min(seconds, cap) * 0.5 * (1 + 0.5 * Patient Stone). */
export function offlineDamage(
    dpsAtSync: number,
    seconds: number,
    mods: Mods,
): number {
    return (
        dpsAtSync *
        Math.min(Math.max(0, seconds), offlineCapSeconds(mods)) *
        offlineEfficiency(mods)
    );
}

// ------------------------------------------------------------------ guild rank

/** Guild Rank = floor(log10(lifetime damage) * 2) - 4, 1..50. */
export function guildRank(lifetimeDamage: number): number {
    const g = ECON.guild_rank;
    if (lifetimeDamage < 1) {
        return g.min;
    }

    return Math.max(
        g.min,
        Math.min(
            g.max,
            Math.floor(Math.log10(lifetimeDamage) * g.log_mult + 1e-9) -
                g.offset,
        ),
    );
}

/** Lifetime damage needed for a rank (inverse of guildRank). */
export function damageForRank(rank: number): number {
    const g = ECON.guild_rank;

    return Math.pow(10, (rank + g.offset) / g.log_mult);
}

// ------------------------------------------------------------------ schedule of events

function imul32(a: number, b: number): number {
    return Math.imul(a, b) >>> 0;
}

/** Deterministic hash of two 32-bit integers to [0, 1). Same in PHP (Economy::hash01). */
export function hash01(a: number, b: number): number {
    let h = (a ^ imul32(b >>> 0, 0x9e3779b1)) >>> 0;
    h = imul32(h ^ (h >>> 16), 0x85ebca6b);
    h = imul32(h ^ (h >>> 13), 0xc2b2ae35);
    h = (h ^ (h >>> 16)) >>> 0;

    return h / 4294967296;
}

/** Seed of an age: the player's seed mixed with the age number. */
export function ageSeed(seed: number, n: number): number {
    return (seed ^ imul32(n, 2654435761)) >>> 0;
}

/**
 * Start times (age seconds) of a repeating event up to `until`. Fault Line: every 25-45 s
 * (Keen Eye: 10% more often per level); Geode Pocket: every 3-5 min; Echo Spark: every 10 min.
 */
export function eventTimes(
    kind: 'fault_line' | 'geode' | 'echo_spark',
    seed: number,
    n: number,
    until: number,
    keenEye = 0,
): number[] {
    const out: number[] = [];
    const e = ECON.events[kind];
    if (n < e.from_age) {
        return out;
    }
    const s = ageSeed(seed, n);
    const salt = kind === 'fault_line' ? 101 : kind === 'geode' ? 202 : 303;
    let t = 0;
    for (let k = 0; k < 100000; k++) {
        const r = hash01(s, salt * 100000 + k);
        let step: number;
        if (kind === 'echo_spark') {
            step = ECON.events.echo_spark.interval * (0.9 + 0.2 * r);
        } else {
            const [lo, hi] = (e as { interval: number[] }).interval;
            step = lo + (hi - lo) * r;
            if (kind === 'fault_line') {
                step /= 1 + (ECON.shop.keen_eye.frequency_pct / 100) * keenEye;
            }
        }
        t += step;
        if (t >= until) {
            break;
        }
        out.push(t);
    }

    return out;
}

/** Start time (age seconds) of the once-per-age event, or null before its age. */
export function onceTime(
    kind: 'hardened_vein' | 'quake_night',
    seed: number,
    n: number,
): number | null {
    const e = ECON.events[kind];
    if (n < e.from_age) {
        return null;
    }
    const [lo, hi] = e.window;

    return (
        lo +
        (hi - lo) *
            hash01(ageSeed(seed, n), kind === 'hardened_vein' ? 404 : 505)
    );
}

export function faultLineDuration(keenEye: number): number {
    return (
        ECON.events.fault_line.duration +
        ECON.shop.keen_eye.extra_seconds * keenEye
    );
}

/** Events active at age time t (quake, vein, sharp start). */
export function timedEffects(
    seed: number,
    n: number,
    t: number,
    mods: Mods,
): Pick<Active, 'quake' | 'vein' | 'sharpStart'> {
    const q = onceTime('quake_night', seed, n);
    const v = onceTime('hardened_vein', seed, n);

    return {
        quake: q !== null && t >= q && t < q + ECON.events.quake_night.duration,
        vein:
            v !== null && t >= v && t < v + ECON.events.hardened_vein.duration,
        sharpStart:
            mods.perk === 'sharp_start' && t < ECON.shop.sharp_start.seconds,
    };
}

// ------------------------------------------------------------------ rivals

/** Depth (age + crack share) of a rival guild t hours after the start of the week (BRIEF 5.1). */
export function rivalDepth(key: string, hours: number, week: number): number {
    const r = ECON.rivals.find((x) => x.key === key);
    if (!r || hours <= 0) {
        return 1;
    }
    if (r.formula === 'sprinter') {
        return (
            1 +
            (r.early_ages ?? 8) *
                (1 - Math.exp(-hours / (r.early_hours ?? 6))) +
            ((r.late_per_day ?? 0.6) * hours) / 24
        );
    }
    if (r.formula === 'steady') {
        return 1 + hours / (r.hours_per_age ?? 3.5);
    }
    const block = r.block_hours ?? 4;
    const steps = r.steps ?? [0, 0, 1, 2, 2];
    let depth = 1;
    const full = Math.floor(hours / block);
    for (let k = 0; k < full; k++) {
        depth += steps[Math.floor(hash01(week, 7000 + k) * steps.length)];
    }

    return depth;
}

// ------------------------------------------------------------------ numbers

const SUFFIXES = ['K', 'M', 'B', 'T', 'Qa', 'Qi', 'Sx', 'Sp', 'Oc', 'No', 'Dc'];

function sig3(x: number): string {
    if (x >= 100) {
        return x.toFixed(0);
    }
    if (x >= 10) {
        return x.toFixed(1).replace(/\.0$/, '');
    }

    return x.toFixed(2).replace(/\.?0+$/, '');
}

/**
 * Number format (BRIEF 3.1): up to 1e6 whole numbers with spaces, then suffixes
 * M B T Qa Qi Sx Sp Oc No Dc, after Dc scientific notation 4.15e40.
 */
export function formatNumber(x: number): string {
    if (!Number.isFinite(x)) {
        return '∞';
    }
    if (x < 0) {
        return '-' + formatNumber(-x);
    }
    if (x < 1e6) {
        if (x < 10 && x % 1 !== 0) {
            return x.toFixed(1).replace(/\.0$/, '');
        }

        return Math.floor(x)
            .toString()
            .replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
    }
    const exp = Math.floor(Math.log10(x) + 1e-9);
    const group = Math.floor(exp / 3);
    if (group <= SUFFIXES.length) {
        let v = x / Math.pow(10, group * 3);
        if (v >= 999.5) {
            v = 999;
        }

        return sig3(v) + SUFFIXES[group - 1];
    }
    const mant = x / Math.pow(10, exp);

    return `${mant.toFixed(2)}e${exp}`;
}

/** 7260 -> "2 h 01 m", 95 -> "1 m 35 s". */
export function formatDuration(seconds: number): string {
    const s = Math.max(0, Math.round(seconds));
    const h = Math.floor(s / 3600);
    const m = Math.floor((s % 3600) / 60);
    if (h > 0) {
        return `${h} h ${String(m).padStart(2, '0')} m`;
    }

    return `${m} m ${String(s % 60).padStart(2, '0')} s`;
}
