/**
 * Purchase choice of the greedy bot (balance simulation and the local test bot on /play).
 */
import { ECON, ageScale, commonMult, milestoneMult } from './economy';
import type { Engine } from './engine';

/** Affordable worker with the best extra damage per Rubble, or null. */
export function bestWorker(e: Engine): { i: number; cost: number } | null {
    const s = e.s;
    const m = commonMult(s.echoes, s.mods);
    let best: { i: number; cost: number; v: number } | null = null;
    for (let i = 0; i < ECON.workers.length; i++) {
        const cost = e.workerPrice(i, 1);
        if (cost > s.rubble) {
            continue;
        }
        const k = s.workers[i];
        const gain =
            ECON.workers[i].dps *
            ageScale(s.age) *
            m *
            (milestoneMult(k + 1) * (k + 1) - milestoneMult(k) * k);
        const v = gain / cost;
        if (best === null || v > best.v) {
            best = { i, cost, v };
        }
    }

    return best;
}
