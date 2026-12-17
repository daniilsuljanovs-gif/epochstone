// Screenshots of home page sections at one viewport (layout checks during work).
// usage: node tests/probe.mjs <width> <height> <outdir> <selector|y:pixels>[@offset] ...
// Site address: BASE_URL, else http://<site folder>.test (Herd).
import path from 'node:path';
import { chromium } from 'playwright';

const base =
    process.env.BASE_URL ?? `http://${path.basename(process.cwd())}.test`;

const [w, h, out, ...targets] = process.argv.slice(2);
const b = await chromium.launch();
const p = await (
    await b.newContext({ viewport: { width: +w, height: +h } })
).newPage();
await p.goto(`${base}/`, { waitUntil: 'networkidle' });
await p.waitForTimeout(2500);
await p.evaluate(() =>
    document.querySelector('[aria-labelledby="cookie-title"]')?.remove(),
);
for (const target of targets) {
    const [sel, off = '0'] = target.split('@');
    const y = sel.startsWith('y:')
        ? +sel.slice(2)
        : await p.evaluate(
              (s) =>
                  document.querySelector(s).getBoundingClientRect().top +
                  scrollY,
              sel,
          );
    await p.evaluate((y) => scrollTo(0, y), y + +off);
    await p.waitForTimeout(1800);
    const name = target.replace(/[^a-z0-9]+/gi, '_');
    await p.screenshot({ path: `${out}/${w}-${name}.png` });
}
await b.close();
