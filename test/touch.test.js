// Browser regression tests for touch input: each finger parts the grass on its own,
// and a touch that has ended leaves nothing behind for the next one.
// Needs Playwright with Chromium (`npm i -g playwright && npx playwright install chromium`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { /* reported as a skip below */ }
const skip = !chromium && 'playwright not installed';

let server, browser, base;
before(async () => {
  if (!chromium) return;
  server = await createServer({ root: new URL('..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } });
  await server.listen();
  base = server.resolvedUrls.local[0];
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

// At this height the two sides are more than two brush radii apart on the ground, so a stamp on
// either side cannot reach the middle by itself.
const W = 1000, H = 700, Y = 380, LEFT = 60, RIGHT = 940, MIDDLE = 500;

/** A page with a touchscreen, driven with real touch and mouse input. */
async function open() {
  const context = await browser.newContext({ viewport: { width: W, height: H }, hasTouch: true });
  const page = await context.newPage();
  await page.goto(base + '?capture=1&q=low&blades=500');
  await page.waitForFunction(() => window.__grass);
  await page.evaluate(() => window.__grass.advance(0.016)); // points the camera at the meadow
  const cdp = await context.newCDPSession(page);
  const send = (type, points) => cdp.send('Input.dispatchTouchEvent', {
    type, touchPoints: points.map(([id, x]) => ({ id, x, y: Y })),
  });
  /** How far the grass is flattened where a screen point meets the ground, 0 to 1. */
  const flat = (x) => page.evaluate(([px, py]) => {
    const { trail, TRAIL, groundPoint } = window.__grass;
    const g = groundPoint(px, py);
    const i = Math.floor((g.x - TRAIL.x0) * trail.n / TRAIL.w), j = Math.floor((g.z - TRAIL.z0) * trail.n / TRAIL.h);
    return trail.flat[j * trail.n + i];
  }, [x, Y]);
  const isDown = () => page.evaluate(() => document.getElementById('hand').classList.contains('down'));
  return { page, send, flat, isDown, close: () => context.close() };
}

test('two separate taps do not flatten the grass between them', { skip }, async () => {
  const p = await open();
  for (const x of [LEFT, RIGHT]) {
    await p.send('touchStart', [[1, x]]);
    await p.send('touchEnd', []);
  }
  assert.ok(await p.flat(LEFT) > 0.5);
  assert.ok(await p.flat(RIGHT) > 0.5);
  assert.equal(await p.flat(MIDDLE), 0);
  await p.close();
});

test('two fingers held apart do not flatten the grass between them', { skip }, async () => {
  const p = await open();
  await p.send('touchStart', [[1, LEFT], [2, RIGHT]]);
  for (const d of [10, 20, 30]) await p.send('touchMove', [[1, LEFT - d], [2, RIGHT + d]]);
  assert.ok(await p.flat(LEFT) > 0.5);
  assert.ok(await p.flat(RIGHT) > 0.5);
  assert.equal(await p.flat(MIDDLE), 0);
  await p.send('touchEnd', []);
  await p.close();
});

test('a touch the system cancels does not stay pressed', { skip }, async () => {
  const p = await open();
  await p.send('touchStart', [[1, LEFT]]);
  assert.equal(await p.isDown(), true);
  await p.send('touchCancel', []);
  assert.equal(await p.isDown(), false);
  await p.send('touchStart', [[2, RIGHT]]);
  await p.send('touchEnd', []);
  assert.equal(await p.flat(MIDDLE), 0);
  await p.close();
});

test('one finger dragged across still leaves a continuous path', { skip }, async () => {
  const p = await open();
  await p.send('touchStart', [[1, LEFT]]);
  await p.send('touchMove', [[1, RIGHT]]);
  await p.send('touchEnd', []);
  assert.ok(await p.flat(MIDDLE) > 0.5);
  await p.close();
});

test('lifting one of two fingers keeps the other one pressed', { skip }, async () => {
  const p = await open();
  await p.send('touchStart', [[1, LEFT], [2, RIGHT]]);
  await p.send('touchEnd', [[2, RIGHT]]);
  assert.equal(await p.isDown(), true);
  await p.send('touchEnd', []);
  assert.equal(await p.isDown(), false);
  await p.close();
});

test('the mouse still leaves a continuous path across a click', { skip }, async () => {
  const p = await open();
  await p.page.mouse.move(LEFT, Y);
  await p.page.mouse.down();
  await p.page.mouse.up();
  await p.page.mouse.move(RIGHT, Y);
  assert.ok(await p.flat(MIDDLE) > 0.5);
  await p.close();
});
