/**
 * Epochstone game state and actions, no DOM. The /play screen, the balance simulation (sim.ts)
 * and the test bot all drive this one engine. Everything the server must check is collected
 * in `pending` and sent with POST /api/game/sync (BRIEF 7); the server recomputes and bounds it.
 */
import type { Active, Mods, WorkerCounts } from './economy';
import {
    ECON,
    NO_MODS,
    ageInfo,
    bulkCost,
    clickDamage,
    crust,
    crustMult,
    dps,
    echoGain,
    eventTimes,
    faultLineDuration,
    headStartWorkers,
    isHeartSeam,
    maxAfford,
    rubbleMult,
    timedEffects,
    toolBulkCost,
} from './economy';

export type AbilityKey =
    | 'fire_rush'
    | 'work_song'
    | 'rockfall'
    | 'tireless_hands';

export const ABILITIES: AbilityKey[] = [
    'fire_rush',
    'work_song',
    'rockfall',
    'tireless_hands',
];

/** State the server stores and sends (game_states row). */
export interface Snapshot {
    seed: number;
    age: number;
    rubble: number;
    earned_age: number;
    damage_age: number;
    workers: number[];
    tool: number;
    echoes: number;
    age_time: number;
    clock: number;
    heart_nodes: number;
    node_hits: number;
    lifetime_damage: number;
    abilities_used: Partial<Record<AbilityKey, number>>;
    abilities_owned: AbilityKey[];
    flasks: number;
    sparks_left: number;
    max_age: number;
    mods: Mods;
}

export interface Pending {
    elapsed: number;
    clicks: number;
    auto_hits: number;
    /** plain damage (Rubble comes from it) */
    damage: number;
    /** damage to the Crust (Heart Seam nodes multiply it) */
    crust_damage: number;
    workers: WorkerCounts;
    tool: number;
    fault_lines: number;
    geodes: number;
    heart_nodes: number;
    echo_sparks: number;
    abilities: AbilityKey[];
    flasks: number;
    milestones: number;
}

export interface Rules {
    /** Heart Seam on ages 10, 20, ... (off only for the comparison with balance-sim.py) */
    heartSeam: boolean;
    /** events on the stone (Fault Line, Geode, Vein, Quake, Echo Spark) */
    events: boolean;
}

export type StrikeTarget = 'stone' | 'fault' | 'node' | 'geode' | 'spark';

export interface StrikeResult {
    damage: number;
    target: StrikeTarget;
    crit: boolean;
    nodeCleared: boolean;
    geodeOpened: boolean;
    spark: boolean;
}

export function emptyPending(): Pending {
    return {
        elapsed: 0,
        clicks: 0,
        auto_hits: 0,
        damage: 0,
        crust_damage: 0,
        workers: [0, 0, 0, 0, 0],
        tool: 0,
        fault_lines: 0,
        geodes: 0,
        heart_nodes: 0,
        echo_sparks: 0,
        abilities: [],
        flasks: 0,
        milestones: 0,
    };
}

export function newSnapshot(seed = 1, mods: Mods = NO_MODS): Snapshot {
    return {
        seed,
        age: 1,
        rubble: 0,
        earned_age: 0,
        damage_age: 0,
        workers: [...headStartWorkers(mods.head_start)],
        tool: 0,
        echoes: 0,
        age_time: 0,
        clock: 0,
        heart_nodes: 0,
        node_hits: 0,
        lifetime_damage: 0,
        abilities_used: {},
        abilities_owned: [],
        flasks: 0,
        sparks_left: ECON.events.echo_spark.per_day,
        max_age: 1,
        mods,
    };
}

export class Engine {
    s: Snapshot;
    pending: Pending = emptyPending();
    rules: Rules;
    /** strikes allowed right now: refills 15 per second up to 5 (server: clicks <= 15 * s + 5) */
    private strikeTokens = 5;
    private autoCarry = 0;
    private faultCache: {
        age: number;
        keen: number;
        until: number;
        times: number[];
    } | null = null;
    private geodeCache: { age: number; until: number; times: number[] } | null =
        null;
    private sparkCache: { age: number; until: number; times: number[] } | null =
        null;
    private caughtFault = new Set<number>();
    private geodeHits = new Map<number, number>();
    private takenSpark = new Set<number>();

    constructor(
        snapshot: Snapshot,
        rules: Rules = { heartSeam: true, events: true },
    ) {
        this.s = snapshot;
        this.rules = rules;
    }

    // ------------------------------------------------------------------ derived values

