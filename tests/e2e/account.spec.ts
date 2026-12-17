import { expect, test } from '@playwright/test';
import type { Page } from '@playwright/test';

/**
 * Account lifecycle for task 04: register, change password, log in again, close the account.
 */
async function register(page: Page, email: string, password: string) {
    await page.goto('/register');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByLabel('Repeat password').fill(password);
    await page.getByTestId('register-next').click();
    await page.getByLabel('First name').fill('Lena');
    await page.getByLabel('Last name').fill('Vogt');
    await page.getByLabel('Phone').fill('+43 660 1234567');
    await page.getByLabel('Date of birth').fill('1990-03-04');
    await page.getByTestId('register-next').click();
    await page.getByLabel('Street, house, apartment').fill('Ringstrasse 1');
    await page.getByLabel('City').fill('Vienna');
    await page.getByLabel('Postal code').fill('1010');
    await page.locator('#country').selectOption('AT');
    await page.locator('#terms').click();
    await page.getByTestId('register-next').click();
    await expect(page).toHaveURL(/\/account$/);
}

async function login(page: Page, email: string, password: string) {
    await page.goto('/login');
    await page.getByLabel('Email address').fill(email);
    await page.getByLabel('Password', { exact: true }).fill(password);
    await page.getByTestId('login-button').click();
}

test.beforeEach(async ({ context, baseURL }) => {
    await context.addCookies([
        { name: 'cookie_consent', value: '%7B%7D', url: baseURL! },
    ]);
});

test('17-year-olds are refused at registration', async ({ page }) => {
    await page.goto('/register');
    await page
        .getByLabel('Email address')
        .fill(`young${Date.now()}@example.com`);
    await page.getByLabel('Password', { exact: true }).fill('Secret-Pass-123');
    await page.getByLabel('Repeat password').fill('Secret-Pass-123');
    await page.getByTestId('register-next').click();

    const seventeen = new Date();
    seventeen.setFullYear(seventeen.getFullYear() - 17);
    await page.getByLabel('First name').fill('Tom');
    await page.getByLabel('Last name').fill('Young');
    await page.getByLabel('Phone').fill('+4915123456789');
    await page
        .getByLabel('Date of birth')
        .fill(seventeen.toISOString().slice(0, 10));
    await page.getByTestId('register-next').click();
    await expect(page.getByText(/at least 18 years old/)).toBeVisible();
    await expect(page.getByLabel('Street, house, apartment')).toHaveCount(0);
});

test('password change, new login and account closure', async ({ page }) => {
    const email = `lena${Date.now()}@example.com`;
    await register(page, email, 'First-Pass-123');

    await page.goto('/account/password');
    await page.getByLabel('Current password').fill('First-Pass-123');
    await page
        .getByLabel('New password', { exact: true })
        .fill('Second-Pass-456');
    await page.getByLabel('Repeat new password').fill('Second-Pass-456');
    await page.getByRole('button', { name: 'Change password' }).click();
    await expect(page.getByText('Password changed.')).toBeVisible();

    await page.getByRole('button', { name: 'Log out' }).first().click();
    await login(page, email, 'First-Pass-123');
    await expect(
        page.getByText('These credentials do not match our records.'),
    ).toBeVisible();
    await login(page, email, 'Second-Pass-456');
    await expect(page).toHaveURL(/\/account$/);

    await page.goto('/account/close');
    await page.getByLabel('Your password').fill('Second-Pass-456');
    await page.locator('#confirm').click();
    await page.getByRole('button', { name: 'Close my account' }).click();
    await expect(page.getByText('Your account has been closed.')).toBeVisible();

    await login(page, email, 'Second-Pass-456');
    await expect(
        page.getByText('These credentials do not match our records.'),
    ).toBeVisible();
});
