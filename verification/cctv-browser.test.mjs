/* The security camera lessons and labs on screen: each lab from start to finish through its own buttons on a small phone,
   the warnings, and the gate with its bench. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gate, mods, openMod, openPage, phaseOf, phases, T0, toLesson } from './browser-kit.mjs';

const mine = mods.filter(m => m.id.startsWith('volta.cctv.')), LABS = ['place-a-camera', 'cable-and-plugs', 'power-the-far-camera', 'no-picture'];
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector(`[data-lab-open="${id}"]`); };
const step = page => page.locator('#labStep').textContent(), words = page => page.locator('.hs-words').textContent(), fits = page => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth);
const type = async (page, v) => { await page.fill('#labStep input', String(v)); await page.click('#labStep form .btn'); }, choose = (page, t) => page.click(`[data-o="${t}"]`);
const put = async (page, ...pairs) => { for (const p of pairs) { const [k, v] = p.split(':'); await page.click(`[data-set="${k}"][data-to="${v}"]`); } };
const at = async (page, n) => assert.match(await step(page), n === 'end' ? /Lab complete/ : new RegExp(`Step ${n} of`));

test('place a camera: the lens, the width, the light and the fitting rooms', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'place-a-camera'); await put(page, 'lens:12'); await at(page, 1); assert.match(await words(page), /160 pixels per foot/); await put(page, 'lens:6'); await at(page, 2);
  const w = await words(page), [, lens] = w.match(/(\d+) mm lens/), [, ft] = w.match(/(\d+) ft from/); assert.doesNotMatch(w, /ft wide/, 'the answer is not on the screen'); await type(page, ft * 4.8 / lens); await at(page, 3);
  assert.match(await words(page), /almost black/); await put(page, 'place:frontRight'); assert.match(await words(page), /takes in the fitting rooms/); await at(page, 3); await put(page, 'place:frontLeft'); await at(page, 4);
  await choose(page, 'It looks into the fitting rooms'); await choose(page, 'Turn it off until you have checked the recording law'); await at(page, 'end'); assert.match(await page.locator('.lab-real').textContent(), /someone who has agreed/); await done(page);
});
test('cable and plugs: wrong pairs say why, and the voltage above 24 V stays in view', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'cable-and-plugs'); assert.match(await page.locator('.lab-danger').textContent(), /ABOVE 24 V: 44 to 57 V DC\..*On screen only/); assert.equal(await page.locator('.poe-danger').count(), 1); assert.equal(await page.locator('.lab-real').count(), 0);
  await put(page, 'cable:tv', 'ends:rj45'); assert.match(await words(page), /does not fit coax/); await put(page, 'ends:bnc'); assert.match(await words(page), /steel center/); await put(page, 'cable:coax'); await at(page, 2);
  await put(page, 'ends:balun'); await at(page, 3); assert.match(await words(page), /limit is 328 ft/); await put(page, 'middle:true'); await at(page, 4); assert.match(await words(page), /restarting/); await put(page, 'cable:cat'); await at(page, 5);
  await page.evaluate(() => document.querySelector('.hs-set').scrollIntoView({ block: 'start', behavior: 'instant' })); assert.ok(await page.evaluate(() => { const b = document.querySelector('.lab-danger').getBoundingClientRect(); return b.top >= document.querySelector('header.top').getBoundingClientRect().bottom - 1 && b.bottom < innerHeight / 3; }));
  await choose(page, 'The switch tests first, and sends no power'); await at(page, 'end'); await done(page);
});
test('power the far camera: it fails at night, and both cures work', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'power-the-far-camera'); assert.match(await words(page), /There is a picture/); await put(page, 'dark:true'); await at(page, 2);
  const w = await words(page), [, ft] = w.match(/(\d+) ft/); assert.doesNotMatch(w, /reaches the camera/); assert.doesNotMatch(await page.locator('.hs-svg').textContent(), /\d V.*lost: \d/); await type(page, (2 * ft / 1000 * 10.2 * 0.5).toFixed(2)); await at(page, 3);
  await put(page, 'awg:18'); await at(page, 3); assert.match(await words(page), /under 10\.8 V/); await put(page, 'awg:16'); await at(page, 4); await put(page, 'feet:50'); await at(page, 4); await put(page, 'feet:100'); await at(page, 5);
  const [, n] = (await words(page)).match(/feeds (\d) cameras/); await type(page, n * 0.5 / 0.8); await at(page, 6); await choose(page, 'Very little'); await at(page, 'end'); assert.match(await page.locator('.lab-real').textContent(), /9 V battery/); await done(page);
});
test('no picture: the meter and the swaps name each fault, and the page does not', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'no-picture'); await put(page, 'at:camera', 'dark:true'); await at(page, 2);
  const read = async where => { await put(page, `at:${where}`); return Number((await words(page)).match(/shows ([−\d.]+) V/)[1].replace('−', '-')); }, lit = async () => /There is a picture/.test(await words(page));
  const box = await read('box'), cam = await read('camera'); await choose(page, box === 0 ? 'The fuse in the supply box has blown' : cam < 0 ? 'The power wires are swapped at the camera' : 'A power wire is broken'); await at(page, 3);
  assert.ok(await read('camera') > 11); let found = ''; for (const [k, name] of [['spare', 'The camera has failed'], ['lead', 'The coax is broken'], ['other', 'The recorder input has failed']]) { await put(page, `${k}:true`); if (await lit()) found = name; await put(page, `${k}:false`); }
  await choose(page, found); await at(page, 4); assert.ok(await lit()); await put(page, 'dark:true'); assert.equal(await lit(), false); await choose(page, 'A bad joint in the power cable'); await at(page, 5);
  await put(page, 'dark:true'); await type(page, ((await read('box') - await read('camera')) / 0.5).toFixed(2)); await at(page, 6); await choose(page, 'When the camera has good voltage and a picture at night'); await at(page, 'end'); await done(page);
});
test('every camera lesson, and no other, carries the camera warning, and fits a small phone; so do the labs', async () => {
  const page = await openPage({ width: 300 }); await page.click('[data-view=modules]');
  for (const m of mods.filter(x => mine.includes(x) || x.id.startsWith('volta.ac.') || x.id.startsWith('volta.repair.'))) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`)); const note = page.locator('#overlay .cctv-danger'); assert.equal(await note.count(), mine.includes(m) ? 1 : 0, m.id);
    if (mine.includes(m)) { assert.match(await note.textContent(), /never open it.*44 to 57 V DC/s); assert.equal(await page.locator('#overlay .ai-notice').count(), 1); assert.ok(await page.locator('.read .fig svg').count() === 1, m.id); } assert.ok(await fits(page), m.id); await page.keyboard.press('Escape');
  }
  for (const id of LABS) { await openLab(page, id); assert.ok(await fits(page), id); assert.equal(await page.locator('.lab-meter').isVisible(), false); } await done(page);
});
test('the gates open with their drawing or bench and pass; the fault gate\'s numbers can be read off its bench', async () => {
  for (const m of mine) {
    const page = await openPage({ width: 320, state: phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' }, T0 + 9e9) }); await openMod(page, m.id); assert.equal(await page.locator('#sheetBody .fig svg').count(), m.gate.diagram ? 1 : 0); assert.ok(await fits(page), m.id);
    if (m.gate.workspace === 'cctv-bench') { await put(page, 'at:camera'); assert.match(await words(page), /There is a picture.*11\.2 V/); await put(page, 'dark:true'); assert.match(await words(page), /no picture.*9\.6 V/); await put(page, 'at:box'); assert.match(await words(page), /12\.0 V/); }
    await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', m.id); await done(page);
  }
});
