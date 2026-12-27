/* The switch between the 2023 and 2026 codes, and the view that shows only what changed, on screen. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, mods, mods2023, openMod, openPage, phaseOf, phases, saved, T0, toLesson } from './browser-kit.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.master.')), H = 'volta.master.house-load', done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const listed = page => page.locator('[data-read]').evaluateAll(b => b.map(x => x.dataset.read)), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), focused = page => page.evaluate(() => document.activeElement.dataset.edition || document.activeElement.id);
const read = async (page, id) => { await toLesson(page, page.locator(`[data-read="${id}"]`)); return page.locator('#sheetBody').textContent(); };

test('edition switch: three lessons change places, the wording follows, and it is remembered', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]'); const before = await listed(page); assert.equal(before.length, mods.length); assert.equal(await page.locator('[data-edition="2026"]').getAttribute('aria-pressed'), 'true');
  await page.click('[data-edition="2023"]'); assert.equal(await focused(page), '2023'); const after = await listed(page); assert.equal(after.length, before.length); assert.deepEqual(after.filter(id => !before.includes(id)), mods2023.map(m => m.id)); assert.deepEqual(before.filter(id => !after.includes(id)), mods2023.map(m => m.id.slice(0, -5))); assert.ok(await fits(page));
  await page.reload(); await page.waitForSelector('#editionCard'); assert.deepEqual(await listed(page), after, 'saved by the switch itself');
  assert.match(await read(page, 'volta.master.service'), /The main switch in the 2023 edition.*emergency disconnect/s); assert.match(await page.locator('#overlay .master-danger').textContent(), /2023 National Electrical Code/); assert.ok(await fits(page)); await page.keyboard.press('Escape');
  await page.reload(); await page.waitForSelector('#editionCard'); assert.deepEqual(await listed(page), after); await page.click('[data-view=home]'); assert.equal(await page.locator('.trace li').count(), mods.length);
  await page.evaluate(() => { location.hash = 'tracks'; }); await page.waitForSelector('#masterPath'); assert.match(await page.locator('#masterPath').textContent(), /35 lessons.*2023 National/s); await page.click('#masterPath [data-edition="2026"]'); assert.match(await page.locator('#masterPath').textContent(), /2026 National/); assert.equal(await focused(page), '2026'); assert.ok(await fits(page));
  await page.click('[data-view=modules]'); assert.deepEqual(await listed(page), before); assert.match(await read(page, 'volta.master.service'), /The main switch in the 2026 edition/); await done(page);
});
test('changes only: nothing else is listed, each change shows both rules, and the whole lesson is one press away', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]'); await page.check('#changesOnly'); assert.equal(await focused(page), 'changesOnly');
  assert.deepEqual((await listed(page)).map(x => x.slice(13)), ['code', 'branch-circuits', 'service', 'house-load', 'commercial-load', 'fault-current', 'cables', 'devices', 'appliances', 'lockout', 'motor-circuits', 'transfer', 'hazardous', 'special-buildings', 'pools', 'sites', 'emergency', 'signaling', 'solar', 'ev']); assert.equal(await page.locator('main .change').count(), 37); assert.match(await page.locator('#editionCard').textContent(), /37 changes/); assert.ok(await fits(page));
  assert.match(await page.locator('main .change', { hasText: 'Lighting and ordinary receptacles in a home' }).textContent(), /2023.*3 VA.*2026.*2 VA/s);
  const text = await read(page, H); assert.match(text, /first 8,000 VA\./); assert.equal(await page.locator('#overlay .read h3', { hasText: 'Worked example' }).count(), 0); assert.equal(await page.locator('#readDone').count(), 0, 'the changes alone are not the lesson'); assert.equal(await page.locator('#overlay .master-danger').count(), 1); assert.ok(await fits(page));
  await page.click('#whole'); assert.equal(await page.locator('#overlay .read h3', { hasText: 'Worked example' }).count(), 1); await page.click('#readDone'); assert.equal((await saved(page)).read[H], true);
  await page.click('[data-edition="2023"]'); assert.equal(await page.locator('main .change').count(), 37); assert.ok((await listed(page)).includes(`${H}-2023`)); await page.reload(); await page.waitForSelector('#editionCard'); assert.ok(await page.locator('#changesOnly').isChecked(), 'remembered'); await page.uncheck('#changesOnly'); assert.equal((await listed(page)).length, mods.length); await done(page);
});
test('a lesson taken for credit always shows whole, with its changes folded away', async () => {
  const page = await openPage({ state: { ...phases({ [H]: 'PHASE_1_CHUNK' }), changesOnly: true } }); await openMod(page, H); assert.equal(await page.locator('#overlay .read h3', { hasText: 'Worked example' }).count(), 1); assert.equal(await page.locator('#overlay details.changes').getAttribute('open'), null); await done(page);
});
test('the 2023 gates pass with 2023 answers, and leave the 2026 lesson where it was', async () => {
  for (const m of mods2023) {
    const twin = m.id.slice(0, -5), page = await openPage({ width: 320, state: { ...phases({ [m.id]: 'PHASE_2_GATE', [twin]: 'PHASE_2_GATE' }, T0 + 9e9), edition: '2023' } });
    await openMod(page, m.id); await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', m.id); assert.equal(await phaseOf(page, twin), 'PHASE_2_GATE'); await done(page);
  }
});
test('no switch where there is nothing to switch: other fields, and hidden lessons', async () => {
  const page = await openPage({ state: { changesOnly: true } }); await page.click('[data-view=modules]'); await page.click('[data-focus=automotive]'); assert.equal(await page.locator('#editionCard').count(), 0); assert.ok((await listed(page)).length > 5, 'the other lessons are not lost'); await page.click('[data-focus=all]');
  await page.click('#masterHide'); assert.equal(await page.locator('#editionCard').count(), 0); assert.equal((await listed(page)).length, mods.length - mine.length); await page.click('[data-edition]', { timeout: 300 }).then(() => assert.fail('no switch'), () => {}); await page.click('#masterHide'); assert.equal((await listed(page)).length, 20); await done(page);
});
