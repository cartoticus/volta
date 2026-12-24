/* Shared by the browser suites: a server, a page with a movable clock, and hands that use the real controls. */
import { before, after } from 'node:test';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { readFileSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');

export const ROOT = new URL('..', import.meta.url).pathname;
const TYPE = { '.html': 'text/html', '.mjs': 'text/javascript', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const index = JSON.parse(readFileSync(join(ROOT, 'modules/index.json')));
const lessonsOf = list => list.map(e => JSON.parse(readFileSync(join(ROOT, 'modules', e.file))));
/** The lessons a new learner sees, by the 2026 code; and the three that are listed only for the 2023 code. */
export const mods = lessonsOf(index.modules.filter(e => !e.instead_of)), mods2023 = lessonsOf(index.modules.filter(e => e.instead_of));
export const HOUR = 36e5, DAY = 24 * HOUR, T0 = Date.parse('2027-01-04T15:00:00Z');
let server, browser, base;
before(async () => {
  server = createServer(async (q, r) => {                 // served under /volta/, as on GitHub Pages
    let p = new URL(q.url, 'http://x').pathname.replace(/^\/volta/, '');
    if (p.endsWith('/')) p += 'index.html';
    try { const b = await readFile(join(ROOT, normalize(p))); r.writeHead(200, { 'Content-Type': TYPE[extname(p)] || 'text/plain' }); r.end(b); }
    catch { r.writeHead(404); r.end(); }
  }).listen(0);
  base = `http://localhost:${server.address().port}/volta/`;
  browser = await chromium.launch();
});
after(async () => { await browser.close(); server.close(); });

export async function openPage({ width = 390, height = 844, sw = 'block', state, otherCache, now = T0, theory = true } = {}) {
  const ctx = await browser.newContext({ viewport: { width, height }, serviceWorkers: sw, hasTouch: width < 700 });
  await ctx.route(/fonts\.(googleapis|gstatic)/, r => r.abort());
  const page = await ctx.newPage(); page.setDefaultTimeout(5000);
  page.errors = []; page.on('pageerror', e => page.errors.push(e.stack));
  if (sw === 'block') await page.clock.install({ time: now });
  if (theory) state = { ...state, theory };      // every lesson on the path, unless a test says otherwise
  if (state) await page.addInitScript(s => { if (!localStorage.getItem('volta.state.v1')) localStorage.setItem('volta.state.v1', JSON.stringify(s)); }, state);
  if (otherCache) { await page.goto(base + 'README.md'); await page.evaluate(n => caches.open(n), otherCache); }   // another app got here first
  await page.goto(base); await page.waitForSelector('.today');
  return page;
}
export const saved = page => page.evaluate(() => JSON.parse(localStorage.getItem('volta.state.v1')));
export const phaseOf = async (page, id) => (await saved(page)).fsm[id]?.state || 'LOCKED';
export const phases = (over, dueAt = T0 + 400 * DAY) => ({
  fsm: Object.fromEntries(Object.entries(over).map(([id, state]) => [id, { state, gate_attempts: 0, cumulative_attempts: 0, consecutive_failures: 0, repetitions: 1, lapses: 0, has_lapsed: false, previously_mastered: false, consolidation_until: null, interval_days: 5 }])),
  cards: Object.fromEntries(Object.keys(over).filter(id => /PHASE_4|MASTERED/.test(over[id])).map(id => [id, { stability: 5, difficulty: 5, due: new Date(dueAt).toISOString(), state: 'review', reps: 1, lapses: 0, last_review: new Date(dueAt - 5 * DAY).toISOString() }])),
});

/** Puts parts and jumpers on the on-screen breadboard by tapping: parts {R1: ['b3', 'b7']}, one hole for each leg in order, and jumpers ['+1 a3']. */
export async function build(page, root, parts, jumpers = []) {
  const hole = h => page.locator(`${root} [data-h="${h}"]`).click();
  for (const [id, holes] of Object.entries(parts)) { await page.locator(`${root} .bb-tray .btn`, { hasText: new RegExp(`^${id}\\b`) }).click(); for (const h of holes) await hole(h); }
  for (const j of jumpers) { await page.locator(`${root} .bb-tray .btn`, { hasText: 'Jumper' }).click(); for (const h of j.split(' ')) await hole(h); }
}
/** Answers whatever question is on screen, through its real controls. */
export async function answer(page, spec, right) {
  const vp = spec.validation_payload, root = page.locator('#answer');
  if (spec.workspace === 'breadboard') {
    if (await page.locator('.bb-tray .btn').count() > 1) await build(page, '#gateBread', { R1: ['b1', 'b5'], R2: ['c1', 'c8'], D1: ['d8', 'd11'], Q1: ['a5', 'a11', 'a13'], S2: ['d5', 'd13'] }, right ? ['+1 a1', 'b13 -13'] : ['+1 a1']);
  } else if (vp.buckets) {
    const names = Object.keys(vp.buckets);
    for (const [b, items] of Object.entries(vp.buckets)) for (const it of items)
      await root.locator('label.item', { has: page.getByText(it, { exact: true }) }).locator('select').selectOption(right ? b : names.find(n => n !== b));
  } else if (vp.accept) {
    for (const [i, keys] of vp.accept.entries()) {
      const el = root.locator(`[data-i="${i}"]`), opts = vp.slot_options?.[i];
      if (opts) await el.selectOption(right ? keys[0] : opts.find(o => o !== keys[0]));
      else await el.fill(right ? keys[0] + (vp.slot_units?.[i] && vp.slot_units[i] !== '1' ? ' ' + vp.slot_units[i] : '') : '987654');
    }
  } else if (vp.correct_set) {
    for (const it of right ? vp.correct_set : vp.distractors) await root.locator('label.check', { has: page.getByText(it, { exact: true }) }).locator('input').check();
  } else if (vp.correct) {
    const want = right ? vp.correct : vp.correct.slice().reverse();
    for (let i = 0; i < want.length; i++) for (;;) {
      const now = await root.locator('.order li > span:first-child').allTextContents(), j = now.indexOf(want[i]);
      if (j <= i) break;
      await root.locator(`[data-m="${j},-1"]`).click();
    }
  } else await root.locator('textarea').fill(right ? vp.required_keywords.join(' and ') + ' all matter here' : 'I cannot remember any of this at all');
}
export const gate = async (page, m, right, conf = 4) => { await answer(page, m.gate, right); await page.click(`[data-c="${conf}"]`); await page.click('#submit'); await page.waitForSelector('#next'); };
export const openStat = async (page, id) => { await page.click('[data-view=home]'); await page.click(`.trace [data-status="${id}"]`); };
/** To the module's next step, through its status page. */
export const openMod = async (page, id) => { await openStat(page, id); if (await page.locator('#stGo').count()) await page.click('#stGo'); };
/** Presses a button that leads to a lesson, answers "Not sure" if asked, and lands on the lesson. */
export const toLesson = async (page, button) => { await button.click(); if (await page.locator('.choice').count()) { await page.locator('.choice').last().click(); await page.click('#toLesson'); } };
/** Reads a bench: the line under the circuit, after checking that the meter's display agrees with it. */
export const benchRead = (page, root = '#gateBench') => async () => {
  const line = await page.locator(`${root} .bench-read`).textContent(), digits = await page.locator(`${root} .mm-digits`).textContent();
  if (!/Place both|meter is off/.test(line) && !line.endsWith(`: ${digits}`)) throw new Error(`the meter shows "${digits}" but the line says "${line}"`);
  return line;
};
