/* The second set of master electrician theory labs on screen: each one from start to finish through its own buttons,
   with the voltage in view all the way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { openPage } from './browser-kit.mjs';

const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async id => { const page = await openPage({ width: 320 }); await page.evaluate(x => { location.hash = `labs/${x}`; }, id); await page.waitForSelector(`[data-lab-open="${id}"]`); return page; };
const step = page => page.locator('#labStep').textContent(), words = page => page.locator('.hs-words').textContent(), said = page => page.locator('#labSay').textContent();
const act = async (page, ...keys) => { for (const k of keys) await page.click(k.startsWith('test:') ? `[data-test=${k.slice(5)}]` : `[data-do="${k}"]`); };
const PROVE = ['proof', 'motor', 'drive', 'control', 'proof'].map(p => `test:${p}`);

test('lockout lab: a wrong order is refused with its reason, the charge is found, and the second worker\'s mistake is put right', async () => {
  const page = await openLab('lockout-sequence'); await act(page, 'switch:main'); assert.match(await said(page), /Trace the sources first/); assert.match(await words(page), /switch is closed/); await act(page, 'trace', 'switch:main'); assert.match(await said(page), /running/);
  await act(page, 'stop'); assert.match(await step(page), /Step 2 of 7/); await act(page, 'lock'); assert.match(await said(page), /still closed/); await act(page, 'switch:main', 'switch:control', 'lock'); assert.match(await step(page), /Step 3 of 7/); await act(page, 'switch:main'); assert.match(await said(page), /locked open/);
  await act(page, 'test:drive'); assert.match(await said(page), /680 V DC/); await page.fill('#labStep input', '680'); await page.click('#labStep form .btn'); await act(page, 'try'); assert.match(await said(page), /energy stored/); await act(page, 'wait', 'try'); assert.match(await step(page), /Step 5 of 7/);
  await act(page, ...PROVE); assert.match(await step(page), /Step 6 of 7/); await act(page, 'test:control'); assert.match(await words(page), /120 V at the control terminals/); await page.click('[data-o="The control terminals"]'); await act(page, 'trace', 'switch:control', 'lock', ...PROVE); assert.match(await step(page), /Lab complete/); assert.match(await page.locator('.lab').textContent(), /no real-parts version/); await done(page);
});
test('starter lab: the readings and the motor name each fault, and the page does not', async () => {
  const page = await openLab('starter-fault'), read = async n => { await page.click(`[data-point="${n}"]`); return Number((await words(page)).match(/is at (\d+) V/)[1]); }, choose = t => page.click(`[data-o="${t}"]`);
  await act(page, 'start', 'start'); assert.match(await words(page), /motor is running/); await act(page, 'stop', 'stop'); assert.match(await step(page), /Step 3 of 6/);
  await act(page, 'start'); const first = [await read(1), await read(2), await read(3)].indexOf(0); await choose(['The control fuse has blown', 'The Stop button does not conduct', 'The Start button does not conduct'][first]); assert.match(await step(page), /Step 4 of 6/);
  await act(page, 'start'); await choose((await read(4)) ? 'The overload relay has tripped' : 'The coil is broken'); assert.match(await step(page), /Step 5 of 6/);
  await act(page, 'start', 'start'); const kept = /motor is running/.test(await words(page)); await act(page, 'stop'); const still = /motor is running/.test(await words(page)); await act(page, 'stop'); await choose(!kept ? 'The seal-in contact does not conduct' : still ? 'The main contacts have welded' : 'The Start button is stuck in');
  assert.match(await step(page), /Step 6 of 6/); await choose('Find out why the motor worked too hard'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('generator lab: the street goes live, two sources clash, and neither the switch nor the slide lets it happen', async () => {
  const page = await openLab('transfer-backfeed'); await act(page, 'gen'); assert.match(await words(page), /out to the street.*7,200 V/); assert.match(await page.locator('.hs-svg').textContent(), /LIVE AT 7,200 V/); await act(page, 'main'); assert.match(await words(page), /street is dead/);
  await act(page, 'utility', 'main'); assert.match(await step(page), /Step 4 of 7/); assert.equal(await page.locator('[data-do=main]').isVisible(), false); await act(page, 'gen', 'pos:generator', 'utility', 'pos:utility', 'gen'); assert.match(await step(page), /Step 6 of 7/);
  await act(page, 'inlet'); assert.match(await said(page), /slide blocks it/); await act(page, 'main', 'inlet', 'gen'); await page.click('[data-o="At the service only"]'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('the highest voltage stays in view while the learner scrolls and works', async () => {
  for (const [id, volts] of [['lockout-sequence', '480 V AC and 680 V DC'], ['starter-fault', '480 V'], ['transfer-backfeed', '7,200 V'], ['open-neutral', '240 V']]) {
    const page = await openLab(id), at = () => page.evaluate(() => { const b = document.querySelector('.lab-danger').getBoundingClientRect(), h = document.querySelector('header.top').getBoundingClientRect(); return b.top >= h.bottom - 1 && b.bottom < innerHeight / 3; });
    assert.ok((await page.locator('.lab-danger').textContent()).includes(`DANGER: ${volts}.`)); await page.evaluate(() => document.querySelector('.lab .hs-tools').scrollIntoView({ block: 'start', behavior: 'instant' })); assert.ok(await at(), id); await done(page);
  }
});