    get info() {
        return ageInfo(this.s.age);
    }

    crust(): number {
        return this.rules.heartSeam
            ? crust(this.s.age)
            : ECON.age.crust_base *
                  Math.pow(ECON.age.crust_growth, this.s.age - 1);
    }

    /** 0..1 share of the Crust already broken */
    progress(): number {
        return Math.min(1, this.s.damage_age / this.crust());
    }

    broken(): boolean {
        return this.s.damage_age >= this.crust();
    }

    heartSeamAge(): boolean {
        return this.rules.heartSeam && isHeartSeam(this.s.age);
    }

    abilityActive(key: AbilityKey): boolean {
        const used = this.s.abilities_used[key];
        if (used === undefined) {
            return false;
        }

        return this.s.clock < used + ECON.abilities[key].duration;
    }

    abilityReadyIn(key: AbilityKey): number {
        const used = this.s.abilities_used[key];
        if (used === undefined) {
            return 0;
        }

        return Math.max(0, used + ECON.abilities[key].cooldown - this.s.clock);
    }

    hasAbility(key: AbilityKey): boolean {
        if (key === 'fire_rush') {
            return (
                this.s.max_age >= ECON.abilities.fire_rush.from_age ||
                this.s.abilities_owned.includes(key)
            );
        }

        return this.s.abilities_owned.includes(key);
    }

    active(): Active {
        const timed = this.rules.events
            ? timedEffects(
                  this.s.seed,
                  this.s.age,
                  this.s.age_time,
                  this.s.mods,
              )
            : {
                  sharpStart:
                      this.s.mods.perk === 'sharp_start' &&
                      this.s.age_time < ECON.shop.sharp_start.seconds,
              };

        return {
            ...timed,
            fireRush: this.abilityActive('fire_rush'),
            workSong: this.abilityActive('work_song'),
            heartNodes: this.heartSeamAge() ? this.s.heart_nodes : 0,
        };
    }

    dps(): number {
        return dps(
            this.s.workers,
            this.s.age,
            this.s.echoes,
            this.s.mods,
            this.active(),
        );
    }

    click(): number {
        const a = this.active();

        return clickDamage(
            this.s.tool,
            this.s.age,
            this.s.echoes,
            this.s.mods,
            a,
            dps(this.s.workers, this.s.age, this.s.echoes, this.s.mods, a),
        );
    }

    // ------------------------------------------------------------------ events on the stone

    private times(kind: 'fault_line' | 'geode' | 'echo_spark'): number[] {
        const until = this.s.age_time + 120;
        const keen = this.s.mods.keen_eye;
        if (kind === 'fault_line') {
            const c = this.faultCache;
            if (
                !c ||
                c.age !== this.s.age ||
                c.keen !== keen ||
                c.until < this.s.age_time + 30
            ) {
                this.faultCache = {
                    age: this.s.age,
                    keen,
                    until,
                    times: eventTimes(
                        'fault_line',
                        this.s.seed,
                        this.s.age,
                        until,
                        keen,
                    ),
                };
            }

            return this.faultCache!.times;
        }
        const cacheKey = kind === 'geode' ? 'geodeCache' : 'sparkCache';
        const c = this[cacheKey];
        if (!c || c.age !== this.s.age || c.until < this.s.age_time + 30) {
            this[cacheKey] = {
                age: this.s.age,
                until,
                times: eventTimes(kind, this.s.seed, this.s.age, until),
            };
        }

        return this[cacheKey]!.times;
    }

    /** Index of the Fault Line open now (not hit yet), or -1. */
    openFault(): number {
        if (!this.rules.events) {
            return -1;
        }
        const t = this.s.age_time;
        const d = faultLineDuration(this.s.mods.keen_eye);
        const times = this.times('fault_line');
        for (let i = times.length - 1; i >= 0; i--) {
            if (times[i] <= t) {
                return t < times[i] + d && !this.caughtFault.has(i) ? i : -1;
            }
        }

        return -1;
    }

    /** Seconds until the next Fault Line. */
    nextFaultIn(): number {
        const times = this.rules.events ? this.times('fault_line') : [];
        const next = times.find((x) => x > this.s.age_time);

        return next === undefined ? 0 : next - this.s.age_time;
    }

    openGeode(): number {
        if (!this.rules.events) {
            return -1;
        }
        const t = this.s.age_time;
        const times = this.times('geode');
        for (let i = times.length - 1; i >= 0; i--) {
            if (times[i] <= t) {
                const hits = this.geodeHits.get(i) ?? 0;

                return t < times[i] + ECON.events.geode.window &&
                    hits < ECON.events.geode.hits
                    ? i
                    : -1;
            }
        }

        return -1;
    }

