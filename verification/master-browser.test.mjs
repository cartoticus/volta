/* Master electrician theory on screen: the switch that hides it until it is reviewed, the warning, and the labs. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, HOUR, mods, openMod, openPage, phaseOf, phases, saved, T0, toLesson } from './browser-kit.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.master.')), rest = mods.filter(m => !mine.includes(m)), LABS = ['which-system', 'load-breaker-wire', 'open-neutral', 'fault-path', 'lockout-sequence', 'starter-fault', 'transfer-backfeed'];
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const go = (page, h) => page.evaluate(x => { location.hash = x; }, h), openLab = async (page, id) => { await go(page, `labs/${id}`); await page.waitForSelector(`[data-lab-open="${id}"]`); };
const step = page => page.locator('#labStep').textContent(), words = page => page.locator('.hs-words').textContent(), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const type = async (page, v) => { await page.fill('#labStep input', String(v)); await page.click('#labStep form .btn'); }, flip = (page, k) => page.click(`[data-flip=${k}]`);
const listed = async page => (await page.locator('[data-read]').evaluateAll(b => b.map(x => x.dataset.read))).filter(id => id.startsWith('volta.master.')).length;

test('hide until reviewed: lessons, labs and Home all follow the switch, it is remembered, and showing them again loses nothing', async () => {
  const page = await openPage({ width: 320, state: phases({ [mine[0].id]: 'PHASE_4_SPACED_QUEUE' }) }), before = (await saved(page)).fsm;
  assert.equal(await page.locator('.trace li').count(), mods.length); await page.click('[data-view=modules]'); assert.equal(await listed(page), mine.length, 'shown until the learner says otherwise');
  assert.match(await page.locator('#masterCard').textContent(), /35 lessons not yet reviewed by an electrician/); await page.click('#masterHide');
  assert.equal(await listed(page), 0); assert.equal(await page.locator('[data-read]').count(), rest.length); assert.match(await page.locator('#masterCard').textContent(), /35 lessons hidden on this device/); assert.equal(await page.evaluate(() => document.activeElement.id), 'masterHide'); assert.ok(await fits(page));
  await page.reload(); await page.waitForSelector('#masterCard'); assert.equal(await listed(page), 0, 'remembered');
  await page.click('[data-view=home]'); assert.equal(await page.locator('.trace li').count(), rest.length); assert.match(await page.locator('.meters').textContent(), new RegExp(`of ${rest.length}`));
  await page.click('[data-view=bench]'); for (const id of LABS) assert.equal(await page.locator(`.labs [data-lab=${id}]`).count(), 0, id); assert.doesNotMatch(await page.locator('.labs').textContent(), /master electrician/i);
  await go(page, 'labs/open-neutral'); await page.waitForFunction(() => location.hash === '#bench'); assert.equal(await page.locator('[data-lab-open]').count(), 0, 'nor by a saved link');
  await go(page, 'tracks'); await page.waitForSelector('#masterPath'); assert.match(await page.locator('#masterPath').textContent(), /Hidden on this device.*Other people, and your other devices, still see them/s); assert.ok(await fits(page));
  await page.click('#masterHide'); assert.match(await page.locator('#masterPath').textContent(), /On your path/); await page.click('[data-view=modules]'); assert.equal(await listed(page), mine.length); assert.deepEqual((await saved(page)).fsm, before); await done(page);
});
test('hidden lessons ask for no reviews and do not hold up new ones; shown again, the reviews are back', async () => {
  const late = Object.fromEntries(mine.slice(0, 4).map(m => [m.id, 'PHASE_4_SPACED_QUEUE'])), page = await openPage({ state: { ...phases(late, T0 - 100 * HOUR), hideUnreviewed: true } });
  assert.doesNotMatch(await page.locator('.today').textContent(), /review/); await openMod(page, rest[0].id); await page.locator('.choice').first().click(); await page.click('#toLesson'); assert.equal(await phaseOf(page, rest[0].id), 'PHASE_1_CHUNK', 'a new lesson starts'); await page.click('#closeSheet');
  await go(page, 'tracks'); await page.click('#masterHide'); await page.click('[data-view=home]'); assert.match(await page.locator('.today').textContent(), /4 reviews ready/); await done(page);
});
test('a lesson comes back by itself once a reviewer is recorded, and the switch goes when none are left', async () => {
  for (const [n, left] of [[1, 34], [35, 0]]) {
    const page = await openPage({ state: { hideUnreviewed: true } });
    await page.route('**/modules/m6-*.json', async r => { const m = await (await r.fetch()).json(); if (mine.findIndex(x => x.id === m.id) < n) Object.assign(m.provenance, { reviewed_by: 'A. Tester, licensed electrician', reviewed_at: '2027-01-01' }); await r.fulfill({ json: m }); });
    await page.reload(); await page.waitForSelector('.today'); await page.click('[data-view=modules]'); assert.equal(await listed(page), n);
    if (left) assert.match(await page.locator('#masterCard').textContent(), new RegExp(`${left} lessons hidden`)); else assert.equal(await page.locator('#masterCard').count(), 0);
    await toLesson(page, page.locator(`[data-read="${mine[0].id}"]`)); assert.equal(await page.locator('#overlay .ai-notice').count(), 0, 'the AI-only notice goes too'); assert.equal(await page.locator('#overlay .master-danger').count(), 1, 'the voltage warning stays'); await page.keyboard.press('Escape'); await done(page);
  }
});
test('every master electrician lesson, and no other, carries the study-only warning, and fits a small phone; so do the labs', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.dag_branch === 'ee.ac' || x.dag_branch === 'ee.theory.ac')) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`)); const note = page.locator('#overlay .master-danger'); assert.equal(await note.count(), mine.includes(m) ? 1 : 0, m.id);
    if (mine.includes(m)) { assert.match(await note.textContent(), /Study only.*not a project to try.*2026.*licensed electricians/s); assert.equal(await page.locator('#overlay .ai-notice').count(), 1); assert.ok(await page.locator('.read p').count() >= 5, m.id); } assert.ok(await fits(page), m.id); await page.keyboard.press('Escape');
  }
  for (const id of LABS) { await openLab(page, id); assert.ok(await fits(page), id); assert.equal(await page.locator('.lab .danger').count(), 1, id); assert.match(await page.locator('.lab-danger').textContent(), /DANGER: [\d,]+ V.*On screen only/, id); assert.equal(await page.locator('.lab-real').count(), 0, id); assert.equal(await page.locator('.lab-meter').isVisible(), false); }
  await page.click('[data-view=modules]'); await page.click('[data-focus=automotive]'); assert.equal(await listed(page), 0); assert.equal(await page.locator('#masterCard').count(), 0, 'no switch where there is nothing to hide'); await done(page);
});
test('gates open on the screen, with their pictures, and pass with units typed in', async () => {
  for (const slug of ['plans', 'service', 'house-load', 'conduit-fill', 'box-fill', 'panelboards', 'appliances', 'lockout', 'pools', 'solar', 'ev']) {
    const m = mine.find(x => x.id.endsWith('.' + slug)), page = await openPage({ width: 320, state: phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' }, T0 + 9e9) });
    await openMod(page, m.id); assert.equal(await page.locator('#sheetBody .fig svg').count(), m.gate.diagram ? 1 : 0); assert.ok(await fits(page), slug); await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', slug); await done(page);
  }
});
test('which system lab: every reading from the buttons, and the high leg found by looking', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'which-system'); const at = async (a, b) => { await page.click(`[data-one=${a}]`); await page.click(`[data-two=${b}]`); return Number((await words(page)).match(/: (\d+) V/)[1]); };
  assert.equal(await at('A', 'B'), 208); assert.match(await step(page), /Step 2 of 6/); await page.click('[data-two=N]'); assert.match(await page.locator('.mv-seen').textContent(), /A to B, 208 V\. A to N, 120 V/);
  await page.click('[data-o="480 V delta, no neutral"]'); assert.match(await page.locator('#labOut').textContent(), /Not that one/); await page.click('[data-o="208Y/120 V"]'); assert.equal(await at('A', 'N'), 277); await page.click('[data-o="480Y/277 V"]');
  await page.click('[data-two=N]'); for (const l of 'ABC') if (/Step 5 of/.test(await step(page))) await page.click(`[data-one=${l}]`); assert.match(await step(page), /Step 6 of 6/); assert.ok(await page.locator('[data-one=N]').isDisabled()); await page.click('[data-o="480 V delta, no neutral"]'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('load, breaker, wire lab: size it, spoil it, and put it right', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'load-breaker-wire'); const pick = async (breaker, wire) => { await page.selectOption('[data-pick=breaker]', String(breaker)); await page.selectOption('[data-pick=wire]', { index: wire }); await page.click('[data-run]'); };
  const [, load, cont] = (await words(page)).match(/load is (\d+) A, and (\d+) A/).map(Number), need = cont * 1.25 + load - cont; await type(page, `${need} A`); assert.match(await step(page), /Step 2 of 5/);
  await pick(110, 4); assert.match(await words(page), /does|All is well|Nothing happens/); assert.match(await step(page), /Step 2 of 5/, 'it works, but it is not the smallest'); await pick([20, 25, 30, 35, 40, 45, 50, 60, 70].find(b => b >= need), [35, 50, 65].findIndex(a => a >= need)); assert.match(await step(page), /Step 3 of 5/);
  await pick(50, 0); assert.match(await words(page), /This is how fires start/); await pick(40, 1); assert.match(await words(page), /All is well/); await page.click('[data-o="Find out why"]'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('open neutral lab: the answer is not on the screen first, and the lamp gets too much', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'open-neutral'); assert.doesNotMatch(await page.locator('.lab').textContent(), /9\.5 A/); await type(page, 9.5); await flip(page, 'neutral'); assert.match(await words(page), /neutral is broken.*lamp gets 229 V/);
  await page.click('[data-o^="It shares 240 V"]'); await flip(page, 'heater'); assert.match(await step(page), /Step 5 of 5/); await page.click('[data-o="A loose or broken service neutral"]'); assert.match(await step(page), /Lab complete/); assert.match(await page.locator('.lab').textContent(), /no real-parts version/); await done(page);
});
test('fault path lab: a rod does not help, the ground wire and the jumper do, and the reset tells the truth', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'fault-path'); await flip(page, 'touch'); assert.match(await step(page), /Step 2 of 7/); await flip(page, 'touch'); assert.match(await words(page), /case is at 120 V/);
  await flip(page, 'rod'); assert.match(await words(page), /far too little for the breaker/); const ohms = Number((await page.locator('.hs-svg').textContent()).match(/rod, (\d+) Ω/)[1]); await type(page, 120 / (ohms + 5));
  await flip(page, 'ground'); assert.match(await step(page), /Step 6 of 7/); await flip(page, 'touch'); assert.match(await words(page), /case of the service is live as well/); await flip(page, 'jumper'); assert.match(await words(page), /has tripped/);
  await page.click('[data-reset]'); assert.match(await page.locator('#labSay').textContent(), /tripped again/); await page.click('[data-o="The ground wire and the main bonding jumper"]'); assert.match(await step(page), /Lab complete/); await done(page);
});
