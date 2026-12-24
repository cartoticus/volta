/* The breadboard on screen: in its labs and in the gate that is answered by building. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { T0, mods, openPage, saved, phaseOf, phases, build, gate } from './browser-kit.mjs';

const lesson = mods.find(m => m.id === 'volta.build.schematic-to-board');
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const openLab = async (page, id) => { await page.evaluate(h => { location.hash = h; }, `labs/${id}`); await page.waitForSelector('.lab'); };
const probe = async (page, red, black) => { for (const [c, h] of [['Red', red], ['Black', black]]) { const b = page.locator('.bb-tray .btn', { hasText: `${c} probe` }); if (await b.getAttribute('aria-pressed') !== 'true') await b.click(); await page.click(`#labBread [data-h="${h}"]`); } };
const step = page => page.locator('#labStep').textContent(), ask = page => page.locator('.bb-ask').textContent();
const dial = async (page, want) => { for (let i = 0; i < 12; i++) { if ((await page.locator('#labWhy').textContent()).startsWith(want)) return; await page.click('[data-turn="1"]'); } throw new Error(`the dial never reached ${want}`); };

test('lab: find the strips with the meter, then find and fix the mistake', async () => {
  const page = await openPage(); await openLab(page, 'inside-the-breadboard');
  await probe(page, 'b5', 'd5'); assert.match(await step(page), /Step 2 of 5/); assert.match(await page.locator('#labWhy').textContent(), /red on hole b5, black on hole d5/); assert.match(await page.locator('.mm-digits').textContent(), /BEEP/);
  await probe(page, 'e5', 'f5'); assert.match(await step(page), /Step 3 of 5/); await probe(page, '+1', '+14'); assert.match(await step(page), /Step 4 of 5/);
  await page.click('[data-o="Both legs of D1 are in the same row"]'); assert.match(await step(page), /Step 5 of 5/); assert.equal(await page.locator('[data-glow=D1]').getAttribute('opacity'), '0');
  const row = +(await page.locator('.bb-list li', { hasText: 'R1:' }).textContent()).match(/c(\d+)Take/)[1];
  await page.click('[data-lift="part:D1"]'); await page.click('[data-lift="jumper:1"]'); await build(page, '#labBread', { D1: [`d${row}`, `d${row + 3}`] }, [`a${row + 3} -13`]);
  assert.match(await step(page), /Lab complete/); assert.ok(Number(await page.locator('[data-glow=D1]').getAttribute('opacity')) > 0.5); await done(page);
});
test('lab: build from the diagram, check for a short, power up and press the button', async () => {
  const page = await openPage({ width: 320 }); await openLab(page, 'build-from-diagram'); await page.click('[data-o="6"]');
  await page.locator('.bb-tray .btn', { hasText: 'Q1' }).click(); assert.match(await ask(page), /Q1's base/); await page.click('[data-h=d7]'); assert.match(await ask(page), /Q1's collector/); await page.click('[data-h=d7]'); assert.match(await page.locator('#labSay').textContent(), /one leg/, 'a hole takes one leg');
  await page.locator('.bb-tray .btn', { hasText: 'R1' }).click(); assert.equal(await page.locator('.bb-tray .btn', { hasText: 'Q1' }).count(), 1, 'a half-placed part goes back to the tray'); await page.locator('.bb-tray .btn', { hasText: 'R1' }).click();
  await build(page, '#labBread', { S2: ['b1', 'b3'], R1: ['c3', 'c7'], R2: ['h1', 'h5'], D1: ['i5', 'i8'], Q1: ['d7', 'd9', 'd11'] }, ['+1 a1', 'e1 f1', 'f8 e9']); assert.match(await step(page), /Step 2 of 5/);
  await build(page, '#labBread', {}, ['a11 -11']); assert.match(await step(page), /Step 3 of 5/); await probe(page, '+5', '-5'); assert.match(await step(page), /Step 4 of 5/);
  await page.click('#labClear'); await page.click('#labSwitch'); await page.click('[data-press=S2]'); assert.match(await step(page), /Step 5 of 5/); assert.match(await page.locator('[data-press=S2]').textContent(), /Let go/); assert.ok(Number(await page.locator('[data-glow=D1]').getAttribute('opacity')) > 0.5);
  await page.click('[data-press=S2]'); await dial(page, 'DC volts'); assert.equal(await page.locator('.short-note').count(), 0, 'turning the dial past mA does not blow the fuse'); await probe(page, 'a9', 'b11'); assert.match(await step(page), /Lab complete/); await done(page);
});
test('lab: a short on the breadboard shows its jumper, the cause and the way back', async () => {
  const page = await openPage(); await openLab(page, 'build-from-diagram'); await build(page, '#labBread', {}, ['+3 -3']); await page.click('#labSwitch');
  assert.match(await page.locator('#shortPack').textContent(), /jumper from \+3 to −3/); assert.equal(await page.locator('.bb-jumper.short').count(), 1); assert.ok(await page.locator('#labTrip').isDisabled());
  await page.click('[data-lift="jumper:0"]'); await page.click('#labTrip'); assert.equal(await page.locator('.short-note').count(), 0); await done(page);
});
test('breadboard: the whole job can be done from the keyboard, with arrow keys or by typing holes', async () => {
  const page = await openPage(); await openLab(page, 'build-from-diagram'); const key = async (sel, k = 'Enter') => { await page.locator(sel).focus(); await page.keyboard.press(k); };
  await page.locator('.bb-tray .btn', { hasText: 'R1' }).focus(); await page.keyboard.press('Enter'); await key('[data-h=a1]'); for (const k of ['ArrowDown', 'ArrowDown', 'ArrowRight']) await page.keyboard.press(k);
  assert.equal(await page.evaluate(() => document.activeElement.dataset.h), 'b3'); await page.keyboard.press('Enter'); assert.match(await page.locator('.bb-list').textContent(), /R1: a1, b3/); assert.equal(await page.evaluate(() => document.activeElement.dataset.h), 'b3', 'focus stays on the hole');
  assert.match(await page.locator('[data-h=b3]').getAttribute('aria-label'), /Hole b3, R1's second leg/); assert.equal(await page.locator('.bb-hit[tabindex="0"]').count(), 1);
  await page.locator('.bb-tray .btn', { hasText: 'Jumper' }).focus(); await page.keyboard.press('Enter'); for (const h of [' + 2', 'E9']) { await page.fill('.bb-type input', h); await page.keyboard.press('Enter'); } assert.match(await page.locator('.bb-list').textContent(), /Jumper: \+2 to e9/);
  await page.fill('.bb-type input', 'z9'); await page.keyboard.press('Enter'); assert.match(await page.locator('#labSay').textContent(), /no hole "z9"/);
  await page.locator('[data-lift="part:R1"]').focus(); await page.keyboard.press('Enter'); assert.doesNotMatch(await page.locator('.bb-list').textContent(), /R1:/); await done(page);
});
test('build gate: refused until every part is placed, says which joint was wrong only after a pass, and passes a right build', async () => {
  const page = await openPage({ state: phases({ [lesson.id]: 'PHASE_2_GATE' }, T0) }); await page.click('[data-view=home]'); await page.click(`.trace [data-status="${lesson.id}"]`); await page.click('#stGo');
  await build(page, '#gateBread', { R1: ['b1', 'b5'] }); await page.click('[data-c="4"]'); await page.click('#submit'); assert.match(await page.locator('#why').textContent(), /every part on the board/); assert.equal((await saved(page)).log?.length || 0, 0, 'nothing recorded');
  assert.equal(await page.locator('.bb-tray .btn', { hasText: 'probe' }).count(), 0, 'no meter in the gate'); await page.click('[data-lift="part:R1"]');
  await gate(page, lesson, false); assert.match(await page.locator('#sheetBody').textContent(), /4 of 5 right/); assert.doesNotMatch(await page.locator('#sheetBody').textContent(), /Not all joined/);
  await page.click('#next'); assert.equal(await page.locator('.bb-list li').first().textContent(), 'Nothing yet.', 'a fresh board'); await gate(page, lesson, true); assert.match(await page.locator('#sheetBody').textContent(), /You passed/); assert.equal(await phaseOf(page, lesson.id), 'PHASE_3_SYNTHESIS'); await done(page);
});