    geodeHitsOf(i: number): number {
        return this.geodeHits.get(i) ?? 0;
    }

    openSpark(): number {
        if (!this.rules.events || this.s.sparks_left <= 0) {
            return -1;
        }
        const t = this.s.age_time;
        const times = this.times('echo_spark');
        for (let i = times.length - 1; i >= 0; i--) {
            if (times[i] <= t) {
                return t < times[i] + ECON.events.echo_spark.duration &&
                    !this.takenSpark.has(i)
                    ? i
                    : -1;
            }
        }

        return -1;
    }

    // ------------------------------------------------------------------ time

    /** Advance game time by dt seconds: workers deal damage, Tireless Hands strike by themselves. */
    tick(dt: number): number {
        if (dt <= 0) {
            return 0;
        }
        this.strikeTokens = Math.min(
            5,
            this.strikeTokens + dt * ECON.click.max_per_second,
        );
        const dmg = this.dps() * dt;
        this.deal(dmg);
        if (this.abilityActive('tireless_hands')) {
            this.autoCarry +=
                dt * ECON.abilities.tireless_hands.auto_per_second;
            const hits = Math.floor(this.autoCarry);
            this.autoCarry -= hits;
            if (hits > 0) {
                const d = this.click() * hits;
                this.deal(d);
                this.pending.auto_hits += hits;
            }
        }
        this.s.age_time += dt;
        this.s.clock += dt;
        this.pending.elapsed += dt;

        return dmg;
    }

    private deal(d: number): void {
        if (!(d > 0) || !Number.isFinite(d)) {
            return;
        }
        const r = d * rubbleMult(this.s.mods);
        const c = d * (this.heartSeamAge() ? crustMult(this.s.heart_nodes) : 1);
        this.s.damage_age += c;
        this.s.rubble += r;
        this.s.earned_age += r;
        this.s.lifetime_damage += c;
        this.pending.damage += d;
        this.pending.crust_damage += c;
    }

    // ------------------------------------------------------------------ actions

    canStrike(): boolean {
        return this.strikeTokens >= 1;
    }

    /** One strike (click, tap or hold). Returns null when over the 15 per second limit. */
    strike(target: StrikeTarget = 'stone'): StrikeResult | null {
        if (this.strikeTokens < 1) {
            return null;
        }
        this.strikeTokens -= 1;
        this.pending.clicks += 1;
        const base = this.click();
        let damage = base;
        let crit = false;
        let nodeCleared = false;
        let geodeOpened = false;
        let spark = false;

        if (target === 'fault') {
            const f = this.openFault();
            if (f >= 0) {
                this.caughtFault.add(f);
                damage =
                    base * ECON.events.fault_line.click_mult +
                    this.dps() * ECON.events.fault_line.dps_seconds;
                crit = true;
                this.pending.fault_lines += 1;
            }
        } else if (
            target === 'node' &&
            this.heartSeamAge() &&
            this.s.heart_nodes < ECON.heart_seam.nodes
        ) {
            this.s.node_hits += 1;
            if (this.s.node_hits >= ECON.heart_seam.hits_per_node) {
                this.s.node_hits = 0;
                this.s.heart_nodes += 1;
                this.pending.heart_nodes += 1;
                nodeCleared = true;
            }
        } else if (target === 'geode') {
            const g = this.openGeode();
            if (g >= 0) {
                const hits = (this.geodeHits.get(g) ?? 0) + 1;
                this.geodeHits.set(g, hits);
                if (hits >= ECON.events.geode.hits) {
                    damage += this.dps() * ECON.events.geode.dps_seconds;
                    geodeOpened = true;
                    this.pending.geodes += 1;
                }
            }
        } else if (target === 'spark') {
            const sp = this.openSpark();
            if (sp >= 0) {
                this.takenSpark.add(sp);
                this.s.echoes += ECON.events.echo_spark.echoes;
                this.s.sparks_left -= 1;
                this.pending.echo_sparks += 1;
                spark = true;
            }
        }
        this.deal(damage);

        return { damage, target, crit, nodeCleared, geodeOpened, spark };
    }

    workerPrice(i: number, m: number): number {
        return bulkCost(i, this.s.workers[i], m, this.s.age);
    }

