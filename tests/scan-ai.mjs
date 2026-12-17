// Looks for a visible "AI" word on the site pages (guest and signed in, the reviewer account
// from .env; the password is read here and never printed), including /play after a run starts.
// Usage: node tests/scan-ai.mjs [base-url]   (default BASE_URL, else http://<site folder>.test)
// Reviewer e-mail: REVIEWER_EMAIL (environment or .env), else reviewer.email in site.config.php.
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';

const base =
    process.argv[2] ??
    process.env.BASE_URL ??
    `http://${path.basename(process.cwd())}.test`;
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
const pages = ['', 'lore', 'seasons', 'missions', 'achievements', 'about', 'contact', 'shop', 'play'];
const browser = await chromium.launch();
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
const scan = async (label) => {
    for (const path of pages) {
        await page.goto(`${base}/${path}`, { waitUntil: 'networkidle' });
        const text = await page.evaluate(() => document.body.innerText);
        const hits = text.match(/.{0,30}\bAI\b.{0,30}/g) ?? [];
        console.log(`${label} /${path}: ${hits.length ? hits.join(' | ') : 'clean'}`);
    }
};
await scan('guest');
await page.goto(`${base}/login`);
await page.getByLabel('Email').fill(reviewerEmail);
await page.getByLabel('Password', { exact: true }).fill(env.REVIEWER_PASSWORD ?? '');
await page.getByRole('button', { name: /log in|sign in/i }).click();
await page.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });
await scan('signed in');
// a run on /play: the canvas name tags are drawn with fillText, so log what is drawn
await page.addInitScript(() => {
    window.__drawn = [];
    const orig = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...rest) {
        window.__drawn.push(String(text));
        return orig.call(this, text, ...rest);
    };
});
await page.goto(`${base}/play`, { waitUntil: 'networkidle' });
await page.locator('[aria-labelledby="cookie-title"]').evaluateAll((els) => els.forEach((e) => e.remove()));
await page.locator('[data-test="start-run"]').click();
await page.waitForTimeout(5000);
const drawn = await page.evaluate(() => [...new Set(window.__drawn)]);
const board = await page.locator('[data-test="run-board"]').innerText();
console.log('run board:', board.replace(/\s+/g, ' '));
console.log('canvas labels with AI:', drawn.filter((t) => /\bAI\b/.test(t)).length, 'of', drawn.length);
await browser.close();
