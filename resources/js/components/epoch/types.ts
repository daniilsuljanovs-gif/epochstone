/**
 * Data of the Epochstone home page: `epoch` (App\Support\EpochHome, numbers from
 * resources/game/economy.json and site.config.php landing) and `home` (content/home.php,
 * every word of the page).
 */

export type EpochAge = {
    n: number;
    name: string;
    tool: string;
    workers: string[];
    group: string;
    material: string;
    light: string;
    heart_seam: boolean;
    era: string | null;
    era_wide: string | null;
    tool_img: string | null;
    tool_thumb: string | null;
    /** Metres from the surface to the top of this layer, and its thickness. */
    top_m: number;
    metres: number;
};

export type EpochMark = {
    key: string;
    title: string;
    description: string;
    color: string;
    accent: string;
    source: 'shop' | 'rank' | 'gold' | 'diamond' | 'season';
    unlock: string;
    image: string | null;
    thumb: string | null;
    /** 768 px render for the large exhibit on high-density screens. */
    large: string | null;
};

export type EpochRival = {
    key: string;
    name: string;
    color: string;
    style: string;
    image: string | null;
    thumb: string | null;
    series: number[];
    now: number;
    hours: number;
};

export type EpochData = {
    crust: number;
    crust_growth: number;
    cost_growth: number;
    built: number;
    milestones: number[];
    per_echo: number;
    fault_mult: number;
    heart_nodes: number;
    heart_every: number;
    offline_hours: number;
    one_each_dps: number;
    offline_pct: number;
    ages: EpochAge[];
    marks: EpochMark[];
    rivals: EpochRival[];
    relics: {
        list: {
            n: number;
            to: number;
            name: string;
            light: string;
            image: string | null;
            thumb: string | null;
        }[];
        heart: string | null;
    };
    echo_track: { n: number; echoes: number; mult: number }[];
    ranks: { rank: number; label: string; mark: string | null }[];
    guilds: Record<string, { color: string; image: string | null }>;
};

export type BoardRow = {
    place: number;
    name: string;
    key: string | null;
    depth: number;
    age: number;
    crack: number;
    echoes: number;
    is_rival: boolean;
    is_you: boolean;
    label: string;
};

/** Head of a plate: title with an italic second line, a lead. */
type Plate = { title: string; italic: string; lead: string };

export type ScrollBlock = { id: string; layer: number; label: string };

export type EpochContent = {
    meta: { title: string; description: string; shop: string; free: string };
    scroll: {
        label: string;
        contents: string;
        surface: string;
        deep: string;
        age: string;
        plate: string;
        metres: string;
        blocks: ScrollBlock[];
    };
    hero: {
        eyebrow: string;
        lead: string;
        note_guest: string;
        note_user: string;
        play: string;
        prices: string;
        cue: string;
        hint: string;
        crust: string;
        strike: string;
        strikes: string;
        broken: string;
        again: string;
    };
    how: {
        title: string;
        italic: string;
        entry: string;
        steps: { title: string; time: string; text: string }[];
        scene: Record<
            'crust' | 'dps' | 'fault' | 'echoes' | 'break' | 'specimen',
            string
        >;
        controls_title: string;
        controls: { title: string; text: string }[];
    };
    ages: Plate & {
        age: string;
        tool: string;
        workers: string;
        heart: string;
        deep_title: string;
        deep_text: string;
    };
    gameplay: Plate & {
        alt: string;
        labels: string[];
        play: string;
        pause: string;
    };
    cabinet: Plate & {
        drawers: string;
        number: string;
        source: string;
        unlock: string;
        sources: Record<EpochMark['source'], string>;
        note: string;
        alt: string;
    };
    shop: Plate & {
        groups: Record<string, string>;
        from: string;
        levels: string;
        prices_title: string;
        prices_lead: string;
        tag: string;
        buy: string;
        custom_title: string;
        custom_note: string;
        custom_cta: string;
    };
    relics: Plate & {
        heart_title: string;
        heart_text: string;
        ages: string;
        number: string;
        locked: string;
        shown: number;
    };
    rivals: Plate & {
        notes: Record<string, string>;
        styles: Record<string, string>;
        pace: string;
        now: string;
        age: string;
        chart: string;
        mon: string;
        sun: string;
    };
    progress: Plate & {
        age: string;
        echo_title: string;
        rank_title: string;
        rank_lead: string;
        rank: string;
    };
    season: {
        italic: string;
        lead: string;
        points: string;
        xp: string;
        guest: string;
        all: string;
        step: string;
        row: string;
        track_label: string;
        alt: string;
    };
    leaderboard: Plate & {
        surface: string;
        chart_label: string;
        cols: string[];
        list_label: string;
        you: string;
        cta_user: string;
        cta_guest: string;
    };
    faq: {
        title: string;
        italic: string;
        contact_before: string;
        contact_link: string;
        contact_after: string;
    };
    final: {
        title: string;
        line: string;
        lead_guest: string;
        lead_user: string;
        cta_user: string;
        login_title: string;
        or: string;
        alt: string;
    };
};

