import { readFileSync } from 'node:fs';
import { devices, expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Epochstone on /play: real strikes and a hire, the test bot breaking 25 ages at ×200 time
 * with every sync accepted by the server, and the phone layout.
 */
const config = readFileSync('site.config.php', 'utf8');
const reviewerEmail =
    /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*(?:env\('REVIEWER_EMAIL',\s*)?'([^']+)'/.exec(
        config,
    )![1];
const reviewerPassword = process.env.REVIEWER_PASSWORD!;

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

function numberOf(text: string): number {
    const t = text.replace(/\s/g, '');
    const m = /^([\d.]+)([A-Za-z]*)$/.exec(t);
    if (!m) {
        return Number.NaN;
    }
    const pow: Record<string, number> = {
        '': 0,
        K: 3,
        M: 6,
        B: 9,
        T: 12,
        Qa: 15,
        Qi: 18,
    };

    return Number(m[1]) * 10 ** (pow[m[2]] ?? 0);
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

async function login(page: Page): Promise<void> {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(reviewerEmail);
    await page.getByLabel('Password', { exact: true }).fill(reviewerPassword);
    await page.getByTestId('login-button').click();
    await expect(page).toHaveURL(/\/account$/);
}

async function openGame(page: Page, url = '/play'): Promise<void> {
    await page.goto(url);
    await expect(page.getByTestId('epoch-game')).toBeVisible();
    const offline = page.getByTestId('offline-close');
    if (await offline.isVisible().catch(() => false)) {
        await offline.click();
    }
}

test('strikes on the stone give Rubble, a hired worker gives damage per second', async ({
    page,
}) => {
    const errors = collectErrors(page);
    await login(page);
    await openGame(page);

    const rubble = page.getByTestId('stat-rubble');
    const dps = page.getByTestId('stat-dps');
    await expect(page.getByTestId('age-name')).toContainText('Age of');
    await expect(page.getByTestId('rivals')).toContainText('Redhand Lodge');
    const dpsBefore = await dps.innerText();

    const stone = page.getByTestId('stone');
    for (let i = 0; i < 20; i++) {
        await stone.click({
            position: { x: 60 + (i % 5) * 12, y: 120 + (i % 4) * 20 },
        });
        await page.waitForTimeout(80);
    }
    await expect
        .poll(async () => numberOf(await rubble.innerText()))
        .toBeGreaterThanOrEqual(10);

    const count = page.getByTestId('worker-count-0');
    const before = await count.innerText();
    await page.getByTestId('hire-0').click();
    await expect(count).not.toHaveText(before);
    await expect(dps).not.toHaveText(dpsBefore);
    await expect
        .poll(async () => numberOf(await dps.innerText()))
        .toBeGreaterThan(0);

    await page.getByTestId('tab-workshop').click();
    await expect(page.getByTestId('panel-workshop')).toBeVisible();
    await page.getByTestId('tab-relics').click();
    await expect(page.getByTestId('panel-relics')).toBeVisible();
    await page.getByTestId('tab-board').click();
    await expect(page.getByTestId('leaderboard')).toBeVisible();
    await expect(page.getByTestId('leaderboard')).not.toContainText(
        /\b(AI|bot)\b/i,
    );
    await page.getByTestId('tab-stone').click();
    await expect(page.getByTestId('stone')).toBeVisible();

    expect(errors, errors.join('\n')).toEqual([]);
});

test('the test bot breaks 25 ages at ×200 time and the server accepts every sync', async ({
    page,
}) => {
    test.setTimeout(11 * 60_000);
    const errors = collectErrors(page);
    let syncs = 0;
    const refused: string[] = [];
    page.on('response', async (response) => {
        if (!response.url().includes('/api/game/sync')) {
            return;
        }
        syncs++;
        const body = (await response.json().catch(() => null)) as {
            ok?: boolean;
            reason?: string;
        } | null;
        if (!body || body.ok !== true) {
            refused.push(`${response.status()} ${body?.reason ?? 'no body'}`);
        }
    });

    await login(page);
    await openGame(page, '/play?timescale=200&bot=1');
    await page.waitForFunction(() => window.__epoch !== undefined);
    await page.waitForFunction(() => (window.__epoch?.age() ?? 0) >= 26, null, {
        timeout: 10 * 60_000,
        polling: 1000,
    });

    // at ×200 an age takes 1.5-3 s of real time, shorter than the 20 s sync interval,
    // so every age goes to the server in the sync with its break: one checked sync per age at least
    expect(syncs).toBeGreaterThanOrEqual(25);
    expect(refused, refused.join('\n')).toEqual([]);
    expect(errors, errors.join('\n')).toEqual([]);
});

const { defaultBrowserType: _browser, ...pixel } = devices['Pixel 7'];

test.describe('phone', () => {
    test.use(pixel);

    test('a tap strikes the stone, the tabs below switch, full screen is there', async ({
        page,
    }) => {
        const errors = collectErrors(page);
        await login(page);
        await openGame(page);

        await expect(page.getByTestId('game-fullscreen')).toBeVisible();
        await page.getByTestId('stone').tap();
        await page.getByTestId('stone').tap();
        await expect
            .poll(() => page.evaluate(() => window.__epoch?.strikes() ?? 0))
            .toBeGreaterThanOrEqual(1);

        await page.getByTestId('mtab-tools').tap();
        await expect(page.getByTestId('tool')).toBeVisible();
        await page.getByTestId('mtab-abilities').tap();
        await expect(page.getByTestId('abilities')).toBeVisible();
        await page.getByTestId('mtab-workshop').tap();
        await expect(page.getByTestId('panel-workshop')).toBeVisible();
        await page.getByTestId('mtab-relics').tap();
        await expect(page.getByTestId('panel-relics')).toBeVisible();
        await page.getByTestId('mtab-board').tap();
        await expect(page.getByTestId('leaderboard')).toBeVisible();
        await page.getByTestId('mtab-workers').tap();
        await expect(page.getByTestId('workers')).toBeVisible();

        // the stone takes the upper part of the screen
        const box = await page.getByTestId('scene').boundingBox();
        const viewport = page.viewportSize()!;
        expect(box!.height).toBeGreaterThan(viewport.height * 0.4);

        expect(errors, errors.join('\n')).toEqual([]);
    });
});
