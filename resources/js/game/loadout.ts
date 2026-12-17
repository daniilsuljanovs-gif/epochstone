import { isWeapon, RULES } from './defs';
import type { WeaponKey } from './defs';
import {
    DEFAULT_SKIN,
    DEFAULT_SKIN_ACCENT,
    DEFAULT_SKIN_COLOR,
    DEFAULT_SKIN_FLASH,
    DEFAULT_SKIN_TRAIL,
    hexColor,
} from './theme';
import type { State } from './types';

/**
 * Stats the scene uses for the player's drone, computed from the server state.
 * The server decides what is owned; this only turns levels into numbers.
 */
export type Loadout = {
    weapon: WeaponKey;
    /** Skin key: the sprite is `hero-<skin>`, else the base drone recoloured in `color` and `accent`. */
    skin: string;
    color: number;
    accent: number;
    trail: number;
    /** Muzzle flash colour. */
    flash: number;
    maxHull: number;
    speedMul: number;
    fireRateMul: number;
    pickupMul: number;
    regen: number;
    /** Reactor Core: multiplier of the player's damage. */
    damageMul: number;
    /** Salvage Rig: multiplier of crystals dropped by enemies the player destroys. */
    salvageMul: number;
    overcharge: boolean;
    shield: boolean;
    dash: boolean;
};

export const BASE_LOADOUT: Loadout = {
    weapon: 'blaster',
    skin: DEFAULT_SKIN,
    color: hexColor(DEFAULT_SKIN_COLOR),
    accent: hexColor(DEFAULT_SKIN_ACCENT),
    trail: hexColor(DEFAULT_SKIN_TRAIL),
    flash: hexColor(DEFAULT_SKIN_FLASH),
    maxHull: RULES.baseHull,
    speedMul: 1,
    fireRateMul: 1,
    pickupMul: 1,
    regen: 0,
    damageMul: 1,
    salvageMul: 1,
    overcharge: false,
    shield: false,
    dash: false,
};

/** `upgrades` comes as an object, or as an empty array when nothing is owned. */
export function upgradeLevels(state: State): Record<string, number> {
    const raw = state.loadout.upgrades;

    return Array.isArray(raw) ? {} : raw;
}

export function loadoutFromState(state: State | null | undefined): Loadout {
    if (!state) {
        return BASE_LOADOUT;
    }

    const levels = upgradeLevels(state);
    const stats: Record<string, number> = {};
    for (const item of state.items) {
        if (item.type !== 'upgrade' || !item.stat) {
            continue;
        }
        const level = levels[item.key] ?? item.level;
        stats[item.stat] =
            (stats[item.stat] ?? 0) + (item.per_level ?? 0) * level;
    }

    const skin = state.items.find((i) => i.key === state.loadout.skin);
    const perks = new Set(state.loadout.perks);

    return {
        weapon: isWeapon(state.loadout.weapon)
            ? state.loadout.weapon
            : 'blaster',
        skin: skin?.key ?? DEFAULT_SKIN,
        color: hexColor(skin?.color ?? DEFAULT_SKIN_COLOR),
        accent: hexColor(skin?.accent ?? skin?.color ?? DEFAULT_SKIN_ACCENT),
        // an equipped trail (season track) replaces the skin's own trail colour
        trail: hexColor(
            state.loadout.trail ??
                skin?.trail ??
                skin?.color ??
                DEFAULT_SKIN_TRAIL,
        ),
        flash: hexColor(skin?.flash ?? DEFAULT_SKIN_FLASH),
        maxHull: RULES.baseHull + (stats.max_hp ?? 0),
        speedMul: 1 + (stats.speed_pct ?? 0) / 100,
        fireRateMul: 1 + (stats.fire_rate_pct ?? 0) / 100,
        pickupMul: 1 + (stats.pickup_pct ?? 0) / 100,
        regen: stats.regen ?? 0,
        damageMul: 1 + (stats.damage_pct ?? 0) / 100,
        salvageMul: 1 + (stats.salvage_pct ?? 0) / 100,
        overcharge: perks.has('overcharge'),
        shield: perks.has('shield'),
        dash: perks.has('dash'),
    };
}