/** Hero media from App\Support\Site::hero(): the stone (LCP picture) and the gameplay reel. */
export type HeroMedia = {
    poster: string | null;
    poster_avif?: string | null;
    poster_webp?: string | null;
    poster_width?: number;
    poster_height?: number;
    poster_alt?: string;
    poster_sizes?: string;
    /** Dark hills laid over the sky (srcset). */
    hills?: string | null;
    /** The stone the visitor strikes. */
    stone?: {
        avif: string | null;
        webp: string | null;
        src: string;
        sizes: string;
        alt: string;
    } | null;
    /** srcset of the later stages of the stone, by key (stone-crack-1, stone-crack-2, stone-heart). */
    stages?: Record<string, string>;
    gameplay?: {
        mp4: string | null;
        webm: string | null;
        poster: string;
        width: number;
        height: number;
    } | null;
};

const grouped = new Intl.NumberFormat('en-GB');

/** 950000 -> "950 000" (BRIEF 3.1: whole numbers with spaces up to a million). */
export function spaced(n: number): string {
    return grouped.format(Math.round(n)).replace(/,/g, ' ');
}

export function listJoin(words: string[]): string {
    if (words.length < 2) {
        return words.join('');
    }

    return `${words.slice(0, -1).join(', ')} and ${words[words.length - 1]}`;
}

/** Replaces {key} with values[key] in every string of a content object (keeps its shape). */
export function fillDeep<T>(
    value: T,
    values: Record<string, string | number>,
): T {
    if (typeof value === 'string') {
        return value.replace(/\{(\w+)\}/g, (all, key: string) =>
            values[key] !== undefined ? String(values[key]) : all,
        ) as T;
    }
    if (Array.isArray(value)) {
        return value.map((item) => fillDeep(item, values)) as T;
    }
    if (value && typeof value === 'object') {
        return Object.fromEntries(
            Object.entries(value).map(([k, v]) => [k, fillDeep(v, values)]),
        ) as T;
    }

    return value;
}

/** Metres from the surface to the floor of the last hand-built age. */
export function bottomOf(epoch: EpochData): number {
    const last = epoch.ages[epoch.ages.length - 1];

    return last ? last.top_m + last.metres : 0;
}

/** Thickness of a Deep layer: the same as the last hand-built one. */
export function deepMetres(epoch: EpochData): number {
    return epoch.ages[epoch.ages.length - 1]?.metres ?? 300;
}

/** Top of a layer in metres: 0 = surface, 1..20 hand-built ages, 21+ Deep Strata. */
export function layerTop(epoch: EpochData, layer: number): number {
    if (layer <= 0) {
        return 0;
    }
    const age = epoch.ages[layer - 1];
    if (age) {
        return age.top_m;
    }

    return (
        bottomOf(epoch) + (layer - epoch.ages.length - 1) * deepMetres(epoch)
    );
}

/** "−3 950 m" with a real minus sign. */
export function metres(m: number, unit = 'm'): string {
    return m <= 0 ? `0 ${unit}` : `−${spaced(m)} ${unit}`;
}

/** Game numbers for the placeholders of content/home.php. */
export function epochValues(epoch: EpochData): Record<string, string | number> {
    const last = epoch.echo_track[epoch.echo_track.length - 1];

    return {
        crust: spaced(epoch.crust),
        crust_growth: epoch.crust_growth,
        ages: epoch.built,
        milestones: listJoin(epoch.milestones.map(String)),
        per_echo: `${Math.round(epoch.per_echo * 100)}%`,
        fault_mult: epoch.fault_mult,
        cost_growth: `${Math.round((epoch.cost_growth - 1) * 100)}%`,
        heart_nodes: epoch.heart_nodes,
        heart_every: epoch.heart_every,
        offline_hours: epoch.offline_hours,
        offline_pct: `${Math.round(epoch.offline_pct * 100)}%`,
        echo_max: last ? last.mult.toFixed(2) : '1.00',
        marks: epoch.marks.length,
        rivals: epoch.rivals.length,
        bottom: spaced(bottomOf(epoch)),
    };
}

/** Roman numeral for plate and exhibit numbers (1..39). */
export function roman(n: number): string {
    const parts: [number, string][] = [
        [10, 'X'],
        [9, 'IX'],
        [5, 'V'],
        [4, 'IV'],
        [1, 'I'],
    ];
    let out = '';
    let rest = n;
    for (const [value, sign] of parts) {
        while (rest >= value) {
            out += sign;
            rest -= value;
        }
    }

    return out;
}

/** Name of a layer for plate heads and the rail: "Surface", "Age 3 · Age of Copper", "Deep 24". */
export function layerName(
    epoch: EpochData,
    layer: number,
    scroll: EpochContent['scroll'],
): string {
    if (layer <= 0) {
        return scroll.surface;
    }
    const age = epoch.ages[layer - 1];

    return age ? age.name : `${scroll.deep} ${layer}`;
}
