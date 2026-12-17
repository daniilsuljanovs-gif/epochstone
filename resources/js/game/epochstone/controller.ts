/**
 * Runs the Epochstone engine in the browser: the requestAnimationFrame loop, the sync with the
 * server (every sync_interval seconds, after an age break, after a Time Flask, when the page is
 * hidden), the local test bot. React reads its fields about ten times a second; the server state
 * (balance, items, rank, rivals) is the authority and replaces the local one where it differs.
 */
import { ApiError, gameApi } from './api';
import type { SyncBody } from './api';
import { botTarget, buyGreedy } from './sim';
import type { AbilityKey, Pending, StrikeResult, StrikeTarget } from './engine';
import { Engine } from './engine';
import { ECON } from './economy';
import { sfx } from './sound';
import type {
    BreakResult,
    GameState,
    Notice,
    Progress,
    SyncResponse,
} from './types';

export interface EpochDebug {
    readonly engine: Engine;
    readonly controller: EpochController;
    age: () => number;
    rejected: () => number;
    syncs: () => number;
    strikes: () => number;
}

declare global {
    interface Window {
        __epoch?: EpochDebug;
    }
}

export interface BreakView {
    /** waiting for the server, or the result to show */
    phase: 'waiting' | 'done';
    result?: BreakResult;
    progress?: Progress;
    notices: Notice[];
    /** state before the break, for the "what Flint buys now" line */
    balance?: number;
}

export interface Toast {
    id: number;
    text: string;
    at: number;
}

const BOT_STRIKES_PER_SECOND = 5;
const BOT_ACTIVE_SECONDS = 300;
const STEP = 0.25;

function clone<T>(x: T): T {
    return JSON.parse(JSON.stringify(x)) as T;
}

export function stoneStage(progress: number): 0 | 1 | 2 {
    return progress >= 0.66 ? 2 : progress >= 0.33 ? 1 : 0;
}

export class EpochController {
    engine: Engine;
    server: GameState;
    timescale: number;
    readonly requestedScale: number | null;
    readonly bot: boolean;
    paused = false;
    breakView: BreakView | null = null;
    breakError: string | null = null;
    offline: GameState['offline'];
    toasts: Toast[] = [];
    savedAt = 0;
    rejected = 0;
    syncs = 0;
    /** strikes by the player on this page (not the bot) */
    strikes = 0;
    /** set by the scene to draw chips for strikes it did not start (bot, Tireless Hands) */
    onAutoHit: ((hit: StrikeResult) => void) | null = null;

    private raf = 0;
    private last = 0;
    private sinceSync = 0;
    private syncing = 0;
    private botCarry = 0;
    private hiddenAt = 0;
    private toastId = 0;
    private seen = {
        stage: 0,
        fault: -1,
        geode: -1,
        spark: -1,
        quake: false,
        vein: false,
        age: 0,
    };

    constructor(
        state: GameState,
        opts: { requestedScale: number | null; bot: boolean },
    ) {
        this.server = state;
        this.engine = new Engine(clone(state.snapshot));
        this.timescale = state.timescale || 1;
        this.requestedScale = opts.requestedScale;
        this.bot = opts.bot && state.debug === true;
        this.offline =
            state.offline && state.offline.damage > 0 ? state.offline : null;
        this.resetSeen();
        // ask the server for the test time scale right away instead of after the first interval
        if (
            this.requestedScale !== null &&
            this.requestedScale !== this.timescale
        ) {
            this.sinceSync = Math.max(0, state.sync_interval - 1);
        }
    }

    // ------------------------------------------------------------------ lifecycle

    start(): void {
        this.last = performance.now();
        const loop = (now: number) => {
            this.frame(now);
            this.raf = requestAnimationFrame(loop);
        };
        this.raf = requestAnimationFrame(loop);
        document.addEventListener('visibilitychange', this.onVisibility);
        window.addEventListener('pagehide', this.onPageHide);
        if (this.server.debug) {
            const debug = {
                age: () => this.engine.s.age,
                rejected: () => this.rejected,
                syncs: () => this.syncs,
                strikes: () => this.strikes,
            };
            Object.defineProperties(debug, {
                engine: { get: () => this.engine, enumerable: true },
                controller: { get: () => this, enumerable: true },
            });
            window.__epoch = debug as EpochDebug;
        }
    }

    stop(): void {
        cancelAnimationFrame(this.raf);
        document.removeEventListener('visibilitychange', this.onVisibility);
        window.removeEventListener('pagehide', this.onPageHide);
        if (window.__epoch?.controller === this) {
            delete window.__epoch;
        }
    }

