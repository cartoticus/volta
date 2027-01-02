/* The automotive service lessons on screen: each walkthrough from start to finish by tapping, the picture guide, the
   factory-manual note, the gates, and where the set stands on the home screen and under Choose your path. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, mods, openMod, openPage, phaseOf, phases, T0, toLesson } from './browser-kit.mjs';
import { LABS as ALL } from '../js/labs.mjs';
import { JOBS } from '../js/service.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.service.')), LABS = ALL.filter(l => l.job);
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector(`[data-lab-open="${id}"]`); };
const step = page => page.locator('#labStep').textContent(), say = page => page.locator('#labSay').textContent(), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
/* A tap where the ring is, so that a spot hidden under another one fails here. */
const tap = async (page, tool, spot) => { if (await page.locator(`[data-hold="${tool}"]`).getAttribute('aria-pressed') !== 'true') await page.click(`[data-hold="${tool}"]`); await page.locator(`[data-spot="${spot}"] .ring`).click(); };

for (const lab of LABS) test(`walkthrough by tapping: ${lab.title}`, async () => {
  const page = await openPage({ width: 320 }), j = JOBS[lab.job], n = lab.steps.length; await openLab(page, lab.id); assert.ok(await fits(page));
  assert.match(await page.locator('.manual-note').textContent(), /vary by make, model and year.*factory repair manual/s); assert.equal(await page.locator('.lab-real').count(), 0); assert.match(await page.locator('.lab').textContent(), /This lab is on the screen only/);
  await page.locator('[data-spot] .ring').first().click(); assert.match(await say(page), /Pick a tool first/);
  for (const [i, x] of j.steps.entries()) { assert.match(await step(page), new RegExp(`Step ${i + 1} of ${n}`)); for (const p of x.parts) { await tap(page, p.tool, p.spot.split('|')[0]); assert.equal(await say(page), p.say); } }
  for (const s of lab.steps.slice(j.steps.length)) {
    if (s.kind === 'choice') { await page.click(`[data-o="${s.want()}"]`); continue; }
    const given = await page.locator('.ask-given').textContent(), num = given.match(/\d[\d,]*(?:\.\d+)?/g).map(v => Number(v.replace(/,/g, ''))), b = { load: num[0], torque: num[0], cold: num[0], drop: num[1], push: num[0], rpm: num[0], cap: num[0], best: num[0], st: num[0], lt: num[1], wanted: num[0], got: num[1], pumpRpm: num[0], turbRpm: num[1], sunT: num[0], ringT: num[1], cage: num[0], inside: num[1], hi: num[0], lo: num[1], tl: num[0], tr: num[1], bat: num[0], plus: num[1], gnd: num[2], rated: num[0], has: num[1], feed: num[0], back: num[1], wide: num[0], per: num[1], air: num[0], volts: num[0], ohms: num[1] };
    assert.ok(!num.includes(s.want(b))); await page.fill('#labStep input', '999'); await page.click('#labStep form .btn'); assert.match(await step(page), /Not quite/); await page.fill('#labStep input', `${s.want(b)} ${s.unit}`); await page.click('#labStep form .btn');
  }
  assert.match(await step(page), /Lab complete/); await done(page);
});
test('a wrong move is explained, changes nothing, and works from the keyboard', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'lift-a-car'); await tap(page, 'jack', 'pan'); assert.match(await say(page), /oil pan is thin metal/); assert.match(await step(page), /Step 1 of/);
  await page.focus('[data-hold=hand]'); await page.keyboard.press('Enter'); assert.match(await page.locator('[data-spot=cabin]').getAttribute('aria-label'), /Parking brake: use hand here/); await page.focus('[data-spot=cabin]'); await page.keyboard.press('Enter'); assert.match(await step(page), /Step 2 of/);
  await tap(page, 'chocks', 'rear'); await tap(page, 'jack', 'cross'); await tap(page, 'hand', 'points'); assert.match(await say(page), /Only the jack holds this car/); await done(page);
});
test('every service lesson, and no other, says to check the factory manual, warns, and shows its job in pictures', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.id.startsWith('volta.auto.'))) {
    const own = mine.includes(m); await toLesson(page, page.locator(`[data-read="${m.id}"]`)); for (const c of ['.manual-note', '.service-danger', '.sv-steps']) assert.equal(await page.locator(`#overlay ${c}`).count(), own ? 1 : 0, `${m.id} ${c}`);
    if (own) { assert.match(await page.locator('#overlay .manual-note').textContent(), /theory.*factory repair manual/s); assert.match(await page.locator('#overlay .service-danger').textContent(), /airbags/); assert.equal(await page.locator('#overlay .ai-notice').count(), 1); assert.equal(await page.locator('#overlay .sv-guide li').count(), JOBS[LABS.find(l => l.module === m.id).job].steps.length); assert.match(await page.locator('#overlay .sv-steps').textContent(), /factory repair manual comes first/); }
    assert.ok(await fits(page), m.id); assert.ok(await page.evaluate(() => { const o = document.querySelector('#overlay'); return o.scrollWidth <= o.clientWidth; }), m.id); await page.keyboard.press('Escape');
  }
  await done(page);
});
test('the gates open and pass', async () => {
  for (const m of mine) {
    const page = await openPage({ width: 320, state: phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' }, T0 + 9e9) }); await openMod(page, m.id); assert.ok(await fits(page), m.id); await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', m.id); await done(page);
  }
});
test('home: not pushed at electrical learners, next in line with the Automotive switch, and on Choose your path', async () => {
  const today = page => page.locator('.today').textContent(), passed = ids => phases(Object.fromEntries(ids.map(id => [id, 'PHASE_4_SPACED_QUEUE'])), T0 + 9e9), cars = mods.filter(m => /^volta\.(ee|auto)\./.test(m.id)).map(m => m.id);
  let page = await openPage({ theory: false, state: passed(cars) }); assert.doesNotMatch(await today(page), /Hazards/); await page.click('[data-focus=automotive]'); assert.match(await today(page), /Next: Shop Hazards and Lifting a Car/); await page.click('[data-focus=electrical]'); assert.equal(await page.locator('[data-status^="volta.service."]').count(), 0);
  await page.evaluate(() => { location.hash = 'tracks'; }); await page.waitForSelector('#servicePath'); assert.match(await page.locator('#servicePath').textContent(), /41 lessons.*factory repair manual/s); await page.click('#serviceGo'); await page.waitForSelector('.today'); assert.equal(await page.locator('[data-focus=automotive]').getAttribute('aria-pressed'), 'true'); await done(page);
  page = await openPage({ theory: false, state: passed([...cars, 'volta.service.lifting']) }); assert.doesNotMatch(await today(page), /Hazards/); await done(page);
});
