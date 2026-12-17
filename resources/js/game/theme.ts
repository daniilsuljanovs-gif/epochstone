/**
 * Look of the game in one place: view size, arena, colours and sizes of every shape.
 * Sprites come from the art atlas (see textures.ts); the generated fallback shapes use
 * these colours and radii when the art is missing.
 */
export const VIEW = { width: 960, height: 600 } as const;

export const ARENA = {
    radius: 640,
    rim: 14,
    hex: 46,
} as const;

export const COLORS = {
    skyTop: 0x0b1024,
    skyBottom: 0x1b1640,
    cloud: 0x2b2f5c,
    flash: 0xc7d2fe,
    island: 0x1e1b3a,
    floor: 0x141b2e,
    floorInner: 0x182238,
    grid: 0x26324f,
    rim: 0x5eead4,
    crystal: 0x67e8f9,
    crystalDeep: 0x0e7490,
    accent: 0xa78bfa,
    accentDeep: 0x6d28d9,
    accentLight: 0xe9d5ff,
    rust: 0xc2410c,
    rustDark: 0x5b2410,
    rustLight: 0xf59e0b,
    eye: 0xfde047,
    slag: 0xfb923c,
    shard: 0x67e8f9,
    bolt: 0xfff7d6,
    overcharge: 0xfde68a,
    lance: 0xa5f3fc,
    shield: 0x7dd3fc,
    danger: 0xef4444,
    white: 0xffffff,
    dark: 0x0f172a,
} as const;

/**
 * Default hull when there is no loadout (guest run): the free skin from
 * site.config.php game.items (key and colours must match it).
 */
export const DEFAULT_SKIN = 'standard';
export const DEFAULT_SKIN_COLOR = '#f59e0b';
export const DEFAULT_SKIN_ACCENT = '#fde68a';
export const DEFAULT_SKIN_TRAIL = '#fbbf24';
export const DEFAULT_SKIN_FLASH = '#fde68a';

export const FONT = '"Instrument Sans", ui-sans-serif, system-ui, sans-serif';

/** Collision radius of every entity in world units. Textures are drawn around it. */
export const RADIUS = {
    hero: 17,
    rival: 15,
    mite: 10,
    driller: 14,
    spitter: 15,
    bulwark: 26,
    hive: 28,
    overseer: 50,
    bolt: 5,
    slag: 7,
    shard: 7,
} as const;

/**
 * Display scale of each atlas frame, so the art matches the collision radius above
 * (the art is drawn at about the size of the old shapes; drones look a bit larger than their
 * hitbox, which is forgiving for the player; frames have transparent padding).
 */
export const ART_SCALE: Record<string, number> = {
    'hero-standard': 0.9,
    'hero-ember': 0.9,
    'hero-glacier': 0.9,
    'hero-prism': 0.9,
    'hero-rust': 0.9,
    'hero-verdant': 0.9,
    'hero-cobalt': 0.9,
    'hero-ivory': 0.9,
    'hero-nightshift': 0.9,
    'hero-goldrush': 0.9,
    'hero-dawnbreaker': 0.9,
    'hero-gilded': 0.9,
    'hero-hunter_gold': 0.9,
    'hero-longhaul_gold': 0.9,
    'hero-diamond': 0.9,
    'hero-breaker_diamond': 0.9,
    'hero-crown_diamond': 0.9,
    rival: 0.86,
    'rival-2': 0.78,
    'rival-3': 0.88,
    'rival-4': 0.86,
    'enemy-mite': 1,
    'enemy-driller': 1,
    'enemy-spitter': 1,
    'enemy-bulwark': 1,
    'enemy-hive': 1,
    'enemy-overseer': 1,
    bolt: 1,
    pellet: 1.2,
    lance: 1,
    seeker: 1,
    slag: 1.1,
    shard: 1,
    'pickup-repair': 0.9,
};

/** Parses "#rrggbb" into 0xrrggbb, with a fallback for bad input. */
export function hexColor(
    value: string | null | undefined,
    fallback = 0xffffff,
): number {
    if (!value || !/^#?[0-9a-f]{6}$/i.test(value)) {
        return fallback;
    }

    return parseInt(value.replace('#', ''), 16);
}
