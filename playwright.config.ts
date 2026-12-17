import { resolve } from 'node:path';
import { defineConfig, devices } from '@playwright/test';

/**
 * End-to-end tests against a real server with its own SQLite database (database/e2e.sqlite).
 * Run: npm run test:e2e  (builds the frontend first)
 */
// E2E_PORT: another site's e2e (night conveyor) may hold 8123 at the same time
const port = Number(process.env.E2E_PORT ?? 8123);
// Password of the seeded reviewer account in the e2e database (not the real one from .env).
process.env.REVIEWER_PASSWORD = 'E2e-Reviewer-Pass-1';
const database = resolve('database/e2e.sqlite');

export default defineConfig({
    testDir: './tests/e2e',
    timeout: 60_000,
    fullyParallel: false,
    workers: 1,
    reporter: [['list']],
    use: {
        baseURL: `http://127.0.0.1:${port}`,
        testIdAttribute: 'data-test',
        trace: 'retain-on-failure',
        screenshot: 'only-on-failure',
    },
    projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
    webServer: {
        command:
            `node -e "require('fs').writeFileSync('database/e2e.sqlite','')" && ` +
            `php artisan migrate:fresh --seed --force && ` +
            `cd public && php -S 127.0.0.1:${port} ../vendor/laravel/framework/src/Illuminate/Foundation/resources/server.php`,
        url: `http://127.0.0.1:${port}/up`,
        reuseExistingServer: false,
        timeout: 120_000,
        env: {
            APP_ENV: 'local',
            APP_URL: `http://127.0.0.1:${port}`,
            DB_CONNECTION: 'sqlite',
            DB_DATABASE: database,
            MAIL_MAILER: 'log',
            SESSION_DRIVER: 'file',
            CACHE_STORE: 'array',
            PAYMENT_DRIVER: 'demo',
            REVIEWER_PASSWORD: process.env.REVIEWER_PASSWORD,
            // the default from site.config.php, which the specs read; the shared login in .env stays out of e2e
            REVIEWER_EMAIL: 'reviewer@epochstone-game.com',
        },
    },
});
