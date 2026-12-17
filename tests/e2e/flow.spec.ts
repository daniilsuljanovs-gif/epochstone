import { execSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, test } from '@playwright/test';
import type { Page, Response } from '@playwright/test';

/**
 * Task 04 under a new account, the Epochstone way: register, buy a demo pack, strike the stone,
 * hire a worker, spend Flint in the Workshop, collect offline work after last_sync_at is moved
 * back in the test database, break Age 1 -> 2 at ×200 time (Rubble and workers reset, Flint
 * purchases stay, Flint earned by the server), then a mission and an achievement done.
 */
const database = resolve('database/e2e.sqlite');

interface SyncState {
    balance: number;
    items: { key: string; level: number }[];
    snapshot: { age: number; rubble: number; workers: number[] };
}

interface SyncAnswer {
    ok: boolean;
    state: SyncState;
    break?: { age: number; flint: number; next_age: { n: number } };
}

function collectErrors(page: Page): string[] {
    const errors: string[] = [];
    page.on('console', (msg) => {
        if (msg.type() === 'error') {
            errors.push(msg.text());
        }
    });
    page.on('pageerror', (error) => errors.push(error.message));

    return errors;
}

/** Moves last_sync_at of the user's game two hours back (what a player away for two hours leaves). */
function awayTwoHours(email: string): void {
    const script = join(tmpdir(), `epoch-away-${process.pid}.php`);
    writeFileSync(
        script,
        `<?php
        date_default_timezone_set('UTC');
        $db = new PDO('sqlite:' . $argv[1]);
        $st = $db->prepare('UPDATE game_states SET last_sync_at = ? WHERE user_id = (SELECT id FROM users WHERE email = ?)');
        $st->execute([date('Y-m-d H:i:s', time() - 7200), $argv[2]]);
        echo $st->rowCount();
        `,
    );
    // php from Herd is a .bat on Windows: run it through the shell
    const changed = execSync(`php "${script}" "${database}" "${email}"`, {
        encoding: 'utf8',
    });
    expect(changed.trim()).toBe('1');
}

async function register(
    page: Page,
    email: string,
    password: string,
): Promise<void> {
    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Repeat password').fill(password);
    await page.getByTestId('register-next').click();
    await page.getByLabel('First name').fill('Mara');
    await page.getByLabel('Last name').fill('Holm');
    await page.getByLabel('Phone').fill('+46 70 123 45 67');
    await page.getByLabel('Date of birth').fill('1988-07-12');
    await page.getByTestId('register-next').click();
    await page.getByLabel('Street, house, apartment').fill('Drottninggatan 10');
    await page.getByLabel('City').fill('Stockholm');
    await page.getByLabel('Postal code').fill('111 51');
    await page.locator('#country').selectOption('SE');
    await page.locator('#terms').click();
    await page.getByTestId('register-next').click();
    await expect(page).toHaveURL(/\/account$/);
}

async function buyPebble(page: Page): Promise<void> {
    await page.goto('/checkout?package=pebble');
    await page.locator('#accept_terms').click();
    await page.locator('#accept_delivery').click();
    await page.getByTestId('pay-button').click();
    await expect(page).toHaveURL(/\/payment\/demo\//);
    await page.getByTestId('demo-pay').click();
    await expect(page.getByTestId('payment-status')).toHaveText(
        'Payment successful',
    );
}

async function serverState(page: Page): Promise<SyncState> {
    return page.evaluate(
        () =>
            JSON.parse(
                JSON.stringify(window.__epoch!.controller.server),
            ) as never,
    );
}

test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([
        {
            name: 'cookie_consent',
            value: encodeURIComponent(
                JSON.stringify({
                    necessary: true,
                    preferences: false,
                    analytics: false,
                    v: 1,
                    at: '',
                }),
            ),
            url: baseURL!,
        },
    ]);
});

