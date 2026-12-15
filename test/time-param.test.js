// Browser regression test for the ?time= URL option and the time-of-day tabs.
// Needs Playwright with Chromium (`npm i -g playwright && npx playwright install chromium`).
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { createServer } from 'vite';

const require = createRequire(import.meta.url);
let chromium;
try { ({ chromium } = require('playwright')); } catch { /* reported as a skip below */ }

let server, browser, base;
before(async () => {
  if (!chromium) return;
  server = await createServer({ root: new URL('..', import.meta.url).pathname, logLevel: 'error', server: { port: 0 } });
  await server.listen();
  base = server.resolvedUrls.local[0];
  browser = await chromium.launch();
});
after(async () => { await browser?.close(); await server?.close(); });

async function tabState(query) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + query);
  await page.waitForFunction(() => window.__grass);
  const state = await page.evaluate(() => ({
    time: document.body.dataset.time,
    selected: [...document.querySelectorAll('.pill button[aria-selected="true"]')].map((b) => b.dataset.time),
    tabStops: [...document.querySelectorAll('.pill button')].filter((b) => b.tabIndex >= 0).map((b) => b.dataset.time),
  }));
  await page.close();
  return { ...state, errors };
}

for (const [query, want] of [
  ['', 'golden'],
  ['?time=night', 'night'],
  ['?time=morning', 'morning'],
  ['?time=bogus', 'golden'],
  ['?time=toString', 'golden'],
  ['?time=__proto__', 'golden'],
]) {
  test(`${query || 'no ?time'} starts on ${want} with one Tab stop`, { skip: !chromium && 'playwright not installed' }, async () => {
    const s = await tabState(query);
    assert.deepEqual(s.errors, []);
    assert.equal(s.time, want);
    assert.deepEqual(s.selected, [want]);
    assert.deepEqual(s.tabStops, [want]);
  });
}
