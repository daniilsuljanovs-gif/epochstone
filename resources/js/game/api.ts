import type { Entry, FinishResponse, State } from './types';

/**
 * Tiny JSON client for the game API (same origin, session cookie, CSRF header).
 */
export class ApiError extends Error {
    constructor(
        message: string,
        public status: number,
        public errors: Record<string, string[]> = {},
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
): Promise<T> {
    const headers: Record<string, string> = {
        Accept: 'application/json',
        'X-Requested-With': 'XMLHttpRequest',
    };
    const init: RequestInit = { method, credentials: 'same-origin', headers };
    if (method === 'POST') {
        headers['Content-Type'] = 'application/json';
        headers['X-XSRF-TOKEN'] = xsrfToken();
        init.body = JSON.stringify(body ?? {});
    }

    let response: Response;
    try {
        response = await fetch(url, init);
    } catch {
        throw new ApiError('Network error. Please try again.', 0);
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
            payload.errors ?? {},
        );
    }

    return data as T;
}

export const gameApi = {
    state: () => request<State>('GET', '/api/game/state'),
    purchase: (item: string) =>
        request<State>('POST', '/api/game/purchase', { item }),
    equip: (slot: 'weapon' | 'skin' | 'title' | 'trail', item: string) =>
        request<State>('POST', '/api/game/equip', { slot, item }),
    startRun: () =>
        request<{ run_id: number; state: State }>('POST', '/api/game/runs'),
    useLife: (runId: number) =>
        request<{ extra_lives: number }>(
            'POST',
            `/api/game/runs/${runId}/life`,
        ),
    finishRun: (
        runId: number,
        result: {
            score: number;
            wave: number;
            kills: number;
            crystals: number;
            waves_cleared: number;
            kills_charger: number;
            boss_kills: number;
            repair_kits: number;
            clean_waves: number;
            duration: number;
            bots: { key: string; score: number }[];
        },
    ) =>
        request<FinishResponse>(
            'POST',
            `/api/game/runs/${runId}/finish`,
            result,
        ),
    leaderboard: () => request<Entry[]>('GET', '/api/game/leaderboard'),
};