    /** Called by the scene each animation frame after the engine moved on. */
    onFrame: ((dt: number) => void) | null = null;

    private frame(now: number): void {
        const dt = Math.min(0.25, Math.max(0, (now - this.last) / 1000));
        this.last = now;
        const e = this.engine;
        if (!this.paused) {
            let game = dt * this.timescale;
            while (game > 1e-9) {
                const step = Math.min(game, STEP);
                e.tick(step);
                if (this.bot) {
                    this.botStep(step);
                }
                game -= step;
            }
            this.watchEvents();
            if (
                this.bot &&
                e.broken() &&
                this.breakReady() &&
                !this.breakView
            ) {
                this.breakAge();
            }
        }
        this.sinceSync += dt;
        if (
            this.sinceSync >= this.server.sync_interval &&
            this.syncing === 0 &&
            !this.paused
        ) {
            void this.sync();
        }
        const t = performance.now();
        if (this.toasts.length && t - this.toasts[0].at > 5000) {
            this.toasts = this.toasts.filter((x) => t - x.at <= 5000);
        }
        this.onFrame?.(dt);
    }

    private onVisibility = (): void => {
        if (document.visibilityState === 'hidden') {
            this.hiddenAt = Date.now();
            if (this.syncing === 0 && !this.paused) {
                void this.sync(false, true);
            }

            return;
        }
        // back after a long pause: the server counted the offline work, take its state
        if (
            this.hiddenAt &&
            Date.now() - this.hiddenAt > ECON.offline.min_seconds * 1000 &&
            !this.paused
        ) {
            gameApi
                .state(this.requestedScale)
                .then((st) => {
                    this.replace(st);
                    if (st.offline && st.offline.damage > 0) {
                        this.offline = st.offline;
                    }
                })
                .catch(() => undefined);
        }
        this.hiddenAt = 0;
    };

    private onPageHide = (): void => {
        if (this.syncing === 0 && !this.paused) {
            void this.sync(false, true);
        }
    };

    // ------------------------------------------------------------------ server state

    private replace(state: GameState): void {
        this.server = state;
        this.engine = new Engine(clone(state.snapshot));
        this.timescale = state.timescale || 1;
        this.resetSeen();
    }

    /** Keep the local game, take what only the server decides (items, mods, abilities owned). */
    private merge(state: GameState, flasks = false): void {
        this.server = state;
        this.timescale = state.timescale || 1;
        const s = this.engine.s;
        s.mods = clone(state.snapshot.mods);
        s.abilities_owned = [...state.snapshot.abilities_owned];
        if (flasks) {
            s.flasks = state.snapshot.flasks;
        }
    }

    private body(
        eraBreak: boolean,
        box: { p: Pending | null; e: Engine },
    ): SyncBody {
        const p = box.e.takePending();
        box.p = p;
        const body: SyncBody = {
            ...p,
            node_hits: box.e.s.node_hits,
            era_break: eraBreak,
        };
        if (this.requestedScale !== null) {
            body.timescale = this.requestedScale;
        }

        return body;
    }

    /** One sync. Network errors put the batch back; a refusal silently takes the server state. */
    sync(eraBreak = false, keepalive = false): Promise<SyncResponse | null> {
        this.syncing++;
        this.sinceSync = 0;
        const box: { p: Pending | null; e: Engine } = {
            p: null,
            e: this.engine,
        };

        return gameApi
            .sync(() => {
                box.e = this.engine;

                return this.body(eraBreak, box);
            }, keepalive)
            .then((res) => {
                this.syncs++;
                if (!res.ok) {
                    this.rejected++;
                    this.replace(res.state);
                } else if (eraBreak || res.break) {
                    this.replace(res.state);
                } else {
                    this.merge(res.state);
                    this.savedAt = performance.now();
                }
                if (!res.break || !this.breakView) {
                    this.notify(res.notices ?? []);
                }

                return res;
            })
            .catch(() => {
                if (box.p) {
                    this.engine.restorePending(box.p);
                }

                return null;
            })
            .finally(() => {
                this.syncing--;
            });
    }

    notify(notices: Notice[]): void {
        for (const n of notices) {
            this.toast(n.text);
        }
    }

    toast(text: string): void {
        this.toasts = [
            ...this.toasts.slice(-3),
            { id: ++this.toastId, text, at: performance.now() },
        ];
    }

    // ------------------------------------------------------------------ actions

    strike(target: StrikeTarget): StrikeResult | null {
        if (this.paused) {
            return null;
        }
        const hit = this.engine.strike(target);
        if (hit) {
            this.strikes++;
        }

        return hit;
    }

