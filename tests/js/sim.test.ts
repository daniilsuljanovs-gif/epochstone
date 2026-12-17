import { describe, expect, it } from 'vitest';
import { ECON } from '../../resources/js/game/epochstone/economy';
import {
    GREEDY,
    PY_RULES,
    simulateAges,
} from '../../resources/js/game/epochstone/sim';

// BRIEF 3.8 corridors, full rules (events, Heart Seam on 10 and 20).
describe('balance corridors (25 ages)', () => {
    const results = simulateAges(GREEDY, 25);
    const min = results.map((r) => r.seconds / 60);
    const c = ECON.corridors;

    it('reaches age 25 without getting stuck', () => {
        expect(results.length).toBe(25);
        for (const r of results) {
            expect(Number.isFinite(r.seconds)).toBe(true);
            expect(Number.isFinite(r.echoes)).toBe(true);
        }
    });

    it('age 1, ages 2-15, age 20, 1-20 total, age 25', () => {
        expect(min[0]).toBeGreaterThanOrEqual(c.age_1[0]);
        expect(min[0]).toBeLessThanOrEqual(c.age_1[1]);
        for (let n = 2; n <= 15; n++) {
            expect(min[n - 1], `age ${n}`).toBeGreaterThanOrEqual(
                c.ages_2_15[0],
            );
            expect(min[n - 1], `age ${n}`).toBeLessThanOrEqual(c.ages_2_15[1]);
        }
        expect(min[19]).toBeGreaterThanOrEqual(c.age_20[0]);
        expect(min[19]).toBeLessThanOrEqual(c.age_20[1]);
        const total = min.slice(0, 20).reduce((a, b) => a + b, 0) / 60;
        expect(total).toBeGreaterThanOrEqual(c.total_1_20_hours[0]);
        expect(total).toBeLessThanOrEqual(c.total_1_20_hours[1]);
        expect(min[24]).toBeLessThanOrEqual(c.age_25_max);
    });
});

// Same bot and rules as games/epochstone/balance-sim.py with the constants of economy.json
// (python balance-sim.py 16 9.5e5 2 0.02): age 1 8.2 min, age 10 9.0 min, age 20 21.2 min. Within +-25%.
describe('matches balance-sim.py', () => {
    const results = simulateAges({ ...GREEDY, useEvents: false }, 20, PY_RULES);
    const py: Record<number, number> = { 1: 8.2, 10: 9.0, 20: 21.2 };

    for (const n of [1, 10, 20]) {
        it(`age ${n}`, () => {
            const m = results[n - 1].seconds / 60;
            expect(m).toBeGreaterThanOrEqual(py[n] * 0.75);
            expect(m).toBeLessThanOrEqual(py[n] * 1.25);
        });
    }
});
