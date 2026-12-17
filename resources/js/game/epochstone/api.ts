/**
 * JSON client for the game API: same origin, session cookie, CSRF header from the XSRF-TOKEN cookie.
 * All calls go through one queue, so only one request is in flight at a time.
 */
import type { Pending } from './engine';
import type {
    BoardResponse,
    EquipSlot,
    GameState,
    SyncResponse,
} from './types';

export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
    ) {
        super(message);
    }
}

function xsrfToken(): string {
    const match = /(?:^|;\s*)XSRF-TOKEN=([^;]*)/.exec(document.cookie);

    return match ? decodeURIComponent(match[1]) : '';
}

async function request<T>(
    method: 'GET' | 'POST',
    url: string,
    body?: unknown,
    keepalive = false,
): Promise<T> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
    const init: RequestInit = {
        method,
        credentials: 'same-origin',
        headers,
        keepalive,
    };
    if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
        headers['X-XSRF-TOKEN'] = xsrfToken();
        init.body = JSON.stringify(body ?? {});
    }

    let response: Response;
    try {
        response = await fetch(url, init);
    } catch {
        throw new ApiError('Could not reach the server. Try again.', 0);
    }

    const data = (await response.json().catch(() => null)) as unknown;
    if (!response.ok) {
        const payload = (data ?? {}) as {
            message?: string;
            errors?: Record<string, string[]>;
        };
        const first = Object.values(payload.errors ?? {})[0]?.[0];
        throw new ApiError(
            first ?? payload.message ?? `Request failed (${response.status}).`,
            response.status,
        );
    }

    return data as T;
}

let chain: Promise<unknown> = Promise.resolve();
let busy = 0;

/** Run requests one after another. */
function queued<T>(job: () => Promise<T>): Promise<T> {
    busy++;
    const run = chain.then(job, job);
    chain = run.catch(() => undefined);

    return run.finally(() => {
        busy--;
    });
}

export function apiBusy(): boolean {
    return busy > 0;
}

export interface SyncBody extends Pending {
    node_hits: number;
    era_break: boolean;
    timescale?: number;
}

/** The test time scale travels with every call that returns a state (the server decides if it applies). */
function q(scale: number | null): string {
    return scale === null
        ? ''
        : `?timescale=${encodeURIComponent(String(scale))}`;
}

export const gameApi = {
    state: (scale: number | null = null) =>
        queued(() => request<GameState>('GET', '/api/game/state' + q(scale))),
    /** The body is built inside the queue, right before sending, so no batch is taken twice. */
    sync: (body: () => SyncBody, keepalive = false) =>
        queued(() =>
            request<SyncResponse>('POST', '/api/game/sync', body(), keepalive),
        ),
    purchase: (item: string, scale: number | null = null) =>
        queued(() =>
            request<GameState>('POST', '/api/game/purchase' + q(scale), {
                item,
            }),
        ),
    equip: (slot: EquipSlot, item: string, scale: number | null = null) =>
        queued(() =>
            request<GameState>('POST', '/api/game/equip' + q(scale), {
                slot,
                item,
            }),
        ),
    leaderboard: (period: 'week' | 'all') =>
        queued(() =>
            request<BoardResponse>(
                'GET',
                `/api/game/leaderboard?period=${period}`,
            ),
        ),
};
