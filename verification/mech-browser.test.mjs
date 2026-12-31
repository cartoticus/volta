/* The mechanical starter set on screen: each lab from start to finish through its own buttons on a small phone, the
   warning, the gates with their drawings, and where the set stands on the home screen and under Choose your path. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, mods, openMod, openPage, phaseOf, phases, T0, toLesson } from './browser-kit.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.mech.')), LABS = ['weigh-it', 'draw-the-forces', 'balance-the-beam', 'trade-force', 'stretch-a-bar', 'pick-the-material', 'tighten-a-joint', 'accept-or-reject'];
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector(`[data-lab-open="${id}"]`); };
const step = page => page.locator('#labStep').textContent(), words = page => page.locator('.hs-words').textContent(), art = page => page.locator('.hs-svg').textContent(), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const type = async (page, v) => { await page.fill('#labStep input', String(v)); await page.click('#labStep form .btn'); }, choose = (page, t) => page.click(`[data-o="${t}"]`);
const put = async (page, ...pairs) => { for (const p of pairs) { const [k, v] = p.split(':'); await page.click(`[data-set="${k}"][data-to="${v}"]`); } };
const at = async (page, n) => assert.match(await step(page), n === 'end' ? /Lab complete/ : new RegExp(`Step ${n} of`));
const n = async (page, re) => (await words(page)).match(re).slice(1).map(x => Number(x.replace(/,/g, '')));

test('weigh it twice: the Moon, the balance, and three sums that the page does not give away', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'weigh-it'); assert.match(await words(page), /shows 49 N/); await put(page, 'place:moon'); await at(page, 2); assert.match(await words(page), /shows 8 N/); await put(page, 'tool:balance'); await at(page, 3);
  let [kg] = await n(page, /box of (\d+) kg/); assert.doesNotMatch(await art(page), /\d N/); await type(page, kg * 9.8); await at(page, 4); assert.doesNotMatch(await words(page), /kg/); const [lb] = await n(page, /shows ([\d.]+) lb/); await type(page, `${lb * 4.45} N`); await at(page, 5);
  const [N] = await n(page, /shows ([\d.]+) N/); await type(page, 'heavy'); await at(page, 5); await type(page, `${N} N`); assert.match(await step(page), /Not quite/); await type(page, `${N / 9.8 * 1000} g`); await at(page, 6); await choose(page, 'No, 8 kg weighs about 78 N'); await at(page, 'end'); assert.match(await page.locator('.lab-real').textContent(), /kitchen scale/); await done(page);
});
test('draw the forces: a wrong arrow is explained, a missing one is only counted', async () => {
  const page = await openPage({ width: 320 }), on = async (...ids) => { for (const id of ids) await page.click(`[data-force="${id}"]`); }, check = async () => { await page.click('#meCheck'); return page.locator('#labSay').textContent(); };
  await openLab(page, 'draw-the-forces'); await on('weight', 'hook'); assert.match(await check(), /does not belong.*does not touch the lamp/); await on('hook'); assert.match(await check(), /one is missing/); await on('cord'); await at(page, 1); await check(); await at(page, 2);
  await on('weight', 'floor', 'hand'); assert.match(await check(), /one is missing/); await on('friction'); await check(); await at(page, 3); await on('weight', 'pull', 'door', 'friction'); await check(); await at(page, 4); await on('weight', 'snow', 'friction', 'motion'); assert.match(await check(), /Speed is not a force/); await on('motion'); await check(); await at(page, 5);
  await choose(page, 'The arrows do not cancel: friction has no partner'); await at(page, 'end'); await done(page);
});
test('balance the beam: by mark, by coins, by sum and by moving the load', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'balance-the-beam'); let [c, m, r] = await n(page, /Left: (\d) coins? at mark (\d)\. Right: (\d)/); await put(page, `mark:${c * m / r}`); await at(page, 2); [c, m, r] = await n(page, /Left: (\d) coins? at mark (\d)\. Right: \d coins? at mark (\d)/); await put(page, `coins:${c * m / r}`); await at(page, 3);
  let [f, a, b] = await n(page, /pivot\. (\d+) N presses down ([\d.]+) m.*down ([\d.]+) m to the right/); assert.match(await words(page), /unknown force/); await type(page, f * a / b); await at(page, 4); [b, f, a] = await n(page, /brackets, (\d+) mm apart\. A load of (\d+) N stands (\d+) mm/); assert.doesNotMatch(await words(page), /pushes up/); await type(page, f * a / b); await at(page, 5);
  await put(page, 'at:300'); assert.match(await words(page), /left bracket pushes up with 40 N/); await at(page, 5); await put(page, 'at:450'); await at(page, 6); await choose(page, 'At the right bracket'); await at(page, 'end'); await done(page);
});
test('trade force for distance: lever, pulley, gears and an idler', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'trade-force'); await put(page, 'pivot:0.2'); await at(page, 1); await put(page, 'pivot:0.4'); await at(page, 2); const [p, load] = await n(page, /(\d) rope parts hold a load of (\d+) lb/); assert.doesNotMatch(await words(page), /pull on the rope/); await type(page, load / p); await at(page, 3); await type(page, 3 * p); await at(page, 4);
  await put(page, 'driven:24'); await at(page, 4); await put(page, 'driven:36'); await at(page, 5); const [t, rpm, d] = await n(page, /with (\d+) teeth turns at (\d+) rpm.*driven gear has (\d+) teeth/); await type(page, rpm * t / d); await at(page, 6); assert.match(await words(page), /opposite direction/); await put(page, 'idler:true'); await at(page, 'end'); await done(page);
});
test('stretch a bar: up to yield, past it, and back to a longer bar', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'stretch-a-bar'); let [A, P] = await n(page, /area of ([\d.]+) in²\. The load is ([\d,]+) lb/); assert.doesNotMatch(`${await words(page)} ${await art(page)}`, /psi/); await type(page, P / A); await at(page, 2);
  await put(page, 'load:8000', 'load:6000'); await at(page, 2); assert.match(await words(page), /It has yielded/); await page.click('#meNew'); await put(page, 'load:4000', 'load:6000'); await at(page, 3); await put(page, 'load:8000', 'load:0'); await at(page, 4); [A, P] = await n(page, /area of ([\d.]+) in²\. The load is ([\d,]+) lb/); await type(page, P / A / 1e7 * 100); await at(page, 5);
  await put(page, 'area:0.8'); await at(page, 5); await put(page, 'area:0.6'); await at(page, 6); await choose(page, 'A thicker bar'); await at(page, 'end'); assert.match(await page.locator('.lab-real').textContent(), /safety glasses/); await done(page);
});
test('pick the material: each job has one material that meets every need', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'pick-the-material'); await put(page, 'pick:steel'); await at(page, 1); assert.match(await art(page), /✗Stands water/); await put(page, 'pick:stainless'); await at(page, 2); await put(page, 'pick:aluminum'); await at(page, 3); await put(page, 'pick:glass'); await at(page, 3); await put(page, 'pick:nylon'); await at(page, 4); await put(page, 'pick:spruce'); await at(page, 5);
  await type(page, '1350 g'); await at(page, 6); await choose(page, 'It stretches about three times as far'); await at(page, 'end'); await done(page);
});
test('tighten a joint: enough torque, less with oil, and the right grade', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'tighten-a-joint'); assert.match(await words(page), /they slide/); await put(page, 'torque:50'); await at(page, 1); await put(page, 'torque:75'); await at(page, 2); const [t] = await n(page, /tightened to (\d+) ft/); assert.doesNotMatch(await words(page), /clamp force/); await type(page, t * 12 / 0.1); await at(page, 3);
  assert.match(await words(page), /12,000 lb/); await put(page, 'torque:50'); await at(page, 4); assert.match(await words(page), /stays stretched/); await put(page, 'grade:5'); await at(page, 5); await choose(page, 'Whether the bolt has its full clamp force'); await at(page, 'end'); await done(page);
});
test('accept or reject: the caliper decides, size by size', async () => {
  const page = await openPage({ width: 320 }), LIMITS = { width: [59.7, 60.3], hole: [8, 8.2], thick: [4.9, 5.1], place: [19.8, 20.2] }, NAMES = { width: 'width', hole: 'hole', thick: 'thickness', place: 'hole position' };
  const judge = async () => { let out = 'Accept'; for (const [k, [low, high]] of Object.entries(LIMITS)) { await put(page, `at:${k}`); const [v] = await n(page, /real part: ([\d.]+) mm/); if (v < low || v > high) out = `Reject: ${NAMES[k]}`; } return out; };
  await openLab(page, 'accept-or-reject'); await put(page, 'at:hole'); await at(page, 2); await type(page, '60.3 mm'); await at(page, 3); await type(page, 19.7); await at(page, 3); await type(page, 19.8); await at(page, 4); const first = await judge(); assert.match(first, /Reject/); await choose(page, first); await at(page, 5); await choose(page, await judge()); await at(page, 6); await type(page, 0.05); await at(page, 'end'); await done(page);
});
test('every mechanical lesson, and no other, carries its warning, and fits a small phone; so do the labs', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.id.startsWith('volta.cctv.'))) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`)); const note = page.locator('#overlay .mech-danger'); assert.equal(await note.count(), mine.includes(m) ? 1 : 0, m.id);
    if (mine.includes(m)) { assert.match(await note.textContent(), /never use them to choose or approve anything that a person's safety depends on/i); assert.equal(await page.locator('#overlay .ai-notice').count(), 1); assert.equal(await page.locator('.read .fig svg').count(), 1, m.id); } assert.ok(await fits(page), m.id); await page.keyboard.press('Escape');
  }
  for (const id of LABS) { await openLab(page, id); assert.ok(await fits(page), id); assert.equal(await page.locator('.lab-meter').isVisible(), false); assert.equal(await page.locator('.lab-real').count(), 1); assert.doesNotMatch(await page.locator('.lab-real').textContent(), /9 V battery/); } await done(page);
});
test('the gates open with their drawing and pass', async () => {
  for (const m of mine) {
    const page = await openPage({ width: 320, state: phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' }, T0 + 9e9) }); await openMod(page, m.id); assert.equal(await page.locator('#sheetBody .fig svg').count(), m.gate.diagram ? 1 : 0); assert.ok(await fits(page), m.id); await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', m.id); await done(page);
  }
});
test('home: beside the electrical path it is an offer, and with the Mechanical switch it comes first', async () => {
  const today = page => page.locator('.today').textContent(); let page = await openPage({ theory: false }); assert.match(await today(page), /Start with one loop and one battery/); assert.match(await today(page), /Or Force, Mass and Units/); assert.doesNotMatch(await today(page), /47 modules/);
  await page.click('#todayOther'); await page.waitForSelector('#overlay h2'); assert.match(await page.locator('#overlay').textContent(), /Force, Mass and Units/); await page.keyboard.press('Escape');
  await page.click('[data-view=home]'); await page.evaluate(() => { location.hash = 'tracks'; }); await page.waitForSelector('#mechPath'); assert.match(await page.locator('#mechPath').textContent(), /8 lessons.*no electrical lesson first/s); assert.doesNotMatch(await page.locator('.path').first().textContent(), /47 lessons/);
  await page.click('#mechGo'); await page.waitForSelector('.today'); assert.equal(await page.locator('[data-focus=mechanical]').getAttribute('aria-pressed'), 'true'); assert.match(await page.locator('.trace li').first().textContent(), /Force, Mass and Units/); await done(page);
  page = await openPage({ theory: false, state: phases({ 'volta.mech.force': 'PHASE_4_SPACED_QUEUE' }, T0 + 9e9) }); await page.click('[data-focus=mechanical]'); assert.match(await today(page), /Next: Free-Body Diagrams/); await done(page);
  const state = phases({ 'volta.ee.basics': 'CONSOLIDATION_PENDING' }); state.fsm['volta.ee.basics'].consolidation_until = new Date(T0 + 36e5).toISOString();      // no electrical lesson is open yet
  page = await openPage({ theory: false, state }); assert.match(await today(page), /Now let it settle.*Or Force, Mass and Units/s); await done(page);
});
