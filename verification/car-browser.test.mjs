/* The car bench and car lessons, through their real controls. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { mods, openPage, phases, openMod, toLesson, benchRead } from './browser-kit.mjs';

const cars = mods.filter(m => m.id.startsWith('volta.auto.'));
const lcd = page => benchRead(page, '#gateBench')();
const probe = async (page, red, black) => { await page.selectOption('#cBench [data-probe=red]', String(red)); await page.selectOption('#cBench [data-probe=black]', String(black)); };

test('the car warning is on every car lesson and the car bench, and on no basics lesson', async () => {
  const page = await openPage(); await page.click('[data-view=modules]');
  for (const m of mods) { await toLesson(page, page.locator(`[data-read="${m.id}"]`)); assert.equal(await page.locator('#overlay .car-danger').count(), cars.includes(m) ? 1 : 0, m.id); await page.keyboard.press('Escape'); }
  await page.click('[data-view=bench]'); assert.equal(await page.locator('#tCar .car-danger').count(), 1); assert.deepEqual(page.errors, []); await page.context().close();
});
test('car bench: a fault can be found and named, a wrong call is not told the answer, and other circuits load', async () => {
  const page = await openPage(); await page.evaluate(() => { Math.random = () => 0; }); await page.click('[data-view=bench]');   // the first fault: F1 open
  await page.click('#cBench [data-power="1"]'); await page.click('#cBench [data-tp="1"] .hit'); await page.click('#cBench [data-tp="2"] .hit');
  assert.match(await benchRead(page, '#cBench')(), /12\.60 V/);
  await page.selectOption('#cPart', 'G1'); await page.selectOption('#cHow', 'open'); await page.click('#cCheck');
  assert.doesNotMatch(await page.locator('#cOut').textContent(), /F1|fuse/i);
  await page.selectOption('#cPart', 'F1'); await page.click('#cCheck'); assert.match(await page.locator('#cOut').textContent(), /Found it.*F1.*open/s);
  await page.selectOption('#cPick', 'fan'); assert.equal(await page.locator('#cBench details li').count(), 11, 'the drawing is also given in words'); assert.equal(await page.locator('#cBench .tp').count(), 10);
  await page.selectOption('#cPick', 'sensor'); assert.equal(await page.locator('#cBench .tp').count(), 4);
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('car bench: unplugging the sensor clears its short, by keyboard too', async () => {
  const page = await openPage(); await page.evaluate(() => { Math.random = () => 0.7; }); await page.click('[data-view=bench]'); await page.selectOption('#cPick', 'sensor');   // RT1 shorted
  await page.click('#cBench [data-power="1"]'); await probe(page, 1, 4); assert.match(await benchRead(page, '#cBench')(), /0\.00 V/);
  await page.locator('#cBench [data-plug="0"]').focus(); await page.keyboard.press('Enter'); assert.match(await benchRead(page, '#cBench')(), /5\.00 V/);
  await page.click('#cBench [data-plug="1"]'); assert.match(await benchRead(page, '#cBench')(), /0\.00 V/); await page.context().close();
});
test('car gates: the bench is live, and each diagram has a version in words', async () => {
  const page = await openPage({ state: phases(Object.fromEntries(mods.map(m => [m.id, 'PHASE_2_GATE']))) });
  for (const m of cars) {
    await openMod(page, m.id);
    if (m.gate.workspace === 'diagram') { await page.locator('#overlay figure summary').click(); assert.ok(await page.locator('#overlay figure li').count() >= 5, m.id); }
    if (m.gate.workspace === 'car-bench') { await page.click('#gateBench [data-power="1"]'); await page.click('#gateBench [data-tp="4"] .hit'); await page.click('#gateBench [data-tp="5"] .hit'); assert.match(await lcd(page), /8\.40 V/); }
    await page.click('#closeSheet');
  }
  assert.deepEqual(page.errors, []); await page.context().close();
});
for (const width of [300, 320, 360, 390]) test(`each car circuit holds at ${width}px, with no label on top of another`, async () => {
  const page = await openPage({ width }); await page.click('[data-view=bench]');
  for (const id of ['lamp', 'fan', 'sensor']) {
    await page.selectOption('#cPick', id);
    const bad = await page.evaluate(() => {
      const W = document.documentElement.clientWidth, out = document.documentElement.scrollWidth > W ? ['scrolls sideways'] : [];
      for (const e of document.querySelectorAll('#tCar *')) { const r = e.getBoundingClientRect(); if (e.getClientRects().length && (r.right > W + 1 || r.left < -1)) out.push(e.tagName); }
      const t = [...document.querySelectorAll('#cBench svg text')].map(e => [e.textContent, e.getBoundingClientRect()]);
      t.forEach(([a, p], i) => t.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`${a} on ${b}`); }));
      return out; });
    assert.deepEqual(bad, [], id);
  }
  await page.context().close();
});
test('both benches have the realistic meter: it turns between volts, ohms and off, and its symbols explain themselves', async () => {
  const page = await openPage(); await page.evaluate(() => { Math.random = () => 0; }); await page.click('[data-view=bench]');
  for (const id of ['#tfBench', '#cBench']) {
    const box = page.locator(`${id} .meter-box`), on = () => box.getAttribute('data-on');
    assert.equal(await page.locator(`${id} .mm`).count(), 1); assert.equal(await on(), 'dcv');
    const seen = []; for (let i = 0; i < 3; i++) { await page.click(`${id} [data-turn="1"]`); seen.push(await on()); }
    assert.deepEqual(seen, ['ohms', 'off', 'dcv']); await page.click(`${id} [data-turn="-1"]`); assert.equal(await on(), 'off'); assert.equal(await page.locator(`${id} .mm-digits`).textContent(), '');
    await page.click(`${id} [data-help=cap]`); assert.match(await page.locator(`${id} dialog`).textContent(), /This bench does not use this setting/); assert.equal(await page.locator(`${id} [data-pop-do]`).count(), 0); await page.click(`${id} [data-pop-close]`);
    await page.click(`${id} [data-help=ohms]`); assert.match(await page.locator(`${id} dialog`).textContent(), /When to use it/); await page.click(`${id} [data-pop-do]`); assert.equal(await on(), 'ohms');
  }
  assert.deepEqual(page.errors, []); await page.context().close();
});
