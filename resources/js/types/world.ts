/**
 * Props of the world pages (Lore, Seasons, Missions, Achievements), as shaped by
 * app/Services/Game/WorldContent.php. `progress` / `owned` are null for guests.
 */

export type LoreChapter = {
    id: string;
    numeral: string;
    title: string;
    /** Number of the tool picture (1-20, /game/tools) shown in the margin. */
    tool: number | null;
    paragraphs: string[];
};

export type AgesReference = {
    title: string;
    intro: string;
    columns: string[];
    deep_row: string[];
    /** Names of the opening events by their key in economy.json. */
    events: Record<string, string>;
    no_event: string;
};

export type Lore = {
    title: string;
    meta: { title: string; description: string };
    intro: string;
    chapters: LoreChapter[];
    figures?: {
        after: string;
        src: string;
        small: string;
        alt: string;
        caption: string;
    }[];
    ages_reference?: AgesReference;
};

export type MissionReward = { coins?: number; season_points?: number };

export type Mission = {
    key: string;
    title: string;
    description: string | null;
    target: number;
    reward: MissionReward;
    progress: null | { value: number; done: boolean };
    locked: boolean;
};

/** Texts of a world page from content/*.php (copy), placeholders filled by the server. */
export type PageCopy = Record<string, string>;

export type Missions = {
    copy: PageCopy;
    resets: { daily_at: string; weekly_at: string };
    daily: Mission[];
    weekly: Mission[];
    career: Mission[];
};

export type RankKey = 'bronze' | 'silver' | 'gold' | 'diamond';

export type Achievement = {
    key: string;
    group: string;
    title: string;
    description: string;
    silver_title: string;
    badge: string | null;
    tiers: { rank: RankKey; target: number; reward_label: string }[];
    progress: null | {
        value: number;
        rank: RankKey | null;
        next_target: number | null;
    };
};

export type Honour = {
    key: string;
    title: string;
    description: string;
    condition_label: string;
    color: string;
    accent: string;
    trail: string;
    owned: boolean | null;
    /** Picture path when the art exists, null when it does not; undefined = try the usual path. */
    image?: string | null;
};

export type Achievements = {
    copy: PageCopy;
    ranks: Record<RankKey, string>;
    groups: string[];
    list: Achievement[];
    honours: Honour[];
};

export type SeasonReward = {
    coins?: number;
    title?: string;
    trail?: string;
    lives?: number;
    skin?: string;
};

export type Season = {
    copy: PageCopy;
    key: string;
    name: string;
    ends: string;
    theme: string;
    image: string | null;
    carries_over: string;
    track: {
        step: number;
        points: number;
        reward: SeasonReward;
        reward_label: string;
    }[];
    next: { name: string; status: string; text: string }[];
    progress: null | { points: number; step: number; claimed_steps: number[] };
};
