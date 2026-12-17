/**
 * Data shapes shared by the server API, the hangar and the game.
 * The server owns balance, prices and results; the client only shows them.
 */
export type ItemType = 'upgrade' | 'weapon' | 'perk' | 'skin' | 'life';

export type Item = {
    key: string;
    type: ItemType;
    title: string;
    description: string;
    level: number;
    max_level: number;
    next_price: number | null;
    /** Price of the item (first level for upgrades). */
    price: number;
    color: string | null;
    accent: string | null;
    trail: string | null;
    flash: string | null;
    stat: string | null;
    per_level: number | null;
    /** Earned only, never sold: honours skin (achievements) or season skin (season track). */
    award: 'honour' | 'season' | null;
    /** How an award skin is earned. */
    condition: string | null;
    /** Picture of the item (skin sprite or icon); null when the site has no art for it. */
    image?: string | null;
};

/** An earned title (shown next to the name in the leaderboard). */
export type Title = { key: string; label: string };

/** An engine trail from the season track. */
export type Trail = {
    key: string;
    title: string;
    color: string;
    owned: boolean;
    condition: string;
};

export type State = {
    balance: number;
    /** Coin icon URL; null when the site has no icon file. */
    coin_icon?: string | null;
    items: Item[];
    loadout: {
        weapon: string;
        skin: string;
        /** Colour of the equipped trail; null = the skin's own trail. */
        trail: string | null;
        title: string | null;
        perks: string[];
        upgrades: Record<string, number> | number[];
    };
    extra_lives: number;
    best_score: number;
    titles: Title[];
    /** Key of the selected title. */
    title: string | null;
    trails: Trail[];
    /** Key of the equipped trail. */
    trail: string | null;
    ship: Ship;
    earn: { per_run_max: number; per_day_max: number; today: number };
};

/** Ship level = sum of upgrade levels; milestones give a fixed reward once. */
export type Ship = {
    level: number;
    max_level: number;
    milestones: { level: number; reward: string; claimed: boolean }[];
};

export type BotStyle = 'aggressive' | 'sniper' | 'tank' | 'collector';

export type Bot = {
    key: string;
    name: string;
    style: BotStyle;
    color: string;
    /** Atlas frame of the rival's drone; without it the tinted `rival` shape is used. */
    sprite?: string;
    skill: number;
};

export type Entry = {
    name: string;
    title?: string | null;
    score: number;
    is_bot: boolean;
    is_you: boolean;
};

export type FinishResponse = {
    saved: boolean;
    best_score: number;
    rank: number | null;
    min_seconds: number;
    crystals: number;
    earned: number;
    earn_capped: 'run' | 'day' | null;
    progress: RunProgress | null;
    leaderboard: Entry[];
    state: State;
};

/** Mission, achievement and season progress made in one run (counted by the server). */
export type RunProgress = {
    /** false: the result did not pass the server checks, nothing was counted. */
    counted: boolean;
    missions: {
        key: string;
        title: string;
        period: 'daily' | 'weekly' | 'career';
        value: number;
        target: number;
        done: boolean;
        reward_label: string;
    }[];
    achievements: {
        key: string;
        title: string;
        before: number;
        value: number;
        rank: string | null;
        new_rank: string | null;
        next_target: number | null;
    }[];
    season: {
        name: string;
        gained: number;
        points: number;
        step: number;
        next_points: number | null;
    } | null;
    notices: {
        kind: 'mission' | 'rank' | 'title' | 'skin' | 'trail' | 'season';
        text: string;
    }[];
};

/** One line of the live scoreboard of the current run. */
export type BoardLine = {
    key: string;
    name: string;
    score: number;
    isBot: boolean;
    down: boolean;
};

/** What the scene reports to the React HUD several times per second. */
export type HudSnapshot = {
    hull: number;
    maxHull: number;
    score: number;
    wave: number;
    time: number;
    kills: number;
    crystals: number;
    lives: number;
    shield: boolean | null;
    dash: number | null;
    autoFire: boolean;
    touch: boolean;
    boss: number | null;
    board: BoardLine[];
};

export type RunSummary = {
    score: number;
    wave: number;
    kills: number;
    crystals: number;
    /** Highest wave cleared. */
    wavesCleared: number;
    /** Chargers destroyed by the player. */
    chargers: number;
    /** Bosses (overseer) defeated in this run. */
    bossKills: number;
    repairKits: number;
    /** Longest streak of waves cleared without losing hull. */
    cleanWaves: number;
    duration: number;
    bots: { key: string; score: number }[];
    board: BoardLine[];
};

export type RunEndResult = {
    summary: RunSummary;
    saved: boolean | null;
    minSeconds: number | null;
    rank: number | null;
    bestScore: number | null;
    leaderboard: Entry[] | null;
    /** Coins credited by the server for this run, and the cap that cut it, if any. */
    earned: number | null;
    earnCapped: 'run' | 'day' | null;
    progress: RunProgress | null;
    /** Fresh state after the run (balance, ship level). */
    state: State | null;
    error: string | null;
};
