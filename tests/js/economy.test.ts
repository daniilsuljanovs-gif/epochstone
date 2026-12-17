import { describe, expect, it } from 'vitest';
import {
    NO_MODS,
    ageInfo,
    bulkCost,
    clickDamage,
    crust,
    dps,
    echoGain,
    echoMult,
    eventTimes,
    formatNumber,
    guildRank,
    headStartWorkers,
    maxAfford,
    milestoneMult,
    nextMilestone,
    offlineCapSeconds,
    offlineDamage,
    rivalDepth,
    toolCost,
    workerCost,
} from '../../resources/js/game/epochstone/economy';
import { Engine, newSnapshot } from '../../resources/js/game/epochstone/engine';

// Numbers below are worked out by hand from BRIEF 3.
describe('prices', () => {
    it('worker price grows by 1.15 and scales by 10 per age', () => {
        expect(workerCost(0, 0, 1)).toBe(10);
        expect(workerCost(1, 2, 1)).toBeCloseTo(158.7, 6); // 120 * 1.15^2
        expect(workerCost(0, 0, 3)).toBeCloseTo(1000, 6); // 10 * 10^2
    });

    it('bulk price and Max', () => {
        expect(bulkCost(0, 0, 10, 1)).toBeCloseTo(203.0372, 3); // 10 * (1.15^10 - 1) / 0.15
        expect(maxAfford(0, 0, 203.04, 1)).toBe(10);
        expect(maxAfford(0, 0, 203, 1)).toBe(9);
        expect(maxAfford(4, 0, 100, 1)).toBe(0);
    });

    it('tool price', () => {
        expect(toolCost(0, 1)).toBe(8);
        expect(toolCost(1, 1)).toBeCloseTo(9.36, 9);
        expect(toolCost(0, 2)).toBeCloseTo(80, 9);
    });
});

describe('damage', () => {
    it('milestones double the worker output', () => {
        expect(milestoneMult(9)).toBe(1);
        expect(milestoneMult(10)).toBe(2);
        expect(milestoneMult(25)).toBe(4);
        expect(milestoneMult(300)).toBe(256);
        expect(nextMilestone(12)).toBe(25);
        expect(nextMilestone(300)).toBeNull();
    });

    it('DPS and click', () => {
        expect(dps([10, 0, 0, 0, 0], 1, 0, NO_MODS)).toBe(10); // 10 * 0.5 * 2
        expect(dps([0, 1, 0, 0, 0], 2, 50, NO_MODS)).toBeCloseTo(90, 9); // 4.5 * 10 * (1 + 0.02 * 50)
        expect(clickDamage(0, 1, 0, NO_MODS)).toBe(1);
        expect(clickDamage(25, 1, 0, NO_MODS)).toBe(52); // 26 * 2^1
        expect(clickDamage(0, 1, 0, NO_MODS, {}, 1000)).toBe(11); // + 1% of DPS
        expect(clickDamage(0, 1, 0, { ...NO_MODS, grip: 2 })).toBeCloseTo(
            1.5,
            9,
        ); // Hardened Grip +25% per level
    });

    it('Echo multiplier and Long Memory', () => {
        expect(echoMult(50)).toBe(2);
        expect(echoMult(50, 1)).toBeCloseTo(2.25, 9);
    });
});

describe('ages', () => {
    it('Crust and Heart Seam', () => {
        expect(crust(1)).toBe(950000);
        expect(crust(2)).toBe(15200000);
        expect(crust(10) / (9.5e5 * Math.pow(16, 9) * 4)).toBeCloseTo(1, 12); // Heart Seam x4
        expect(ageInfo(10).heartSeam).toBe(true);
        expect(ageInfo(21).name).toBe('Deep Stratum 21');
        expect(ageInfo(21).workers[0]).toBe('Star Smith II');
    });

    it('Echoes for a broken age', () => {
        expect(echoGain(1, 950000, NO_MODS)).toBe(2);
        expect(echoGain(1, 3800000, NO_MODS)).toBe(4); // 4x Crust doubles
        expect(echoGain(10, crust(10), NO_MODS)).toBe(30); // 20 + 50% Heart Seam
        expect(echoGain(1, 950000, { ...NO_MODS, perk: 'echo_chamber' })).toBe(
            2,
        ); // floor(2.2)
    });

    it('Head Start', () => {
        expect(headStartWorkers(3)).toEqual([30, 0, 0, 0, 0]);
        expect(headStartWorkers(4)).toEqual([40, 10, 0, 0, 0]);
    });
});

describe('offline, rank, numbers', () => {
    it('offline work is capped and halved', () => {
        expect(offlineDamage(100, 3 * 3600, NO_MODS)).toBe(360000); // cap 2 h, 50%
        expect(offlineCapSeconds({ ...NO_MODS, night_shift: 5 })).toBe(
            12 * 3600,
        );
        expect(
            offlineDamage(100, 3600, { ...NO_MODS, perk: 'patient_stone' }),
        ).toBe(270000);
    });

    it('Guild Rank', () => {
        expect(guildRank(1e6)).toBe(8);
        expect(guildRank(10)).toBe(1);
        expect(guildRank(1e40)).toBe(50);
    });

    it('number format', () => {
        expect(formatNumber(999999)).toBe('999 999');
        expect(formatNumber(1e6)).toBe('1M');
        expect(formatNumber(4.2e6)).toBe('4.2M');
        expect(formatNumber(41500000)).toBe('41.5M');
        expect(formatNumber(1.5e33)).toBe('1.5Dc');
        expect(formatNumber(4.15e40)).toBe('4.15e40');
    });
});

describe('events and rivals', () => {
    it('Fault Lines come every 25-45 s and are the same for the same seed', () => {
        const a = eventTimes('fault_line', 77, 1, 600);
        expect(a.length).toBeGreaterThanOrEqual(13);
        expect(a.length).toBeLessThanOrEqual(24);
        expect(eventTimes('fault_line', 77, 1, 600)).toEqual(a);
        expect(eventTimes('geode', 77, 2, 3600)).toEqual([]);
    });

    it('rival formulas', () => {
        expect(rivalDepth('ninefold', 35, 1)).toBeCloseTo(11, 9);
        expect(rivalDepth('redhand', 168, 1)).toBeGreaterThan(12);
        expect(rivalDepth('redhand', 168, 1)).toBeLessThan(14);
        const q = rivalDepth('quiethammer', 168, 3);
        expect(q).toBeGreaterThanOrEqual(1);
        expect(q).toBe(rivalDepth('quiethammer', 168, 3));
    });
});

describe('engine', () => {
    it('limits strikes to 15 per second', () => {
        const e = new Engine(newSnapshot(1));
        let ok = 0;
        for (let i = 0; i < 100; i++) {
            if (e.strike()) {
                ok++;
            }
        }
        expect(ok).toBe(5);
        e.tick(1);
        ok = 0;
        for (let i = 0; i < 100; i++) {
            if (e.strike()) {
                ok++;
            }
        }
        expect(ok).toBe(5); // refill 15/s, bucket of 5
    });

    it('break resets Rubble, workers and tool, keeps Echoes', () => {
        const e = new Engine(newSnapshot(1));
        e.s.rubble = 1000;
        e.hire(0, 10);
        e.s.damage_age = crust(1);
        e.s.earned_age = crust(1);
        expect(e.breakAge()).toBe(2);
        expect(e.s.age).toBe(2);
        expect(e.s.workers).toEqual([0, 0, 0, 0, 0]);
        expect(e.s.rubble).toBe(0);
        expect(e.s.echoes).toBe(2);
    });
});