    /** m = count or 'max'. Returns how many were hired. */
    hire(i: number, m: number | 'max'): number {
        const count =
            m === 'max'
                ? maxAfford(i, this.s.workers[i], this.s.rubble, this.s.age)
                : m;
        if (count <= 0) {
            return 0;
        }
        const price = this.workerPrice(i, count);
        if (price > this.s.rubble * (1 + 1e-12)) {
            return 0;
        }
        const before = this.s.workers[i];
        this.s.rubble = Math.max(0, this.s.rubble - price);
        this.s.workers[i] += count;
        this.pending.workers[i] += count;
        for (const ms of ECON.milestones) {
            if (before < ms && this.s.workers[i] >= ms) {
                this.pending.milestones += 1;
            }
        }

        return count;
    }

    toolPrice(m: number): number {
        return toolBulkCost(this.s.tool, m, this.s.age);
    }

    upgradeTool(m: number | 'max'): number {
        let count = m === 'max' ? 0 : m;
        if (m === 'max') {
            while (this.toolPrice(count + 1) <= this.s.rubble && count < 1000) {
                count++;
            }
        }
        if (count <= 0) {
            return 0;
        }
        const price = this.toolPrice(count);
        if (price > this.s.rubble * (1 + 1e-12)) {
            return 0;
        }
        this.s.rubble = Math.max(0, this.s.rubble - price);
        this.s.tool += count;
        this.pending.tool += count;

        return count;
    }

    useAbility(key: AbilityKey): boolean {
        if (!this.hasAbility(key) || this.abilityReadyIn(key) > 0) {
            return false;
        }
        this.s.abilities_used[key] = this.s.clock;
        this.pending.abilities.push(key);
        if (key === 'rockfall') {
            this.deal(this.dps() * ECON.abilities.rockfall.dps_seconds);
        }

        return true;
    }

    useFlask(): boolean {
        if (this.s.flasks <= 0) {
            return false;
        }
        this.s.flasks -= 1;
        this.pending.flasks += 1;
        // current worker damage without temporary multipliers (the server counts it the same way)
        this.deal(
            dps(this.s.workers, this.s.age, this.s.echoes, this.s.mods) *
                ECON.shop.time_flask.dps_seconds,
        );

        return true;
    }

    /** Break the age locally (the server repeats it and is the authority). Returns Echoes gained. */
    breakAge(): number {
        if (!this.broken()) {
            return 0;
        }
        const n = this.s.age;
        let gain = echoGain(n, this.s.earned_age, this.s.mods);
        if (!this.rules.heartSeam && isHeartSeam(n)) {
            gain = Math.floor(gain / (1 + ECON.echo.heart_seam_bonus) + 1e-9);
        }
        this.startAge(n + 1, this.s.echoes + gain);

        return gain;
    }

    /** Start age n: Rubble, workers, tool, Heart Seam nodes and active abilities reset. */
    startAge(n: number, echoes: number): void {
        this.s.age = n;
        this.s.max_age = Math.max(this.s.max_age, n);
        this.s.echoes = echoes;
        this.s.rubble = 0;
        this.s.earned_age = 0;
        this.s.damage_age = 0;
        this.s.workers = [...headStartWorkers(this.s.mods.head_start)];
        this.s.tool = 0;
        this.s.age_time = 0;
        this.s.heart_nodes = 0;
        this.s.node_hits = 0;
        this.s.abilities_used = {};
        this.caughtFault.clear();
        this.geodeHits.clear();
        this.takenSpark.clear();
        this.faultCache = null;
        this.geodeCache = null;
        this.sparkCache = null;
    }

    /** Take what was collected since the last sync and start a new batch. */
    takePending(): Pending {
        const p = this.pending;
        this.pending = emptyPending();

        return p;
    }

    /** Put a batch back (the request failed before reaching the server). */
    restorePending(p: Pending): void {
        const q = this.pending;
        q.elapsed += p.elapsed;
        q.clicks += p.clicks;
        q.auto_hits += p.auto_hits;
        q.damage += p.damage;
        q.crust_damage += p.crust_damage;
        for (let i = 0; i < 5; i++) {
            q.workers[i] += p.workers[i];
        }
        q.tool += p.tool;
        q.fault_lines += p.fault_lines;
        q.geodes += p.geodes;
        q.heart_nodes += p.heart_nodes;
        q.echo_sparks += p.echo_sparks;
        q.abilities = [...p.abilities, ...q.abilities];
        q.flasks += p.flasks;
        q.milestones += p.milestones;
    }
}
