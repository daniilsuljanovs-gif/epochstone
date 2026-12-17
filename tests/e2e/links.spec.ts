import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Crawls every internal link (as a guest and as the reviewer) and fails on broken ones.
 * Also checks that every page has the footer with all legal links.
 */
const config = readFileSync('site.config.php', 'utf8');
const reviewerEmail =
    /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*(?:env\('REVIEWER_EMAIL',\s*)?'([^']+)'/.exec(
        config,
    )![1];
const reviewerPassword = process.env.REVIEWER_PASSWORD!;
// shop.guest_visible in site.config.php: false hides prices, packages and the catalog from guests.
const shopForGuests = /'guest_visible'\s*=>\s*true/.test(config);
// Pages that send guests to the login page (shop and checkout unless shop.guest_visible, /play always).
const loginOnly = shopForGuests ? ['/play'] : ['/shop', '/checkout', '/play'];

const requiredPages = [
    '/',
    ...(shopForGuests ? ['/shop'] : []),
    '/about',
    '/contact',
    '/lore',
    '/seasons',
    '/missions',
    '/achievements',
    '/login',
    '/register',
    '/forgot-password',
    '/legal/terms',
    '/legal/privacy',
    '/legal/cookies',
    '/legal/refund',
    '/legal/delivery',
];
// Game pages (task 07): open to guests, linked from the header menu and the footer.
const worldPages = ['/lore', '/seasons', '/missions', '/achievements'];
const footerLinks = [
    ...worldPages,
    '/legal/terms',
    '/legal/privacy',
    '/legal/cookies',
    '/legal/refund',
    '/legal/delivery',
    '/about',
    '/contact',
];
const skip = [/^\/logout/, /^\/account\/invoices\//, /^\/payment\//];

async function crawl(
    page: Page,
    start: string[],
    limit = 80,
): Promise<string[]> {
    const origin = new URL(
        page.url() === 'about:blank' ? 'http://127.0.0.1:8123' : page.url(),
    ).origin;
    const seen = new Set<string>();
    const queue = [...start];
    const problems: string[] = [];

    while (queue.length && seen.size < limit) {
        const path = queue.shift()!;
        if (seen.has(path) || skip.some((r) => r.test(path))) {
            continue;
        }
        seen.add(path);

        const response = await page.goto(path);
        const status = response?.status() ?? 0;
        if (status >= 400 || status === 0) {
            problems.push(`${path} -> ${status}`);
            continue;
        }

        const footer = page.getByTestId('site-footer');
        // The home page starts the app after the hero poster is painted, after `load`.
        await footer
            .waitFor({ state: 'attached', timeout: 5000 })
            .catch(() => {});
        if ((await footer.count()) === 0) {
            problems.push(`${path}: no footer`);
        } else {
            const hrefs = await footer
                .locator('a')
                .evaluateAll((as) => as.map((a) => a.getAttribute('href')));
            for (const link of footerLinks) {
                if (!hrefs.includes(link)) {
                    problems.push(`${path}: footer has no link ${link}`);
                }
            }
            if ((await footer.getByTestId('cookie-settings').count()) === 0) {
                problems.push(`${path}: footer has no Cookie settings`);
            }
        }

        const links = await page
            .locator('a[href]')
            .evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
        for (const href of links) {
            const url = new URL(href);
            if (url.origin !== origin) {
                continue;
            }
            const next = url.pathname + url.search;
            if (!seen.has(next)) {
                queue.push(next);
            }
        }
    }

    return problems;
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

test('no broken internal links for guests, footer on every page', async ({
    page,
}) => {
    const problems = await crawl(page, requiredPages);
    expect(problems, problems.join('\n')).toEqual([]);
});

test('guests are sent to the login page from the shop and the game', async ({
    page,
}) => {
    for (const path of loginOnly) {
        await page.goto(path);
        await expect(page, path).toHaveURL(/\/login$/);
    }
});

test('guest home: no prices or catalog while the shop is hidden, no demo, no AI badges', async ({
    page,
}) => {
    await page.goto('/');
    await expect(page.getByTestId('hero')).toBeVisible();
    await expect(
        page.getByTestId('hero').getByRole('link', { name: 'Create account' }),
    ).toHaveAttribute('href', '/register');
    await expect(
        page.getByTestId('hero').getByRole('link', { name: 'Sign in' }),
    ).toHaveAttribute('href', '/login');
    await expect(page.locator('[data-test=game-canvas]')).toHaveCount(0);

    const main = page.locator('main');
    await expect(main).not.toContainText(/\bdemo\b/i);
    await expect(main).not.toContainText(
        /AI rival|real players|online|multiplayer game/i,
    );
    await expect(main).not.toContainText(/\bAI\b|computer-controlled/);
    // Epochstone board (task 14): ten cores hang from the surface, no podium; the list has all ten
    await expect(
        page.getByTestId('leaderboard').locator('.lb-cores > li'),
    ).toHaveCount(10);
    await expect(
        page.getByTestId('leaderboard').locator('tbody tr'),
    ).toHaveCount(10);
    if (!shopForGuests) {
        await expect(page.locator('#shop-items')).toHaveCount(0);
        await expect(page.locator('#prices')).toHaveCount(0);
        await expect(main).not.toContainText(/€|\bEUR\b/);
    }
});

test('guest game pages: one h1, a meta description, no prices', async ({
    page,
}) => {
    for (const path of worldPages) {
        await page.goto(path);
        await expect(page.locator('h1'), path).toHaveCount(1);
        const description = await page
            .locator('meta[name="description"]')
            .last()
            .getAttribute('content');
        expect(description?.length ?? 0, path).toBeGreaterThan(50);
        await expect(page.locator('main'), path).not.toContainText(
            /€|\bEUR\b|real players|\bonline\b/i,
        );
    }
});

test('header Game menu works with the keyboard and closes on Escape and outside click', async ({
    page,
}) => {
    await page.goto('/');
    const button = page.getByTestId('game-menu-button');
    const menu = page.getByTestId('game-menu');
    await expect(menu).toBeHidden();
    await expect(button).toHaveAttribute('aria-expanded', 'false');

    await button.focus();
    await page.keyboard.press('ArrowDown');
    await expect(menu).toBeVisible();
    await expect(button).toHaveAttribute('aria-expanded', 'true');
    await expect(menu.getByRole('link', { name: 'Play' })).toBeFocused();
    await page.keyboard.press('ArrowDown');
    await expect(menu.getByRole('link', { name: 'Lore' })).toBeFocused();
    await page.keyboard.press('Escape');
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();

    await button.click();
    await expect(menu).toBeVisible();
    await page.locator('main').click({ position: { x: 5, y: 300 } });
    await expect(menu).toBeHidden();

    await button.click();
    await menu.getByRole('link', { name: 'Seasons' }).click();
    await expect(page).toHaveURL(/\/seasons$/);
    await expect(menu).toBeHidden();
});

test('no broken internal links for a logged-in user', async ({ page }) => {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(reviewerEmail);
    await page.getByLabel('Password', { exact: true }).fill(reviewerPassword);
    await page.getByTestId('login-button').click();
    await expect(page).toHaveURL(/\/account$/);

    const problems = await crawl(page, [
        '/',
        '/shop',
        '/play',
        '/account',
        '/account/profile',
        '/account/password',
        '/account/payments',
        '/account/wallet',
        '/account/close',
        '/checkout?package=' + /'key'\s*=>\s*'([^']+)'/.exec(config)![1],
    ]);
    expect(problems, problems.join('\n')).toEqual([]);
});
