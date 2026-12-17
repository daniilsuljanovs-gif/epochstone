import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';

// Reviewer credentials come from site.config.php, like the seeder uses them.
const config = readFileSync('site.config.php', 'utf8');
const reviewerEmail =
    /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*(?:env\('REVIEWER_EMAIL',\s*)?'([^']+)'/.exec(
        config,
    )![1];
const reviewerPassword = process.env.REVIEWER_PASSWORD!;

/**
 * The reviewer's path: registration (3 steps) -> checkout -> demo payment -> invoice in the account.
 */
test('registration, demo payment and invoice in the account', async ({
    page,
}) => {
    const email = `player${Date.now()}@example.com`;

    await page.goto('/');

    // Cookie banner with three choices
    const banner = page.getByTestId('cookie-banner');
    await expect(banner).toBeVisible();
    await expect(
        banner.getByRole('button', { name: 'Accept all' }),
    ).toBeVisible();
    await expect(
        banner.getByRole('button', { name: 'Customise' }),
    ).toBeVisible();
    await banner.getByRole('button', { name: 'Necessary only' }).click();
    await expect(banner).toBeHidden();

    // Footer: legal links, card logos, cookie settings
    const footer = page.getByTestId('site-footer');
    for (const name of [
        'Terms & Conditions',
        'Privacy Policy',
        'Cookie Policy',
        'Refund & Cancellation Policy',
        'Payment & Delivery Policy',
        'About Us',
        'Contact Us',
    ]) {
        await expect(footer.getByRole('link', { name })).toBeVisible();
    }
    await expect(footer.getByRole('img', { name: 'Visa' })).toBeVisible();
    await expect(footer.getByRole('img', { name: 'Mastercard' })).toBeVisible();
    await footer.getByTestId('cookie-settings').click();
    await expect(banner).toBeVisible();
    await banner.getByRole('button', { name: 'Save choice' }).click();

    // Registration, step 1
    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill('Secret-Pass-123');
    await page.getByLabel('Repeat password').fill('Secret-Pass-123');
    await page.getByTestId('register-next').click();

    // Step 2: under-18 is refused by the server
    await page.getByLabel('First name').fill('Anna');
    await page.getByLabel('Last name').fill('Berg');
    await page.getByLabel('Phone').fill('+49 151 23456789');
    await page.getByLabel('Date of birth').fill('2015-01-01');
    await page.getByTestId('register-next').click();
    await expect(page.getByText(/at least 18 years old/)).toBeVisible();
    await page.getByLabel('Date of birth').fill('1995-05-20');
    await page.getByTestId('register-next').click();

    // Step 3: forbidden countries are not offered
    await expect(page.locator('#country option[value="RU"]')).toHaveCount(0);
    await expect(page.locator('#country option[value="IR"]')).toHaveCount(0);
    await page
        .getByLabel('Street, house, apartment')
        .fill('Hauptstrasse 5, Apt 3');
    await page.getByLabel('City').fill('Berlin');
    await page.getByLabel('Postal code').fill('10115');
    await page.locator('#country').selectOption('DE');
    await page.locator('#terms').click();
    await page.getByTestId('register-next').click();

    await expect(page).toHaveURL(/\/account$/);
    await expect(page.getByTestId('account-balance')).toContainText('0');

    // Signed in: the home page shows the item catalog and the prices again
    await page.goto('/');
    await expect(page.locator('#shop-items')).toBeVisible();
    await expect(page.locator('#prices')).toBeVisible();
    await expect(
        page
            .getByTestId('hero')
            .getByRole('link', { name: 'Back to the stone' }),
    ).toHaveAttribute('href', '/play');

    // Checkout
    await page.goto('/shop');
    await page.getByTestId('package-pebble').getByRole('link').click();
    await expect(page).toHaveURL(/\/checkout\?package=pebble/);
    await expect(page.getByTestId('order-total')).toContainText('4.99');
    await expect(page.getByTestId('billing')).toContainText('Anna Berg');
    await expect(page.getByTestId('descriptor')).toBeVisible();
    await expect(page.getByRole('img', { name: 'Visa' }).first()).toBeVisible();

    const pay = page.getByTestId('pay-button');
    await expect(pay).toBeDisabled();
    await page.locator('#accept_terms').click();
    await expect(pay).toBeDisabled();
    await page.locator('#accept_delivery').click();
    await expect(pay).toBeEnabled();
    await pay.click();

    // Demo provider page
    await expect(page).toHaveURL(/\/payment\/demo\//);
    await page.getByTestId('demo-pay').click();

    await expect(page.getByTestId('payment-status')).toHaveText(
        'Payment successful',
    );
    await expect(page.getByTestId('header-balance')).toContainText('500');

    // Invoice in the account
    await page.goto('/account/payments');
    const invoice = page.getByTestId('invoice-download').first();
    await expect(invoice).toContainText('INV-');
    const response = await page.request.get(
        (await invoice.getAttribute('href'))!,
    );
    expect(response.status()).toBe(200);
    expect(response.headers()['content-type']).toContain('application/pdf');
    expect((await response.body()).subarray(0, 4).toString()).toBe('%PDF');

    await page.goto('/account/wallet');
    await expect(page.getByText('+500')).toBeVisible();
});

test('reviewer test account reaches checkout with a custom amount', async ({
    page,
}) => {
    await page.context().addCookies([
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
            url: 'http://127.0.0.1:8123',
        },
    ]);

    await page.goto('/login');
    await page.getByLabel('Email address').fill(reviewerEmail);
    await page.getByLabel('Password', { exact: true }).fill(reviewerPassword);
    await page.getByTestId('login-button').click();
    await expect(page).toHaveURL(/\/account$/);

    await page.goto('/checkout?amount=25');
    await expect(page.getByTestId('order-total')).toContainText('25.00');
    await expect(page.getByTestId('profile-incomplete')).toHaveCount(0);
});

test('legal pages, about and contact open without placeholders like lorem ipsum', async ({
    page,
}) => {
    for (const url of [
        '/legal/terms',
        '/legal/privacy',
        '/legal/cookies',
        '/legal/refund',
        '/legal/delivery',
        '/about',
        '/contact',
    ]) {
        const res = await page.goto(url);
        expect(res?.status(), url).toBe(200);
        await expect(page.locator('main')).not.toContainText(/lorem ipsum/i);
        await expect(page.getByTestId('site-footer')).toBeVisible();
    }
});