    useAbility(key: AbilityKey): boolean {
        const ok = !this.paused && this.engine.useAbility(key);
        if (ok) {
            sfx('event');
        }

        return ok;
    }

    useFlask(): boolean {
        if (this.paused || !this.engine.useFlask()) {
            return false;
        }
        sfx('buy');
        void this.sync();

        return true;
    }

    /** Game seconds of this age left before the server allows the break. */
    breakWait(): number {
        return Math.max(
            0,
            this.server.min_break_seconds - this.engine.s.age_time,
        );
    }

    breakReady(): boolean {
        return this.breakWait() <= 0;
    }

    breakAge(): void {
        if (this.breakView || !this.engine.broken() || !this.breakReady()) {
            return;
        }
        this.paused = true;
        this.breakError = null;
        const balance = this.server.balance;
        this.breakView = { phase: 'waiting', notices: [] };
        void this.sync(true).then((res) => {
            if (res && res.ok && res.break) {
                sfx('break');
                this.breakView = {
                    phase: 'done',
                    result: res.break,
                    progress: res.progress,
                    notices: res.notices ?? [],
                    balance,
                };
                if (this.bot) {
                    window.setTimeout(() => this.closeBreak(), 400);
                }

                return;
            }
            // refused (the server state is already taken) or not reachable: back to the stone
            this.breakView = null;
            this.paused = false;
            if (!res) {
                this.breakError = 'Could not reach the server. Try again.';
            }
        });
    }

    closeBreak(): void {
        this.breakView = null;
        this.paused = false;
        this.last = performance.now();
    }

    closeOffline(): void {
        this.offline = null;
    }

    /** Before a purchase: send what was played, so the server counts it first. */
    private async flush(): Promise<void> {
        const p = this.engine.pending;
        if (p.elapsed > 0 || p.clicks > 0 || p.flasks > 0) {
            await this.sync();
        }
    }

    async purchase(key: string): Promise<string | null> {
        try {
            await this.flush();
            const st = await gameApi.purchase(key, this.requestedScale);
            this.merge(st, true);
            sfx('buy');

            return null;
        } catch (e) {
            sfx('deny');

            return e instanceof ApiError
                ? e.message
                : 'Something went wrong. Try again.';
        }
    }

    async equip(
        slot: 'skin' | 'perk' | 'title',
        key: string,
    ): Promise<string | null> {
        try {
            await this.flush();
            const st = await gameApi.equip(slot, key, this.requestedScale);
            this.merge(st, true);
            sfx('buy');

            return null;
        } catch (e) {
            sfx('deny');

            return e instanceof ApiError
                ? e.message
                : 'Something went wrong. Try again.';
        }
    }

    // ------------------------------------------------------------------ bot (tests only)

    private botStep(step: number): void {
        const e = this.engine;
        const active = e.s.age_time < BOT_ACTIVE_SECONDS;
        if (active) {
            e.useAbility('fire_rush');
            this.botCarry += BOT_STRIKES_PER_SECOND * step;
            while (this.botCarry >= 1) {
                this.botCarry -= 1;
                const hit = e.strike(botTarget(e));
                if (hit) {
                    this.onAutoHit?.(hit);
                }
            }
        }
        buyGreedy(e, active);
    }

    // ------------------------------------------------------------------ sounds of the stone

    private resetSeen(): void {
        const e = this.engine;
        this.seen = {
            stage: stoneStage(e.progress()),
            fault: e.openFault(),
            geode: e.openGeode(),
            spark: e.openSpark(),
            quake: false,
            vein: false,
            age: e.s.age,
        };
    }

    private watchEvents(): void {
        const e = this.engine;
        if (this.seen.age !== e.s.age) {
            this.resetSeen();
        }
        const stage = stoneStage(e.progress());
        if (stage > this.seen.stage) {
            sfx('crack');
        }
        this.seen.stage = stage;
        const fault = e.openFault();
        const geode = e.openGeode();
        const spark = e.openSpark();
        const a = e.active();
        if (
            (fault >= 0 && fault !== this.seen.fault) ||
            (geode >= 0 && geode !== this.seen.geode) ||
            (spark >= 0 && spark !== this.seen.spark) ||
            (a.quake && !this.seen.quake) ||
            (a.vein && !this.seen.vein)
        ) {
            if (!this.bot) {
                sfx('event');
            }
        }
        this.seen.fault = fault >= 0 ? fault : this.seen.fault;
        this.seen.geode = geode >= 0 ? geode : this.seen.geode;
        this.seen.spark = spark >= 0 ? spark : this.seen.spark;
        this.seen.quake = !!a.quake;
        this.seen.vein = !!a.vein;
    }
}
