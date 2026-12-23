/* A revised lesson, seen by a learner on a phone: the notice, the routes to it, and the review the next day. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mods, HOUR, DAY, T0, openPage, saved, phaseOf, phases, answer, openStat } from './browser-kit.mjs';

const m = mods[0], sheet = page => page.locator('#overlay').textContent();
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
/** The learner opens VOLTA on the old release, then again on one where the first lesson has changed. */
async function update(state, version, invalidation_policy, width = 390) {
  const page = await openPage({ state, width }); assert.equal((await saved(page)).log.length, state.log?.length || 0);
  await page.route('**/e1-00-*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ...m, version, invalidation_policy }) }));
  await page.reload(); await page.waitForSelector('.trace li'); return page;
}
const fits = page => page.evaluate(() => { const o = document.querySelector('#overlay'); return o.scrollWidth <= o.clientWidth && document.documentElement.scrollWidth <= innerWidth; });
const line = page => page.locator(`.trace [data-status="${m.id}"]`).textContent();

for (const width of [300, 320, 360, 390]) test(`a mastered module that is revised: told at once, reviewed the next day, at ${width}px`, async () => {
  const page = await update(phases({ [m.id]: 'MASTERED' }), '1.1.0', 'REVIEW', width);
  assert.match(await line(page), /Next review in 1 day\. Lesson updated/); assert.ok(await fits(page));
  await openStat(page, m.id); assert.match(await page.locator('#updated').textContent(), /This lesson was updated.*Reread it/); assert.ok(await fits(page));
  await page.click('#reread'); assert.ok(await page.locator('.read p').count() >= 5); await page.click('#toStatus'); await page.click('#closeSheet');
  await page.clock.fastForward(DAY + HOUR); await page.click('[data-view=modules]'); await page.click('[data-view=home]');
  assert.match(await page.locator('.today').textContent(), /1 review ready/); await page.click('#todayGo');
  assert.equal(await page.locator('#updated').count(), 1, 'the way in from Home says so too'); await page.click('#stGo');
  const drill = m.drills.find(d => d.interval_tier === 'RECOGNITION'); assert.equal(await page.locator('.ask').textContent(), drill.prompt);
  await answer(page, drill, true); await page.click('#submit'); await page.waitForSelector('#reread'); await page.click('#closeSheet');
  assert.doesNotMatch(await line(page), /updated/); await openStat(page, m.id); assert.equal(await page.locator('#updated').count(), 0); await done(page);
});
test('a corrected answer: the module starts again, and says why', async () => {
  const page = await update(phases({ [m.id]: 'MASTERED', [mods[1].id]: 'PHASE_2_GATE' }), '2.0.0', 'INVALIDATE');
  assert.match(await line(page), /Ready to start\. Lesson updated/); assert.equal(await phaseOf(page, mods[1].id), 'PHASE_2_GATE', 'later modules keep their place');
  await page.click('[data-view=modules]'); await page.click(`[data-status="${m.id}"]`); assert.match(await page.locator('#updated').textContent(), /corrected.*starts again/); assert.ok(await fits(page));
  assert.equal(await phaseOf(page, m.id), 'LOCKED'); await page.click('#stGo'); assert.equal(await phaseOf(page, m.id), 'PHASE_0_PREQUESTION'); assert.equal(await page.locator('.choice').count(), 4); await done(page);
});
test('someone at the gate keeps their place and hears about it before the clock starts', async () => {
  const page = await update(phases({ [m.id]: 'PHASE_2_GATE' }), '1.1.0', 'REVIEW'); await page.click('#todayGo');
  assert.match(await sheet(page), /changed after you read it/); assert.deepEqual((await saved(page)).attempt, {}); await page.click('#stGo'); await page.waitForSelector('#submit'); await done(page);
});
test('a typo fix is silent', async () => {
  const st = phases({ [m.id]: 'MASTERED' }), page = await update(st, '1.0.1', 'PRESERVE');
  assert.doesNotMatch(await line(page), /updated/); assert.deepEqual((await saved(page)).cards, st.cards); assert.equal(await phaseOf(page, m.id), 'MASTERED'); await done(page);
});
