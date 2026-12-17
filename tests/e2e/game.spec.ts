import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

/**
 * /play for guests. The game itself is covered by epochstone.spec.ts.
 */
const config = readFileSync('site.config.php', 'utf8');
const reviewerEmail =
    /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*(?:env\('REVIEWER_EMAIL',\s*)?'([^']+)'/.exec(
        config,
    )![1];
const reviewerPassword = process.env.REVIEWER_PASSWORD!;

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

test('guest is sent to login from the game and comes back after login', async ({
    page,
}) => {
    await page.goto('/play');
    await expect(page).toHaveURL(/\/login$/);

    await page.getByLabel('Email address').fill(reviewerEmail);
    await page.getByLabel('Password', { exact: true }).fill(reviewerPassword);
    await page.getByTestId('login-button').click();
    await expect(page).toHaveURL(/\/play$/);
    await expect(page.getByTestId('epoch-game')).toBeVisible();
    await expect(page.locator('body')).not.toContainText(/demo/i);
});
