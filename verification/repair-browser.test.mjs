/* The soldering bench and the repair board on screen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { T0, benchRead, gate, mods, openMod, openPage, phaseOf, phases, toLesson } from './browser-kit.mjs';

const dead = mods.find(m => m.id === 'volta.repair.dead-board'), mine = mods.filter(m => m.id.startsWith('volta.repair.'));
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector('.lab'); };
const step = page => page.locator('#labStep').textContent(), say = page => page.locator('#labSay').textContent();
const press = async (page, does) => { for (const d of does.split(' ')) await page.click(`[data-act="${d}"]`); };
const dial = async (page, root, want) => { for (let i = 0; i < 12; i++) { if (await page.locator(`${root} .meter-box, ${root}.meter-box`).first().getAttribute('data-on') === want) return; await page.locator(`${root} [data-turn="1"]`).click(); } throw new Error(`the dial never reached ${want}`); };
const fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);

test('lab: solder a joint, spoil one, mend it and take the part out', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'solder-a-joint'); assert.ok(await fits(page));
  assert.equal(await page.locator('.lab-meter').isVisible(), false); assert.equal(await page.locator('#labSwitch').isVisible(), false);
  await press(page, 'feed'); assert.match(await say(page), /not hot enough/); await press(page, 'iron-both wait feed feed off wait wait wait wait'); assert.match(await step(page), /Step 2 of 4/);
  await press(page, 'iron-leg wait feed off wait wait wait wait'); assert.match(await step(page), /Step 3 of 4/); await press(page, 'iron-both wait feed off wait wait wait wait'); assert.match(await step(page), /Step 4 of 4/);
  await press(page, 'pull'); assert.match(await say(page), /tore it off/); assert.match(await step(page), /Step 4 of 4/, 'a torn pad does not count');
  await press(page, 'new iron-both wait feed feed off wait wait wait wait braid pull'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('lab: the soldering bench works from the keyboard, keeps focus and says what the joint looks like', async () => {
  const page = await openPage(); await openLab(page, 'solder-a-joint');
  for (const a of 'iron-both wait feed feed off wait wait wait wait'.split(' ')) { await page.locator(`[data-act="${a}"]`).focus(); await page.keyboard.press('Enter'); if (/feed/.test(a)) assert.equal(await page.evaluate(() => document.activeElement.dataset.act), a); }
  assert.match(await step(page), /Step 2 of 4/); assert.ok((await page.locator('.sj-words').textContent()).length > 10); assert.ok(await page.locator('.sj-svg').getAttribute('aria-label')); await done(page);
});
test('lab: find the crack, resolder it, then remove the bridge', async () => {
  const page = await openPage(); await openLab(page, 'crack-and-bridge'); const probes = async id => { for (const [t, s] of [['red', 'a'], ['black', 'b']]) { await page.click(`[data-tool=${t}]`); await page.locator(`[data-t="${id}.${s}"]`).click(); } };
  await page.click('#labSwitch'); await dial(page, '.lab-meter', 'cont'); let bad;
  for (const j of ['J1', 'J2', 'J3']) { await probes(j); if (!/BEEP/.test(await page.locator('.mm-digits').textContent())) bad = j; }
  assert.match(await step(page), /Step 2 of 5/); await page.click(`[data-o="${bad}"]`); await page.locator('.lab-more summary').first().click(); const fix = page.locator(`[data-swap=${bad}]`); assert.match(await fix.textContent(), /^Resolder/); await fix.click(); assert.match(await say(page), /heated again/);
  await page.click('#labClear'); await page.click('#labSwitch'); assert.match(await step(page), /Step 4 of 5/); await done(page);
});
test('repair gate: the board can be probed, the answers match it, and it passes', async () => {
  const page = await openPage({ state: phases({ [dead.id]: 'PHASE_2_GATE' }, T0) }), root = '#gateBench', read = benchRead(page); await openMod(page, dead.id); await page.waitForSelector(`${root} .mm`);
  assert.equal(await page.locator(`${root} [data-help]`).count(), 0, 'no pop-ups that explain how to measure'); await dial(page, root, 'dcv');
  const tp = async (r, k) => { for (const [c, n] of [['red', r], ['black', k]]) await page.locator(`${root} select`).nth(c === 'red' ? 0 : 1).selectOption(String(n)); };
  await page.click(`${root} [data-power="1"]`); await tp(4, 5); assert.match(await read(), /5\.9/); await tp(3, 4); assert.match(await read(), /0\.00/); await tp(8, 6); assert.match(await read(), /0\.6/);
  await gate(page, dead, true); assert.match(await page.locator('#sheetBody').textContent(), /You passed/); assert.equal(await phaseOf(page, dead.id), 'PHASE_3_SYNTHESIS'); await done(page);
});
test('every repair lesson, and no other, warns about mains and lithium, and fits a small phone', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.id.startsWith('volta.build.'))) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`)); const note = page.locator('#overlay .repair-danger'); assert.equal(await note.count(), mine.includes(m) ? 1 : 0, m.id);
    if (mine.includes(m)) assert.match(await note.textContent(), /plugs into the wall.*lithium/s); assert.ok(await fits(page), m.id); await page.keyboard.press('Escape');
  }
  await done(page);
});
