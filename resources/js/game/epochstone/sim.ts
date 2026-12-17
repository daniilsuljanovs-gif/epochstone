/**
 * Balance simulation (BRIEF 3.8): simulateAges(strategy, ages) runs the real engine with a bot
 * and returns how long each age takes. No DOM. The greedy strategy is the bot of
 * games/epochstone/balance-sim.py: 5 strikes per second for the first 5 minutes of an age,
 * then only workers; buys the worker with the best damage per Rubble, the tool while it is
 * cheaper and the player is active.
 */
import { ECON, crust } from './economy';
import type { Rules } from './engine';
import { Engine, newSnapshot } from './engine';
import { bestWorker } from './bot';

export interface AgeResult {
    age: number;
    seconds: number;
    echoes: number;
    workers: number[];
    tool: number;
}

export interface Strategy {
    /** strikes per second while active */
    clicksPerSecond: number;
    /** active seconds at the start of each age */
    activeSeconds: number;
    /** hit Fault Lines, Heart Seam nodes, Geodes, Echo Sparks and use Fire Rush while active */
    useEvents: boolean;
}

export const GREEDY: Strategy = {
    clicksPerSecond: 5,
    activeSeconds: 300,
    useEvents: true,
};

/** Same bot and rules as balance-sim.py (no events, no Heart Seam) for the comparison test. */
export const PY_RULES: Rules = { heartSeam: false, events: false };

export function simulateAges(
    strategy: Strategy = GREEDY,
    ages = 25,
    rules: Rules = { heartSeam: true, events: true },
    maxSecondsPerAge = 3600 * 48,
): AgeResult[] {
    const e = new Engine(newSnapshot(12345), rules);
    const out: AgeResult[] = [];

    for (let n = 1; n <= ages; n++) {
        let t = 0;
        let dt = 1;
        while (!e.broken()) {
            e.tick(dt);
            const active = t < strategy.activeSeconds;
            if (active) {
                if (strategy.useEvents) {
                    e.useAbility('fire_rush');
                }
                const strikes = Math.round(strategy.clicksPerSecond * dt);
                for (let k = 0; k < strikes; k++) {
                    e.strike(strategy.useEvents ? botTarget(e) : 'stone');
                }
            }
            t += dt;
            dt = t < 600 ? 1 : 10;
            buyGreedy(e, active);
            if (t > maxSecondsPerAge) {
                return out;
            }
            if (e.broken() && !Number.isFinite(e.s.damage_age)) {
                return out;
            }
        }
        const workers = [...e.s.workers];
        const tool = e.s.tool;
        e.pending.damage = 0;
        e.breakAge();
        out.push({ age: n, seconds: t, echoes: e.s.echoes, workers, tool });
    }

    return out;
}

export function botTarget(
    e: Engine,
): 'stone' | 'fault' | 'node' | 'geode' | 'spark' {
    if (e.openSpark() >= 0) {
        return 'spark';
    }
    if (e.openFault() >= 0) {
        return 'fault';
    }
    if (e.openGeode() >= 0) {
        return 'geode';
    }
    if (e.heartSeamAge() && e.s.heart_nodes < ECON.heart_seam.nodes) {
        return 'node';
    }

    return 'stone';
}

/** Greedy purchases of balance-sim.py. */
export function buyGreedy(e: Engine, active: boolean): void {
    for (let guard = 0; guard < 2000; guard++) {
        const best = bestWorker(e);
        const tcost = e.toolPrice(1);
        if (
            tcost <= e.s.rubble &&
            active &&
            (best === null || tcost < best.cost)
        ) {
            e.upgradeTool(1);
            continue;
        }
        if (best !== null) {
            e.hire(best.i, 1);
            continue;
        }
        break;
    }
}

export function summary(results: AgeResult[]): {
    minutes: number[];
    total120: number;
} {
    const minutes = results.map((r) => r.seconds / 60);
    const total120 = minutes.slice(0, 20).reduce((a, b) => a + b, 0) / 60;

    return { minutes, total120 };
}

export { crust };
