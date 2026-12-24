/* The AC basics benches on screen: the oscilloscope, the household circuit and the power supply. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, mods, openMod, openPage, phaseOf, phases, T0, toLesson } from './browser-kit.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.ac.')), LABS = ['read-a-wave', 'three-wires', 'what-trips', 'inside-an-adapter'];
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector(`[data-lab-open="${id}"]`); };
const step = page => page.locator('#labStep').textContent(), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const type = async (page, v) => { await page.fill('#labStep input', String(v)); await page.click('#labStep form .btn'); };
const label = (page, sel) => page.locator(sel).getAttribute('aria-label');

test('scope lab: set the knobs, read the screen by its squares, and match the heat on DC', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'read-a-wave'); assert.ok(await fits(page)); assert.equal(await page.locator('.lab-meter').isVisible(), false);
  const knob = (k, by) => page.locator(`[data-knob=${k}][data-by="${by}"]`), shows = async k => parseFloat(await page.locator(`[data-shows=${k}]`).textContent());
  const seen = async () => { const [, up, wide] = (await label(page, '.sc-svg')).match(/rises (off the top|[\d.]+).*is ([\d.]+) squares/); return [Number(up), Number(wide)]; };
  for (let i = 0; i < 5 && (await seen())[1] < 3.9; i++) await knob('ms', -1).click();
  for (let i = 0; i < 5 && /Step 1 of/.test(await step(page)); i++) await knob('volts', -1).click();
  assert.match(await step(page), /Step 2 of 6/); const [up, wide] = await seen(), peak = up * await shows('volts'), period = wide * await shows('ms');
  await type(page, peak * 2); assert.match(await page.locator('#labOut').textContent(), /Not quite/); await type(page, `${peak} V`); await type(page, `${period} ms`); await type(page, 1000 / period); await type(page, peak * 0.707); assert.match(await step(page), /Step 6 of 6/);
  for (let i = 0; i < 40 && !/Lab complete/.test(await step(page)); i++) await knob('dc', 1).click();
  assert.match(await step(page), /Lab complete/); assert.match(await page.locator('[data-heat]').textContent(), /about equally hot/); assert.match(await page.locator('.lab').textContent(), /on the screen only/); await done(page);
});
test('three wires lab: from the buttons to the end, with the trip, the reset and the live case', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'three-wires'); assert.ok(await fits(page)); const flip = k => page.click(`[data-flip=${k}]`), words = () => page.locator('.hs-words').textContent();
  assert.equal(await page.locator('.lab .danger').count(), 1); assert.equal(await page.locator('.lab-real').count(), 0);
  await flip('on'); await page.click('[data-o="The same"]'); await flip('neutral'); assert.match(await words(), /end of the neutral wire is at 120 V/); assert.match(await step(page), /Step 4 of 7/);
  await flip('neutral'); await flip('touch'); assert.match(await words(), /breaker tripped at once/); assert.match(await step(page), /Step 5 of 7/);
  await page.click('[data-reset]'); assert.match(await page.locator('#labSay').textContent(), /tripped again/); await flip('ground'); await page.click('[data-reset]'); assert.match(await words(), /case is at 119 V/);
  await page.click('[data-o="Nothing at all"]'); await flip('person'); assert.match(await step(page), /Lab complete/); assert.match(await words(), /Through the person: 59 mA/); await done(page);
});
test('what trips lab: each step from the buttons, and it works from the keyboard', async () => {
  const page = await openPage(); await openLab(page, 'what-trips'); const press = async sel => { await page.locator(sel).focus(); await page.keyboard.press('Enter'); assert.ok(await page.evaluate(s => document.activeElement.matches(s), sel), `${sel} keeps the focus`); }, run = id => press(`[data-event=${id}]`), fit = k => press(`[data-fit=${k}]`);
  await run('overload'); await run('solid'); await run('earth'); assert.match(await step(page), /Step 4 of 7/); await fit('gfci'); await run('earth'); await run('arc'); await fit('afci'); await run('arc'); assert.match(await step(page), /Step 7 of 7/);
  await run('normal'); assert.match(await step(page), /Step 7 of 7/); await run('across'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('adapter lab: look, count, smooth the ripple, and find both failed parts from the trace alone', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'inside-an-adapter'); assert.ok(await fits(page)); const at = async p => { await page.click(`[data-point=${p}]`); return label(page, '.sc-svg'); };
  await at('B'); await at('C'); await at('D'); await type(page, 17); assert.match(await at('C'), /6 humps/); await type(page, 120); await page.click('[data-cap="2200"]'); assert.match(await step(page), /Step 4/); await page.click('[data-cap="4700"]'); assert.match(await step(page), /Step 5/);
  const find = async () => { const b = await at('B'), c = await at('C'), d = await at('D'); return /flat line, 0\.0/.test(b) ? 'Transformer: a winding is open' : /between 0\.0/.test(c) ? 'Capacitor: open' : /3 humps/.test(c) ? 'Bridge: one diode is open' : /flat line, 0\.0/.test(d) ? 'Regulator: no output' : '?'; };
  for (let i = 0; i < 2; i++) await page.click(`[data-o="${await find()}"]`);
  assert.match(await step(page), /Lab complete/); await done(page);
});
test('every AC lesson, and no other, says study only, and fits a small phone; so do the labs', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.id.startsWith('volta.build.') || x.dag_branch === 'ee.theory.ac')) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`)); const note = page.locator('#overlay .ac-danger'); assert.equal(await note.count(), mine.includes(m) ? 1 : 0, m.id);
    if (mine.includes(m)) assert.match(await note.textContent(), /Study only.*licensed electricians/s); assert.ok(await fits(page), m.id); await page.keyboard.press('Escape');
  }
  for (const id of LABS) { await openLab(page, id); assert.ok(await fits(page), id); }
  await done(page);
});
test('both picture gates show their picture and pass with units typed in', async () => {
  for (const m of [mine[0], mine[3]]) { const page = await openPage({ state: phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' }, T0 + 9e9) }); await openMod(page, m.id); assert.equal(await page.locator('#sheetBody .fig svg').count(), 1); await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS'); await done(page); }
});
