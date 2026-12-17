/**
 * Shapes of the Epochstone game API (/api/game/*). The server is the authority for the
 * balance, purchases, ranks and the age break; the client only shows what it gets.
 */
import type { Snapshot } from './engine';

export type ItemType = 'upgrade' | 'ability' | 'perk' | 'skin' | 'flask';

export interface Item {
    key: string;
    type: ItemType;
    title: string;
    description: string;
    level: number;
    max_level: number;
    next_price: number | null;
    owned: boolean;
    equipped: boolean;
    award: 'honour' | 'season' | 'rank' | null;
    condition: string | null;
    image: string | null;
    color: string | null;
    accent: string | null;
    stock?: number;
    left_today?: number;
}

export interface RankInfo {
    rank: number;
    lifetime_damage: number;
    next_rank_at: number | null;
    milestones: { rank: number; reward: string; claimed: boolean }[];
}

export interface Relic {
    age: number;
    name: string;
    image: string;
    light: string;
    unlocked: boolean;
    special: boolean;
}

export interface Rival {
    key: string;
    name: string;
    color: string;
    image: string | null;
    age: number;
    crack: number;
    label: string;
}

export interface GameState {
    snapshot: Snapshot;
    balance: number;
    items: Item[];
    loadout: { skin: string; perk: string | null; title: string | null };
    rank: RankInfo;
    earn: { daily_cap: number; today: number };
    relics: Relic[];
    rivals: Rival[];
    offline: { damage: number; seconds: number; cap_seconds: number } | null;
    fastest_age10: number | null;
    sync_interval: number;
    timescale: number;
    debug: boolean;
    min_break_seconds: number;
}

export interface BreakResult {
    age: number;
    age_name: string;
    relic: { name: string; image: string; light: string; special: boolean };
    echoes_gained: number;
    echoes_total: number;
    mult_before: number;
    mult_after: number;
    flint: number;
    flint_capped: boolean;
    next_age: { n: number; name: string };
}

export interface MissionProgress {
    key: string;
    title: string;
    period: string;
    value: number;
    target: number;
    done: boolean;
    reward_label: string;
}

export interface AchievementProgress {
    key: string;
    title: string;
    value: number;
    rank: string | null;
    new_rank: string | null;
    next_target: number | null;
}

export interface Progress {
    missions: MissionProgress[];
    achievements: AchievementProgress[];
    season: {
        name: string;
        gained: number;
        points: number;
        step: number;
        next_points: number | null;
    } | null;
}

export interface Notice {
    kind: string;
    text: string;
}

export interface SyncResponse {
    ok: boolean;
    reason?: string;
    state: GameState;
    break?: BreakResult;
    progress?: Progress;
    notices: Notice[];
}

export interface BoardRow {
    place: number;
    name: string;
    key: string;
    age: number;
    label: string;
    crack: number;
    echoes: number;
    is_rival: boolean;
    is_you: boolean;
    image: string | null;
    /** colour of the profile frame, if any */
    frame?: string | null;
    title?: string | null;
}

export interface BoardResponse {
    rows: BoardRow[];
    fastest_age10: number | null;
}

export type EquipSlot = 'skin' | 'perk' | 'title';
