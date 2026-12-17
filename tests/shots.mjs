// Screenshots of a page at desktop 1920, wide 2560 and mobile 390 (tasks 11, 12).
// Usage: node tests/shots.mjs <url> <out-prefix> [desktop|wide|mobile]
import { chromium, devices } from 'playwright';
const [url, out, only] = process.argv.slice(2);
const browser = await chromium.launch();
for (const [name, ctxOpts] of [
    ['desktop', { viewport: { width: 1920, height: 1080 } }],
    ['wide', { viewport: { width: 2560, height: 1440 } }],
    ['mobile', { ...devices['iPhone 13'], viewport: { width: 390, height: 844 } }],
]) {
    if (only && only !== name) continue;
    const ctx = await browser.newContext(ctxOpts);
    const page = await ctx.newPage();
    await page.goto(url, { waitUntil: 'networkidle' });
    await page.waitForTimeout(3500);
    await page.screenshot({ path: `${out}-${name}-fold.png` });
    const h = await page.evaluate(() => document.documentElement.scrollHeight);
    for (let y = 0; y < h; y += 500) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(120); }
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600);
    // Full page with reduced motion: scroll reveals and the pinned scene show their final
    // state, which a full-page capture cannot scroll through.
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.reload({ waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    for (let y = 0; y < h * 1.5; y += 600) { await page.evaluate((y) => scrollTo(0, y), y); await page.waitForTimeout(80); }
    await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(600);
    await page.screenshot({ path: `${out}-${name}-full.png`, fullPage: true });
    console.log(name, 'height', h);
    await ctx.close();
}
await browser.close();