test('new account: pack, strikes, Workshop, offline work, Age 1 -> 2, mission and achievement', async ({
    page,
}) => {
    test.setTimeout(5 * 60_000);
    const errors = collectErrors(page);
    const email = `mara${Date.now()}@example.com`;
    await register(page, email, 'Quarry-Pass-123');
    await buyPebble(page);

    // strikes and a hire
    await page.goto('/play?timescale=200');
    await expect(page.getByTestId('epoch-game')).toBeVisible();
    await page.waitForFunction(() => window.__epoch !== undefined);
    expect(await page.evaluate(() => window.__epoch!.age())).toBe(1);
    const stone = page.getByTestId('stone');
    for (let i = 0; i < 25; i++) {
        await stone.click({
            position: { x: 60 + (i % 5) * 12, y: 120 + (i % 4) * 20 },
        });
    }
    await expect
        .poll(() => page.evaluate(() => window.__epoch!.strikes()))
        .toBeGreaterThanOrEqual(10);
    await expect(page.getByTestId('hire-0')).toBeEnabled();
    await page.getByTestId('hire-0').click();
    await expect
        .poll(() => page.evaluate(() => window.__epoch!.engine.s.workers[0]))
        .toBeGreaterThanOrEqual(1);

    // spend Flint: Hardened Grip level 1 (the purchase first syncs what was played)
    const before = await serverState(page);
    expect(before.balance).toBe(500);
    await page.getByTestId('tab-workshop').click();
    await page.getByTestId('buy-grip').click();
    await expect.poll(async () => (await serverState(page)).balance).toBe(350);
    expect(
        (await serverState(page)).items.find((x) => x.key === 'grip')?.level,
    ).toBe(1);

    // offline work: away for two hours, the server counts it on the next visit
    await page.goto('/');
    await page.waitForTimeout(1500);
    awayTwoHours(email);
    await page.goto('/play');
    await expect(page.getByTestId('offline-close')).toBeVisible();
    await page.getByTestId('offline-close').click();
    await expect(page.getByTestId('offline-close')).toBeHidden();

    // Age 1 -> 2 at ×200 with the test bot; the break answer is the server state of the new age
    const breaks: SyncAnswer[] = [];
    page.on('response', async (response: Response) => {
        if (
            !response.url().includes('/api/game/sync') ||
            !(response.request().postData() ?? '').includes('"era_break":true')
        ) {
            return;
        }
        const body = (await response
            .json()
            .catch(() => null)) as SyncAnswer | null;
        if (body) {
            breaks.push(body);
        }
    });
    await page.goto('/play?timescale=200&bot=1');
    await page.waitForFunction(() => window.__epoch !== undefined);
    await expect
        .poll(() => breaks.length, { timeout: 60_000 })
        .toBeGreaterThanOrEqual(1);

    const first = breaks[0];
    expect(first.ok).toBe(true);
    expect(first.break?.age).toBe(1);
    expect(first.break?.next_age.n).toBe(2);
    expect(first.state.snapshot.age).toBe(2);
    expect(first.state.snapshot.rubble).toBe(0);
    expect(first.state.snapshot.workers.every((n) => n === 0)).toBe(true);
    expect(first.state.items.find((x) => x.key === 'grip')?.level).toBe(1);
    expect(first.break!.flint).toBeGreaterThan(0);
    expect(first.state.balance).toBeGreaterThanOrEqual(
        350 + first.break!.flint,
    );

    // five ages broken: career mission "Break Age 5" and the Bronze rank of Age Breaker
    await page.waitForFunction(() => (window.__epoch?.age() ?? 0) >= 6, null, {
        timeout: 3 * 60_000,
        polling: 500,
    });
    await page.goto('/missions');
    await expect(
        page
            .locator('[data-test="mission"][data-done="true"]')
            .filter({ hasText: 'Break Age 5' }),
    ).toHaveCount(1);
    await page.goto('/achievements');
    await expect(
        page.locator('[data-test="achievement"][data-key="age_breaker"]'),
    ).toHaveAttribute('data-rank', /bronze|silver|gold|diamond/);

    // earned Flint is not a purchase: one invoice only
    await page.goto('/account/payments');
    await expect(page.getByTestId('invoice-download')).toHaveCount(1);

    expect(errors, errors.join('\n')).toEqual([]);
});
