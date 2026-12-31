/* The optional theory track, through its real controls: choosing it, leaving it, and never needing it. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { HOUR, DAY, T0, mods, openPage, saved, phaseOf, phases, answer, gate, openMod, toLesson } from './browser-kit.mjs';

const theory = mods.filter(m => m.id.startsWith('volta.theory.')), main = mods.filter(m => !theory.includes(m)), first = theory[0], ready = first.prerequisites[0];
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };

test('choose your path: off at first, added and remembered, and every theory lesson can be read before choosing', async () => {
  const page = await openPage({ theory: false }); assert.equal(await page.locator('.trace li').count(), main.length);
  await page.click('[data-view=modules]'); assert.equal(await page.locator('[data-read]').count(), main.length);
  await page.click('[data-view=home]'); await page.click('[data-tracks]'); assert.equal(await page.evaluate(() => location.hash), '#tracks'); assert.equal(await page.locator('[data-read]').count(), theory.length);
  for (const m of theory) { await toLesson(page, page.locator(`[data-read="${m.id}"]`)); assert.ok(await page.locator('.read p').count() >= 5, m.id); await page.click('#closeSheet'); assert.equal(await page.evaluate(() => document.activeElement.dataset.read), m.id, 'focus returns to the lesson'); }
  assert.deepEqual((await saved(page)).fsm, {}, 'reading starts nothing');
  await page.click('#theoryToggle'); assert.match(await page.locator('#theoryPath').textContent(), /On your path/); assert.equal(await page.evaluate(() => document.activeElement.id), 'theoryToggle');
  await page.click('[data-view=home]'); assert.equal(await page.locator('.trace li').count(), mods.length); assert.equal(await page.locator('[data-tracks]').count(), 0, 'no more offer');
  await page.reload(); await page.waitForSelector('.trace li'); assert.equal(await page.locator('.trace li').count(), mods.length, 'remembered');
  await page.click('[data-focus=automotive]'); assert.equal(await page.locator(`[data-status="${first.id}"]`).count(), 0, 'theory is electrical'); await done(page);
});
test('taking the track off keeps progress, still brings back earned reviews, and suggests no new theory', async () => {
  const page = await openPage({ state: phases({ [ready]: 'PHASE_4_SPACED_QUEUE', [first.id]: 'PHASE_4_SPACED_QUEUE' }) }), before = (await saved(page)).fsm;
  await page.evaluate(() => { location.hash = 'tracks'; }); await page.click('#theoryToggle'); assert.deepEqual((await saved(page)).fsm, before);
  await page.click('[data-view=home]'); assert.equal(await page.locator(`[data-status="${first.id}"]`).count(), 0); assert.match(await page.locator('#todayOther').textContent(), /Force, Mass and Units/, 'the second button offers no theory');
  await page.context().close();
  const late = await openPage({ theory: false, state: phases({ [first.id]: 'PHASE_4_SPACED_QUEUE' }, T0 - HOUR) }); assert.match(await late.locator('.today').textContent(), /1 review ready.*Kirchhoff/s);
  await late.click('#todayGo'); assert.equal(await late.locator('.ask').textContent(), first.drills[0].prompt); await done(late);
});
test('with the track on, Home offers the next main lesson and the next theory lesson', async () => {
  const page = await openPage({ state: phases({ [ready]: 'PHASE_4_SPACED_QUEUE', 'volta.ee.ohms-law': 'PHASE_4_SPACED_QUEUE', 'volta.ee.basics': 'PHASE_4_SPACED_QUEUE' }) });
  assert.match(await page.locator('.today h2').textContent(), /Next: Electrical Safety/); await page.click('#todayOther');
  assert.equal(await page.locator('#sheetTitle').textContent(), first.content.title); assert.equal(await phaseOf(page, first.id), 'PHASE_0_PREQUESTION'); await done(page);
});
test('the voltage warning is on the two AC lessons, and the paper-only note on every theory lesson and no other', async () => {
  const page = await openPage(); await page.click('[data-view=modules]');
  for (const m of mods) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`));
    assert.deepEqual([await page.locator('#overlay .theory-danger').count(), await page.locator('#overlay .theory-note').count()], [m.dag_branch === 'ee.theory.ac' ? 1 : 0, theory.includes(m) ? 1 : 0], m.id); await page.keyboard.press('Escape');
  }
  await done(page);
});
test('left alone, the theory track is never needed: a learner who only presses the Home button passes every main lesson', async () => {
  const page = await openPage({ theory: false }), state = () => saved(page); let steps = 0;
  const passed = async () => Object.values((await state()).fsm).filter(f => /PHASE_3|CONSOL|PHASE_4|MASTERED/.test(f.state)).length;
  while (await passed() < main.length) {
    assert.ok(++steps < 900, `stuck after ${await passed()} lessons`);
    const cta = await page.locator('#todayGo').textContent();
    if (/bench/.test(cta)) { await page.clock.fastForward(12 * HOUR); await page.click('[data-view=progress]'); await page.click('[data-view=home]'); continue; }
    await page.click('#todayGo'); const name = await page.locator('#sheetTitle').textContent(), m = mods.find(x => x.content.title === name); assert.ok(main.includes(m), `${name} is on the main path`);
    if (await page.locator('.choice').count()) { await page.locator('.choice').first().click(); await page.click('#toLesson'); }
    if (await page.locator('#toGate').count()) { await page.click('#toGate'); await gate(page, m, true); await page.click('#next'); await page.click('#didIt'); }
    else if (await page.locator('#answer').count()) { const prompt = await page.locator('.ask').textContent(); await answer(page, m.drills.find(d => d.prompt === prompt), true); await page.click('#submit'); await page.waitForSelector('#reread'); }
    await page.click('#closeSheet');
  }
  const s = await state(); assert.ok(!JSON.stringify([s.fsm, s.log, s.read]).includes('volta.theory')); assert.match(await page.locator('.meters').textContent(), new RegExp(`Gates passed${main.length} of ${main.length}`)); assert.equal(s.theory, undefined); await done(page);
});
for (const width of [300, 320, 360, 390]) test(`theory drawings hold at ${width}px, with no label cut off or on top of another`, async () => {
  const page = await openPage({ width });
  const bad = await page.evaluate(async () => {
    const { FIGURE_IDS, figure } = await import('./js/figures.mjs'), mine = FIGURE_IDS.slice(FIGURE_IDS.indexOf('two-loop')), out = [];
    document.querySelector('#main').innerHTML = mine.map(i => `<div data-f="${i}">${figure(i)}</div>`).join('');
    if (mine.length < 17 || document.documentElement.scrollWidth > document.documentElement.clientWidth) out.push('missing or too wide');
    for (const d of document.querySelectorAll('[data-f]')) {
      const box = d.querySelector('svg').getBoundingClientRect(), t = [...d.querySelectorAll('svg text')].filter(e => e.textContent).map(e => [e.textContent, e.getBoundingClientRect()]);
      t.forEach(([a, p], i) => { if (p.right > box.right + 1 || p.left < box.left - 1 || p.bottom > box.bottom + 1 || p.top < box.top - 1) out.push(`${d.dataset.f}: ${a} cut off`);
        t.slice(i + 1).forEach(([b, q]) => { if (Math.min(p.right, q.right) - Math.max(p.left, q.left) > 1 && Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top) > 3) out.push(`${d.dataset.f}: ${a} on ${b}`); }); });
    }
    return out; });
  assert.deepEqual(bad, []); await done(page);
});
