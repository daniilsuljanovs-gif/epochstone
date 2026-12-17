// Signed-in screenshots of inner pages (the reviewer account from .env; the password is read
// here and never printed). Images are scrolled through first so lazy pictures load.
// Usage: node tests/inner-shots.mjs <base-url> <out-dir> <width> <path> [path...]
// Reviewer e-mail: REVIEWER_EMAIL (environment or .env), else reviewer.email in site.config.php.
import fs from 'node:fs';
import { chromium } from 'playwright';

const [base, outDir, width, ...paths] = process.argv.slice(2);
const env = Object.fromEntries(
    fs
        .readFileSync('.env', 'utf8')
        .split(/\r?\n/)
        .filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => {
            const i = l.indexOf('=');
            return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')];
        }),
);
const reviewerEmail =
    process.env.REVIEWER_EMAIL ??
    env.REVIEWER_EMAIL ??
    /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*'([^']+)'/.exec(
        fs.readFileSync('site.config.php', 'utf8'),
    )?.[1] ??
    '';
const browser = await chromium.launch();
const ctx = await browser.newContext({
    viewport: { width: +width, height: 1000 },
    reducedMotion: 'reduce',
});
const page = await ctx.newPage();
await page.goto(`${base}/login`);
await page.getByLabel('Email').fill(reviewerEmail);
await page
    .getByLabel('Password', { exact: true })
    .fill(env.REVIEWER_PASSWORD ?? '');
await page.getByRole('button', { name: /log in|sign in/i }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'), {
    timeout: 15000,
});
for (const path of paths) {
    // paths without the leading slash (Git Bash rewrites "/shop" into a Windows path)
    await page.goto(`${base}/${path.replace(/^\//, '')}`, {
        waitUntil: 'networkidle',
    });
    await page.evaluate(() =>
        document.querySelector('[aria-labelledby="cookie-title"]')?.remove(),
    );
    const height = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < height; y += 700) {
        await page.evaluate((y) => scrollTo(0, y), y);
        await page.waitForTimeout(120);
    }
    await page.evaluate(() => scrollTo(0, 0));
    await page.waitForTimeout(600);
    const name = path.replace(/[^a-z0-9]+/gi, '_') || 'home';
    await page.screenshot({
        path: `${outDir}/inner-${width}-${name}.png`,
        fullPage: true,
    });
}
await browser.close();
