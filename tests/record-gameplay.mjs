// Records ~62 s of the real game in the Age of Steam for the home page block "60 seconds in the
// Age of Steam" (BRIEF 9a block 8). Signs in with the reviewer account from .env (the password
// is read here and never printed), lets the test bot take the account to age 10 at ×200 time
// (local only, the server ignores timescale elsewhere), then plays at normal speed: strikes,
// hires, Fault Lines and Heart Seam knots. Usage: node tests/record-gameplay.mjs <base-url> <out-dir>
import fs from 'node:fs';
import { chromium, selectors } from 'playwright';

selectors.setTestIdAttribute('data-test');

const [base, outDir, targetArg = '10'] = process.argv.slice(2);
const target = Number(targetArg);
const env = Object.fromEntries(
    fs.readFileSync('.env', 'utf8').split(/\r?\n/).filter((l) => /^[A-Z_]+=/.test(l))
        .map((l) => { const i = l.indexOf('='); return [l.slice(0, i), l.slice(i + 1).replace(/^"|"$/g, '')]; }),
);
const email = env.REVIEWER_EMAIL ?? /'reviewer'\s*=>\s*\[\s*'email'\s*=>\s*'([^']+)'/.exec(fs.readFileSync('site.config.php', 'utf8'))?.[1] ?? '';
const consent = { name: 'cookie_consent', value: encodeURIComponent(JSON.stringify({ necessary: true, preferences: false, analytics: false, v: 1, at: '' })), url: base };
const size = { width: 1280, height: 800 };
const browser = await chromium.launch();

const login = await browser.newContext({ viewport: size });
await login.addCookies([consent]);
const lp = await login.newPage();
await lp.goto(`${base}/login`);
await lp.getByLabel('Email address').fill(email);
await lp.getByLabel('Password', { exact: true }).fill(env.REVIEWER_PASSWORD ?? '');
await lp.getByTestId('login-button').click();
await lp.waitForURL((u) => !u.pathname.startsWith('/login'), { timeout: 15000 });

// Take the account to the target age with the test bot, unless it is already there.
await lp.goto(`${base}/play`);
await lp.waitForFunction(() => window.__epoch !== undefined, null, { timeout: 30000 });
let age = await lp.evaluate(() => window.__epoch.age());
console.log('age now', age);
if (age < target) {
    await lp.goto(`${base}/play?timescale=200&bot=1`);
    await lp.waitForFunction(() => window.__epoch !== undefined, null, { timeout: 30000 });
    await lp.waitForFunction((t) => window.__epoch.age() >= t, target, { timeout: 15 * 60_000, polling: 150 });
    await lp.waitForTimeout(2500);
    await lp.goto(`${base}/play`);
    await lp.waitForFunction(() => window.__epoch !== undefined, null, { timeout: 30000 });
    age = await lp.evaluate(() => window.__epoch.age());
    console.log('age after bot', age);
}
const state = await login.storageState();
await login.close();

const ctx = await browser.newContext({ viewport: size, storageState: state, recordVideo: { dir: outDir, size } });
await ctx.addCookies([consent]);
const page = await ctx.newPage();
const t0 = Date.now();
await page.goto(`${base}/play`);
await page.getByTestId('epoch-game').waitFor();
const offline = page.getByTestId('offline-close');
if (await offline.isVisible().catch(() => false)) {
    await offline.click();
}
const loadedMs = Date.now() - t0;
const stone = page.getByTestId('stone');
const box = await stone.boundingBox();
let n = 0;
while (Date.now() - t0 < loadedMs + 62000) {
    // strikes spread over the stone (Heart Seam knots and Fault Lines sit on it)
    await page.mouse.click(box.x + box.width * (0.3 + Math.random() * 0.4), box.y + box.height * (0.25 + Math.random() * 0.55));
    n++;
    if (n % 25 === 0) {
        for (let i = 4; i >= 0; i--) {
            const hire = page.getByTestId(`hire-${i}`);
            if (await hire.isEnabled().catch(() => false)) {
                await hire.click().catch(() => {});
                break;
            }
        }
    }
    if (n === 300) {
        await page.screenshot({ path: `${outDir}/poster.png` });
    }
    await page.waitForTimeout(110 + Math.random() * 60);
}
const video = page.video();
await ctx.close();
console.log(JSON.stringify({ video: await video.path(), trimStartMs: loadedMs, strikes: n, age }));
await browser.close();
