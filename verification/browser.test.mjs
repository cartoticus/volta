/* Drives the real page. Time is moved with Playwright's clock, so the 24-hour wait is tested, not skipped. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, mods, HOUR, DAY, T0, openPage, saved, phaseOf, phases, answer, gate, openStat, openMod, toLesson, benchRead } from './browser-kit.mjs';

for (const m of mods) test(`full loop: ${m.content.title}`, async () => {
  const page = await openPage({ state: phases(Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE']))) });
  await openMod(page, m.id);
  await page.locator('.choice').first().click(); await page.click('#toLesson');
  await page.click('#toGate');
  await gate(page, m, false);
  assert.equal(await phaseOf(page, m.id), 'PHASE_2_GATE', 'a wrong answer stays at the gate');
  await page.click('#next'); await gate(page, m, true);
  assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS', 'a right answer passes');
  await page.click('#next'); await page.click('#didIt');
  assert.equal(await phaseOf(page, m.id), 'CONSOLIDATION_PENDING');
  await page.click('#closeSheet');
  await page.clock.fastForward(23 * HOUR); await openMod(page, m.id);
  assert.equal(await phaseOf(page, m.id), 'CONSOLIDATION_PENDING', '23 hours is not enough');
  await page.click('#closeSheet'); await page.clock.fastForward(2 * HOUR);
  const tiers = new Set();
  for (let n = 0; n < 9 && await phaseOf(page, m.id) !== 'MASTERED'; n++) {
    await openMod(page, m.id);
    const prompt = await page.locator('.ask').textContent(), drill = m.drills.find(d => d.prompt === prompt);
    assert.ok(drill, 'a review is on screen'); tiers.add(drill.interval_tier);
    await answer(page, drill, true); await page.click('#submit'); await page.waitForSelector('#reread'); await page.click('#closeSheet');
    const card = (await saved(page)).cards[m.id];
    await page.clock.fastForward(Date.parse(card.due) - await page.evaluate(() => Date.now()) + 1000);
  }
  assert.equal(await phaseOf(page, m.id), 'MASTERED');
  assert.ok(tiers.has('RECOGNITION') && tiers.size >= 2, [...tiers].join());
  assert.deepEqual(page.errors, []); await page.context().close();
});

const withLab = mods.filter(m => /^volta\.(ee|build|repair|ac|cctv|mech|service)\.|^volta\.master\.(three-phase|overcurrent|service|bonding|lockout|motor-control|transfer)$/.test(m.id));   // the car lessons use the bench, not a lab, and seven master electrician lessons have one
const ohm = mods.find(m => m.id.endsWith('ohms-law')), atGate = m => phases({ ...Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE'])), [m.id]: 'PHASE_2_GATE' });
test('skill gate: a hint or a slow answer cannot clear it, even after closing and reopening', async () => {
  let page = await openPage({ state: atGate(ohm) });
  await openMod(page, ohm.id); await page.click('#hint'); await page.click('#closeSheet'); await openMod(page, ohm.id);
  assert.equal(await page.locator('#hints .note').count(), 1, 'the hint is still on record');
  await gate(page, ohm, true);
  assert.equal(await phaseOf(page, ohm.id), 'PHASE_2_GATE'); assert.match(await page.locator('.note.bad').textContent(), /used a hint/);
  await page.click('#next'); await page.click('#closeSheet'); await page.clock.fastForward(6 * 60e3); await openMod(page, ohm.id);
  await gate(page, ohm, true);
  assert.equal(await phaseOf(page, ohm.id), 'PHASE_2_GATE'); assert.match(await page.locator('.note.bad').textContent(), /took/);
  await page.click('#next'); await gate(page, ohm, true);
  assert.equal(await phaseOf(page, ohm.id), 'PHASE_3_SYNTHESIS'); await page.context().close();
});
test('unfinished or unreadable answers are refused and cost nothing', async () => {
  const page = await openPage({ state: atGate(ohm) }); await openMod(page, ohm.id);
  await page.click('[data-c="3"]'); await page.click('#submit'); assert.match(await page.locator('#why').textContent(), /blank/);
  await page.click('#closeSheet'); await openMod(page, ohm.id); await answer(page, ohm.gate, true); await page.click('#submit'); assert.match(await page.locator('#why').textContent(), /sure|confidence/i);
  await page.click('[data-c="3"]'); await page.locator('#answer [data-i="0"]').fill('fifty'); await page.click('#submit');
  assert.match(await page.locator('#why').textContent(), /number/);
  const s = await saved(page); assert.equal(s.fsm[ohm.id].cumulative_attempts, 0); assert.equal(s.log.length, 0); await page.context().close();
});
test('three misses send the learner back to the lesson, and overconfidence is named', async () => {
  const m = mods[0], page = await openPage({ state: atGate(m) }); await openMod(page, m.id);
  for (let i = 0; i < 3; i++) { await gate(page, m, false, 5); assert.match(await page.locator('#sheetBody').textContent(), /did not hold up/); if (i < 2) await page.click('#next'); }
  assert.equal(await phaseOf(page, m.id), 'PHASE_1_CHUNK'); await page.context().close();
});
test('a slipped review returns to the gate, then to the queue a day later', async () => {
  const m = mods[0], page = await openPage({ state: phases({ [m.id]: 'PHASE_4_SPACED_QUEUE' }, T0 - HOUR) });
  await openMod(page, m.id); await answer(page, m.drills[0], false); await page.click('#submit'); await page.click('#next');
  assert.equal(await phaseOf(page, m.id), 'NEEDS_RECALIBRATION');
  await page.click('#closeSheet'); await page.clock.fastForward(3 * DAY); await openMod(page, m.id);   // retaken days later, still due a day after the retake
  await gate(page, m, true); assert.equal(await phaseOf(page, m.id), 'PHASE_4_SPACED_QUEUE');
  const due = Date.parse((await saved(page)).cards[m.id].due) - await page.evaluate(() => Date.now()); assert.ok(due > 0.9 * DAY && due < 1.1 * DAY); await page.context().close();
});
/* In six parts, so that they can run side by side: --test-name-pattern "set questions, part 1" */
for (let part = 1; part <= 6; part++) test(`set questions, part ${part}: right and wrong picks are both shown, in the review result and in the attempts table`, async () => {
  const drills = mods.flatMap(m => m.drills.filter(d => d.validation_payload.correct_set).map(d => [m, d])); assert.equal(drills.length, 84);
  for (const [m, d] of drills.filter((_, i) => i % 6 === part - 1)) {
    const { correct_set: good, distractors: bad } = d.validation_payload, n = good.length;
    for (const [picks, want] of [[[...good.slice(1), bad[0]], `${n - 1} of ${n} right, and 1 wrong pick.`], [[...good, ...bad], `${n} of ${n} right, and ${bad.length} wrong picks.`], [good, `${n} of ${n} right.`]]) {
      const st = phases({ [m.id]: 'PHASE_4_SPACED_QUEUE' }, T0 - HOUR); st.fsm[m.id].interval_days = 10;
      const page = await openPage({ state: st }); await openMod(page, m.id); assert.equal(await page.locator('.ask').textContent(), d.prompt);
      for (const it of picks) await page.locator('#answer label.check', { has: page.getByText(it, { exact: true }) }).locator('input').check();
      await page.click('#submit'); await page.waitForSelector('#reread');
      assert.ok((await page.locator('#sheetBody .note').textContent()).includes(want), `${d.id}: ${want}`);
      await page.click('#closeSheet'); await page.click('[data-view=progress]');
      assert.equal(await page.locator('.log tbody td').nth(1).textContent(), want.replace(' right', '').slice(0, -1)); await page.context().close();
    }
  }
});
test('progress saved by 0.5.0 loads unchanged, old attempts read as before, and the open gate carries on', async () => {
  const old = JSON.parse(readFileSync(join(ROOT, 'verification/state-0.5.0.json'))), now = Date.parse(old.saved_at);
  assert.equal(new Set(Object.values(old.state.fsm).map(f => f.state)).size, 5, 'the save covers five different phases');
  const page = await openPage({ state: old.state, now, theory: false });
  assert.deepEqual(await saved(page), old.state);
  await page.click('[data-view=progress]'); const set = old.state.log.findIndex(e => /\.set$/.test(e.site) && e.raw_accuracy < 1), shown = old.state.log.filter(e => e.computed_q !== undefined).slice(-15).reverse();
  assert.equal(await page.locator('.log tbody tr').nth(shown.indexOf(old.state.log[set])).locator('td').nth(1).textContent(), '2 of 3');
  const m = mods.find(x => x.id === 'volta.ee.series-parallel'); await openMod(page, m.id); assert.equal(await page.locator('#hints .note').count(), 1);
  await gate(page, m, true); assert.match(await page.locator('.note.bad').textContent(), /used a hint/); await page.click('#next'); await gate(page, m, true);
  assert.equal(await phaseOf(page, m.id), 'PHASE_3_SYNTHESIS'); assert.deepEqual((await saved(page)).log.slice(0, old.state.log.length), old.state.log);
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('late reviews pause new modules but never reading', async () => {
  const page = await openPage({ state: phases({ [mods[0].id]: 'PHASE_4_SPACED_QUEUE' }, T0 - 3 * DAY) });
  await openStat(page, mods[1].id); assert.match(await page.locator('.next-step').textContent(), /paused/); assert.match(await page.locator('#stGo').textContent(), /^Review /);
  await toLesson(page, page.locator('#reread')); assert.ok(await page.locator('.read h3').count() > 3); await page.context().close();
});
test('locked modules cannot be started but every lesson can be read', async () => {
  const page = await openPage(); await page.click('[data-view=modules]');
  assert.equal(await page.locator('[data-status]').count(), mods.length); assert.equal(await page.locator('[data-read]').count(), mods.length);
  for (let i = 0; i < mods.length; i++) { await toLesson(page, page.locator('[data-read]').nth(i)); assert.ok(await page.locator('.read p').count() >= 5); await page.keyboard.press('Escape'); }
  assert.deepEqual((await saved(page)).fsm, {}); assert.deepEqual(page.errors, []); await page.context().close();
});
test('bench: the fault can be found with taps, and with the keyboard', async () => {
  const m = mods.find(x => x.id.endsWith('fault-finding')), page = await openPage({ state: atGate(m) }); await openMod(page, m.id);
  const lcd = benchRead(page);
  await page.click('[data-power="1"]'); await page.click('[data-tp="3"] .hit'); await page.click('[data-tp="4"] .hit'); assert.match(await lcd(), /12\.00 V/);
  await page.locator('[data-tp="4"]').focus(); await page.keyboard.press('Enter'); await page.locator('[data-tp="5"]').focus(); await page.keyboard.press(' '); assert.match(await lcd(), /0\.00 V/);
  assert.equal(await page.locator('#gateBench [data-help], #gateBench dialog').count(), 0, 'a gate does not explain the settings');
  await page.click('#gateBench [data-turn="1"]'); assert.match(await lcd(), /POWER ON/); await page.click('#gateBench [data-turn="-1"]'); await page.click('#gateBench [data-turn="-1"]'); assert.match(await lcd(), /meter is off/);
  await page.click('#gateBench [data-turn="1"]'); await page.click('#gateBench [data-turn="1"]');
  await page.click('[data-power="0"]'); assert.match(await lcd(), /0\.0 Ω/);
  await page.selectOption('[data-probe=red]', '3'); await page.selectOption('[data-probe=black]', '4'); assert.match(await lcd(), /470\.0 Ω/); await page.context().close();
});
test('Ohm\'s law drill and decoder respond', async () => {
  const page = await openPage(); await page.click('[data-view=bench]');
  await page.fill('#tOhm input', '0.0001'); await page.click('#tOhm form button'); assert.match(await page.locator('#tOhm .note').textContent(), /=/);
  await page.fill('#bForm input', '4.7k'); await page.click('#bForm button'); assert.match(await page.locator('#bOut').textContent(), /4\.7 kΩ ±5%/);
  await page.fill('#bForm input', '12345'); await page.click('#bForm button'); assert.match(await page.locator('#bMsg').textContent(), /12 kΩ/);
  await page.click('[data-view=glossary]'); await page.fill('#gQ', 'ohm'); assert.match(await page.locator('.gl h3').first().textContent(), /^Ohm/);
  assert.deepEqual(page.errors, []); await page.context().close();
});

/* ---- labs: worked through the real controls ---- */
const openLab = async (page, id) => { await page.click('[data-view=bench]'); await page.click(`.labs [data-lab="${id}"]`); await page.waitForSelector('.lab'); };
const tapT = (page, t) => page.click(`[data-t="${t}"] .hit`);
const wireUp = async (page, ...list) => { await page.click('[data-tool=wire]'); for (const w of list) for (const t of w.split(' ')) await tapT(page, t); };
/* Turns the dial from its right side until it reaches the setting. In labs that use only a few settings, it goes there from the symbol's window. */
const DIAL_ID = { volts: 'dcv', amps: 'ma' };
const setDial = async (page, mode) => {
  const id = DIAL_ID[mode] || mode; if (await page.locator('.mm-mark[data-dim]').count() && await page.locator('.meter-box').getAttribute('data-on') !== id) { await page.click(`[data-help=${id}]`); await page.click('[data-pop-do]'); }
  for (let i = 0; i < 12 && await page.locator('.meter-box').getAttribute('data-on') !== (DIAL_ID[mode] || mode); i++) await page.click('[data-turn="1"]');
  assert.equal(await page.locator('.meter-box').getAttribute('data-on'), DIAL_ID[mode] || mode);
};
const probes = async (page, mode, red, black) => { await setDial(page, mode); await page.click('[data-tool=red]'); await tapT(page, red); await page.click('[data-tool=black]'); await tapT(page, black); };
const unwire = async (page, name) => { const d = page.locator('.lab-more').nth(1); if (!await d.evaluate(e => e.open)) await d.locator('summary').click(); await d.locator('li', { hasText: name }).getByRole('button').click(); };
const lcdOf = async page => `${await page.locator('#labWhy').textContent()} | ${await page.locator('.mm-digits').textContent()}`;
const stepNow = page => page.locator('#labStep .phase').textContent();

test('lab: light a lamp from start to finish, and the finish is remembered as practice only', async () => {
  const page = await openPage(); await openLab(page, 'light-a-lamp');
  assert.match(await page.locator('.ai-notice').textContent(), /AI only/); assert.ok(await page.locator('.sources a').count() >= 2);
  await wireUp(page, 'BAT1.a S1.a', 'S1.b L1.a', 'L1.b BAT1.b'); assert.match(await stepNow(page), /1 of 4/, 'wired but not switched on');
  await page.click('#labSwitch'); assert.match(await stepNow(page), /2 of 4/); await page.click('[data-tool=red]'); assert.ok(Number(await page.locator('[data-glow=L1]').getAttribute('opacity')) > 0.5);
  await probes(page, 'volts', 'L1.a', 'L1.b'); assert.match(await lcdOf(page), /9\.00 V|8\.99 V/);
  await page.click('#labSwitch'); await probes(page, 'volts', 'S1.a', 'S1.b');
  await page.click('[data-o="9 V"]'); assert.match(await page.locator('#labOut').textContent(), /Not that one/);
  await page.click('#labLesson'); await page.waitForSelector('.sheet'); await page.keyboard.press('Escape');
  assert.equal(await page.locator('.lab-wire').count(), 3, 'reading the lesson keeps the board'); assert.match(await stepNow(page), /4 of 4/);
  await page.click('[data-o="0 V"]'); assert.match(await page.locator('#labStep').textContent(), /Lab complete/);
  assert.deepEqual((await saved(page)).fsm, {}, 'no module credit');
  await page.click('#labNext'); assert.match(await page.locator('h1').textContent(), /Prove it dead/); assert.match(page.url(), /#labs\/prove-it-dead/);
  await page.click('#labBack'); assert.match(await page.locator('.labs .mod').first().textContent(), /Practiced/);
  await page.click('[data-view=progress]'); await page.click('#reset'); await page.click('#reset'); await page.click('[data-view=bench]');
  assert.doesNotMatch(await page.locator('.labs').textContent(), /Practiced/); assert.deepEqual(page.errors, []); await page.context().close();
});
test('lab: prove it dead, with a capacitor that drains in real time', async () => {
  const page = await openPage(); await openLab(page, 'prove-it-dead');
  await probes(page, 'volts', 'BAT1.a', 'BAT1.b'); await page.click('#labSwitch'); await unwire(page, 'BAT1 plus to S1 left'); assert.match(await stepNow(page), /3 of 5/);
  await probes(page, 'volts', 'C1.a', 'C1.b'); const v = async () => parseFloat((await lcdOf(page)).match(/(-?[\d.]+) V$/)[1]), first = await v(); assert.ok(first > 3, `still charged: ${first}`);
  await setDial(page, 'ohms'); assert.match(await lcdOf(page), /POWER ON/); await setDial(page, 'volts');
  await page.clock.runFor(3000); assert.ok(await v() < first); assert.match(await stepNow(page), /3 of 5/);
  await page.clock.runFor(20000); assert.match(await stepNow(page), /4 of 5/);
  await probes(page, 'volts', 'BAT1.a', 'BAT1.b'); await probes(page, 'ohms', 'R1.a', 'R1.b'); assert.match(await page.locator('#labStep').textContent(), /Lab complete/);
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('lab: mistakes have consequences you can undo', async () => {
  const page = await openPage(); await openLab(page, 'light-an-led');
  await page.fill('#labStep input', 'lots'); await page.click('#labStep form button'); assert.match(await page.locator('#labOut').textContent(), /Type a number/);
  await page.fill('#labStep input', '100'); await page.click('#labStep form button'); assert.match(await page.locator('#labOut').textContent(), /Not quite/);
  await page.click('#labStep form button'); assert.match(await page.locator('#labOut').textContent(), /467/, 'the second miss shows the working');
  await page.fill('#labStep input', '0.467k'); await page.click('#labStep form button'); assert.match(await stepNow(page), /2 of 5/);
  await wireUp(page, 'BAT1.a S1.a', 'S1.b R1.a', 'R1.b D1.a', 'D1.b BAT1.b'); await page.click('#labSwitch');
  assert.match(await page.locator('#labSay').textContent(), /burned out/);
  await page.click('[data-swap=D1]'); assert.match(await page.locator('#labSay').textContent(), /Open the switch/);
  await page.click('#labSwitch'); await page.click('[data-swap=D1]'); assert.equal(await page.locator('[data-swap=D1]').count(), 0);
  await wireUp(page, 'BAT1.a BAT1.b'); assert.match(await page.locator('#labShort').textContent(), /Short circuit/);
  await wireUp(page, 'BAT1.b BAT1.a'); assert.equal(await page.locator('.lab-wire').count(), 4, 'the same two terminals again removes the wire');
  await page.getByRole('button', { name: 'Undo' }).click(); assert.equal(await page.locator('.lab-wire').count(), 5); await unwire(page, 'BAT1 plus to BAT1 minus');
  await page.click('#labTrip'); await probes(page, 'amps', 'BAT1.a', 'BAT1.b'); assert.match(await lcdOf(page), /FUSE/);
  await page.click('#labClear'); await page.click('#labFuse'); assert.match(await lcdOf(page), /- - -/); assert.deepEqual(page.errors, []); await page.context().close();
});
test('lab: a circuit can be wired and measured with the keyboard alone', async () => {
  const page = await openPage(); await openLab(page, 'light-a-lamp');
  const key = async (sel, k = 'Enter') => { await page.locator(sel).focus(); await page.keyboard.press(k); };
  for (const t of ['BAT1.a', 'S1.a', 'S1.b', 'L1.a', 'L1.b', 'BAT1.b']) await key(`[data-t="${t}"]`, t.endsWith('a') ? 'Enter' : ' ');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.t), 'BAT1.b', 'focus stays where the learner is');
  assert.match(await page.locator('[data-t="S1.a"]').getAttribute('aria-label'), /S1 left, wired to BAT1 plus/);
  await key('#labSwitch'); await key('[data-tool=red]'); await key('[data-t="L1.a"]'); await key('[data-t="L1.b"]');
  assert.match(await stepNow(page), /3 of 4/); await page.clock.runFor(1000); assert.match(await page.locator('#live').textContent(), /V\. L1 is lit/); await page.context().close();
});
test('labs follow the field switch, open from their lesson, and a bad address falls back to the bench', async () => {
  const page = await openPage(); await page.click('[data-view=bench]'); const all = await page.locator('.labs .mod').count(); assert.equal(all, withLab.length + 3);
  await page.click('[data-focus=automotive]'); assert.equal(await page.locator('.labs [data-lab=odd-one-out]').count(), 0); assert.equal(await page.locator('.labs .mod').count(), all - 1 - 7 - mods.filter(m => /^volta\.(build|repair|ac|cctv|mech)\./.test(m.id)).length);
  await page.click('[data-focus=all]'); await page.click('[data-view=modules]'); assert.equal(await page.locator('[data-lab]').count(), withLab.length);
  await page.click('[data-lab=odd-one-out]'); assert.match(await page.locator('h1').textContent(), /resistor that lies/);
  await page.reload(); await page.waitForSelector('.lab'); await page.evaluate(() => { location.hash = 'labs/nothing'; }); await page.waitForSelector('.labs');
  assert.deepEqual(page.errors, []); await page.context().close();
});

const jack = (page, j) => page.click(`[data-jack="${j}"]`);
test('meter guide: every setting links to its source and to its own station, and only AC carries the voltage warning', async () => {
  const data = JSON.parse(readFileSync(join(ROOT, 'data/meter.json'))), page = await openPage();
  await page.click('[data-view=bench]'); await page.click('[data-meter]'); await page.waitForSelector('.setting');
  assert.match(await page.locator('.ai-notice').textContent(), /AI only/); assert.equal(await page.locator('.meter-guide .danger').count(), 1);
  for (const s of data.settings) {
    const card = page.locator(`#set-${s.id}`); assert.deepEqual(await card.locator('.sources a').evaluateAll(a => a.map(x => x.getAttribute('href'))), s.src.map(l => l.url));
    await card.locator('[data-go]').click(); await page.waitForSelector('.lab');
    assert.match(page.url(), new RegExp(`#labs/${s.lab}/${s.id}$`)); assert.equal(await page.locator('.lab .danger').count(), s.theory ? 1 : 0); assert.equal(await page.locator('.lab-real').count(), s.theory ? 0 : 1);
    assert.match(await page.locator('#labJump option:checked').textContent(), new RegExp(s.theory ? '.' : s.name.split(/[ ,(]/)[0])); await page.click('#labGuide'); await page.waitForSelector('.setting');
    assert.match(page.url(), new RegExp(`#meter/${s.id}$`)); await page.clock.runFor(50); assert.equal(await page.evaluate(() => document.activeElement.id), `set-${s.id}`);
  }
  await page.reload(); await page.waitForSelector('.setting'); assert.deepEqual(page.errors, []); await page.context().close();
});
test('meter dial: the side pressed decides which way it turns, by tap, by key and at both ends', async () => {
  const page = await openPage(); await openLab(page, 'every-setting'); const box = page.locator('.meter-box'), on = () => box.getAttribute('data-on');
  const angle = () => page.locator('.mm-dial').evaluate(g => parseFloat(g.style.transform.slice(7))), b = await box.boundingBox();
  const press = side => page.locator('.meter-box').click({ position: { x: b.width * (side === 'left' ? 0.3 : 0.7), y: b.height * 0.51 } }), start = await angle();
  assert.equal(await on(), 'off'); await press('right'); assert.equal(await on(), 'dcv'); assert.ok(await angle() > start, 'right is clockwise');
  await press('left'); assert.equal(await on(), 'off'); assert.equal(await angle(), start);
  await press('left'); assert.equal(await on(), 'a10'); assert.ok(await angle() < start, 'left of the first setting keeps turning left');
  await page.keyboard.press('ArrowRight'); assert.equal(await on(), 'off'); await page.keyboard.press('ArrowRight'); assert.equal(await on(), 'dcv');
  assert.match(await page.locator('[data-turn="1"]').getAttribute('aria-label'), /right, to DC mV/); assert.match(await page.locator('.mm').getAttribute('aria-label'), /dial is on DC volts/);
  const red = () => page.locator('.mm-lead.red').evaluate(g => g.style.transform), before = await red(); await jack(page, 'mA'); assert.notEqual(await red(), before); assert.equal(await page.locator('[data-jack=mA]').getAttribute('aria-pressed'), 'true');
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('meter dial: each symbol opens what it is, when to use it and why, and does not turn the dial', async () => {
  const data = JSON.parse(readFileSync(join(ROOT, 'data/meter.json'))), page = await openPage(), pop = page.locator('.mm-pop'), on = () => page.locator('.meter-box').getAttribute('data-on');
  for (const [lab, all] of [['every-setting', [{ id: 'off', ...data.off }, ...data.settings.filter(s => !s.theory)]], ['ac-settings', [...data.settings.filter(s => s.theory), data.settings.find(s => s.id === 'dcv')]]]) {
    await openLab(page, lab); const was = await on(); assert.equal(await page.locator('[data-help]').count(), all.length);
    for (const s of all) {
      await page.click(`[data-help=${s.id}]`); const text = await pop.textContent(); for (const part of [s.name, s.what, s.why, s.watch, ...s.uses]) assert.ok(text.includes(part), `${s.id}: ${part}`);
      assert.equal(await pop.locator('.danger').count(), s.theory ? 1 : 0, s.id); assert.equal(/When electricians use it/.test(text), !!s.theory, s.id); assert.equal(await pop.locator('.sources a').count(), s.src?.length || 0);
      await page.keyboard.press('Escape'); assert.equal(await pop.isVisible(), false); assert.equal(await on(), was); assert.equal(await page.evaluate(() => document.activeElement.dataset.help), s.id);
    }
  }
  await page.click('[data-help=hz]'); await page.click('[data-pop-do]'); assert.equal(await on(), 'hz'); await page.click('[data-help=hz]'); assert.equal(await page.locator('[data-pop-do]').count(), 0);
  await page.mouse.click(4, 4); assert.equal(await pop.isVisible(), false, 'a press outside closes it');
  await page.evaluate(() => { location.hash = 'meter'; }); await page.waitForSelector('.setting'); await page.click('[data-help=cont]'); assert.match(await pop.textContent(), /beeps/); await page.click('[data-pop-do]');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'set-cont'); assert.deepEqual(page.errors, []); await page.context().close();
});
test('every lab that measures has the realistic meter, and its dial stops only at the settings that lab uses', async () => {
  const page = await openPage(), box = page.locator('.meter-box'), on = () => box.getAttribute('data-on'), angle = () => page.locator('.mm-dial').evaluate(g => parseFloat(g.style.transform.slice(7)));
  const round = async () => { const start = await on(), seen = [start]; for (let i = 0; i < 12; i++) { await page.click('[data-turn="1"]'); if (await on() === start) break; seen.push(await on()); } return seen.sort().join(); };
  await page.click('[data-view=bench]'); const ids = await page.locator('.labs [data-lab]').evaluateAll(b => b.map(x => x.dataset.lab)); assert.equal(ids.length, withLab.length + 3);
  const want = { 'every-setting': 'a10,cap,cont,dcv,diode,ma,mv,off,ohms,temp,ua', 'ac-settings': 'acv,clamp,dcv,hz,ncv', 'hidden-resistor': 'dcv,ma,off', 'odd-one-out': 'off,ohms', 'inside-the-breadboard': 'cont,dcv,ma,off,ohms', 'build-from-diagram': 'cont,dcv,ma,off,ohms', 'crack-and-bridge': 'cont,dcv,ma,off,ohms', 'in-place-or-out': 'cont,dcv,diode,ma,off,ohms', 'dead-board': 'cont,dcv,diode,ma,off,ohms' };
  for (const id of ids) { await openLab(page, id); if (['solder-a-joint', 'read-a-wave', 'three-wires', 'what-trips', 'inside-an-adapter', 'which-system', 'load-breaker-wire', 'open-neutral', 'fault-path', 'lockout-sequence', 'starter-fault', 'transfer-backfeed', 'place-a-camera', 'cable-and-plugs', 'power-the-far-camera', 'no-picture', 'weigh-it', 'draw-the-forces', 'balance-the-beam', 'trade-force', 'stretch-a-bar', 'pick-the-material', 'tighten-a-joint', 'accept-or-reject', 'lift-a-car', 'change-the-oil', 'replace-the-belt', 'change-a-wheel', 'set-the-pressures', 'bleed-a-brake', 'replace-brake-pads', 'test-the-booster', 'find-the-speed-sensor', 'turn-an-engine', 'replace-a-timing-belt', 'measure-oil-pressure', 'find-a-coolant-leak', 'measure-compression', 'track-a-misfire', 'find-a-vacuum-leak', 'find-a-boost-leak', 'judge-a-converter', 'ready-for-inspection', 'through-a-converter', 'planetary-gearset', 'check-sealed-fluid', 'replace-a-clutch', 'replace-a-drive-axle', 'all-wheel-drive-binds', 'replace-a-strut', 'replace-a-tie-rod-end', 'align-four-wheels', 'balance-a-wheel', 'test-the-charging', 'replace-a-battery', 'fast-turn-signal', 'silent-window', 'catch-a-dropout', 'read-ac-pressures', 'warm-on-one-side', 'service-refrigerant', 'follow-diesel-fuel', 'find-a-glow-plug', 'clean-a-soot-filter', 'diesel-no-start'].includes(id)) { assert.equal(await page.locator('.lab-meter').isVisible(), false, 'nothing to measure'); continue; } assert.equal(await page.locator('.bench .mm').count(), 1, id); assert.equal(await page.locator('.lcd, [data-mode]').count(), 0, id); assert.equal(await round(), want[id] || 'dcv,ma,off,ohms', id); }
  await openLab(page, 'three-measurements'); await setDial(page, 'ohms'); const from = await angle(); await page.click('[data-turn="1"]'); assert.equal(await on(), 'ma'); assert.ok(await angle() > from, 'a skip still turns the way it was pressed');
  assert.match(await page.locator('.mm-lead.red').evaluate(g => g.style.transform), /128px/, 'the red lead follows the dial');
  await page.click('[data-help=temp]'); assert.match(await page.locator('.mm-pop').textContent(), /does not use this setting.*thermocouple/s); assert.equal(await page.locator('[data-pop-do]').count(), 0); await page.keyboard.press('Escape');
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('lab: a short circuit shows an alert with the cause and a way back, whatever caused it', async () => {
  const page = await openPage({ width: 320 }), note = () => page.locator('#shortPack').textContent(), off = () => page.locator('#labTrip').isDisabled(); await openLab(page, 'every-setting');
  await jack(page, '10A'); await probes(page, 'volts', 'BAT1.b', 'BAT1.a');                                     // through the meter
  assert.equal(await page.locator('#labShort').getAttribute('role'), 'alert'); assert.match(await note(), /Short circuit.*Why it happened.*10 A jack.*How to continue.*VΩ jack.*Not fixed yet.*Reset the battery pack.*Carry on with step 1/s); assert.ok(await off()); assert.equal(await page.locator('.short-bolt').count(), 1);
  assert.ok(await page.locator('#shortPack h3').evaluate(h => { const r = h.getBoundingClientRect(); return r.top >= 0 && r.bottom <= innerHeight; }), 'the alert is on the screen');
  await jack(page, 'V'); assert.match(await lcdOf(page), /0\.00 V$/); assert.match(await page.locator('#labWhy').textContent(), /battery pack has shut itself off/); assert.match(await note(), /✓ Fixed/);
  await page.click('#labTrip'); await page.waitForSelector('.lab-ok'); assert.equal(await page.locator('.short-note').count(), 0); assert.match(await stepNow(page), /DC millivolts/);
  await openLab(page, 'light-a-lamp'); await wireUp(page, 'BAT1.a BAT1.b'); assert.match(await note(), /through the wire from BAT1 plus to BAT1 minus/); assert.equal(await page.locator('.short-wire').count(), 1); assert.ok(await off());      // one wire
  await probes(page, 'volts', 'BAT1.a', 'BAT1.b'); assert.match(await lcdOf(page), /shut itself off/); await unwire(page, 'BAT1 plus to BAT1 minus'); await page.click('#labTrip'); assert.match(await lcdOf(page), /9\.00 V/); assert.match(await page.locator('#labSay').textContent(), /back on\. Carry on with step 1/);
  await wireUp(page, 'BAT1.a S1.a', 'S1.b BAT1.b'); assert.equal(await page.locator('.short-note').count(), 0); await page.click('#labSwitch'); assert.match(await note(), /S1, which was closed.*Open S1/s);                                   // a switch and no load
  await page.click('#labSwitch'); assert.match(await note(), /✓ Fixed/); await page.click('#labTrip'); assert.equal(await page.locator('.short-note').count(), 0);
  await openLab(page, 'every-setting'); await jack(page, 'mA'); await probes(page, 'volts', 'BAT1.a', 'BAT1.b'); assert.match(await page.locator('#shortFuse').textContent(), /fuse blew.*mA jack.*Not fixed yet/s); await page.click('#labClear'); await page.click('#labFuse'); assert.equal(await page.locator('.short-note').count(), 0);
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)); assert.deepEqual(page.errors, []); await page.context().close();
});
test('meter pop-up fits a small phone', async () => {
  const page = await openPage({ width: 300, height: 560 }); await openLab(page, 'ac-settings');
  for (const id of ['clamp', 'acv']) {
    await page.click(`[data-help=${id}]`); const b = await page.locator('.mm-pop').boundingBox(); assert.ok(b.x >= 0 && b.x + b.width <= 300 && b.y >= 0 && b.y + b.height <= 560, JSON.stringify(b));
    assert.ok(await page.locator('.mm-pop').evaluate(d => d.scrollWidth <= d.clientWidth)); await page.click('[data-pop-close]');
  }
  await page.context().close();
});
test('lab: every setting on the meter, from the first station to the last', async () => {
  const page = await openPage(); await openLab(page, 'every-setting'); const at = async name => assert.match(await stepNow(page), new RegExp(name));
  const read = async (mode, a, b) => probes(page, mode, a, b), done = [];
  await read('volts', 'BAT1.a', 'BAT1.b'); await at('DC millivolts'); assert.match(await page.locator('.lab-ok').textContent(), /Commonly used for batteries/);
  await read('mv', 'F1.a', 'F1.b'); await at('Resistance'); await read('ohms', 'R1.a', 'R1.b'); await at('Continuity');
  for (const f of ['F1', 'F2']) { await setDial(page, 'cont'); await page.click('[data-tool=red]'); await tapT(page, `${f}.a`); await tapT(page, `${f}.b`); done.push(/BEEP/.test(await lcdOf(page))); }
  assert.equal(done.filter(Boolean).length, 1); await page.click(`[data-o=F${done[0] ? 2 : 1}]`); await at('Diode');
  await read('diode', 'D1.a', 'D1.b'); await read('diode', 'D1.b', 'D1.a'); await at('Capacitance');
  await read('cap', 'C1.a', 'C1.b'); assert.match(await lcdOf(page), /CHARGED/); await wireUp(page, 'C1.a R1.a', 'C1.b R1.b'); await page.clock.runFor(2000); assert.match(await lcdOf(page), /OL/);
  await unwire(page, 'C1 plus to R1 left'); await at('Temperature'); await read('temp', 'TC1.a', 'TC1.b'); await at('Microamps');
  await read('ua', 'R1.b', 'BAT1.b'); assert.match(await lcdOf(page), /LEAD/, 'the red lead is still in the volts jack'); await jack(page, 'mA'); await page.click('#labSwitch'); await at('Milliamps');
  await read('amps', 'R1.b', 'BAT1.b'); await page.click('#labSwitch'); await at('10 A');
  await read('amps', 'M1.b', 'BAT1.b'); await page.click('#labSwitch'); assert.match(await page.locator('#labShort').textContent(), /under 400 mA/, 'the wrong jack blows the fuse');
  await page.click('#labClear'); await page.click('#labFuse'); await jack(page, '10A'); await read('a10', 'M1.b', 'BAT1.b'); await at('Put it away');
  await page.click('#labClear'); await jack(page, 'V'); await setDial(page, 'off');
  for (const o of ['DC millivolts', 'Continuity', 'Resistance', 'DC volts', 'Microamps']) await page.click(`[data-o="${o}"]`);
  assert.match(await page.locator('#labStep').textContent(), /Lab complete/); assert.deepEqual(page.errors, []); await page.context().close();
});
test('lab: jumping to one setting works, and skipped ones come round before the lab counts as done', async () => {
  const page = await openPage(); await openLab(page, 'ac-settings'); assert.equal(await page.locator('[data-tool=wire]').count(), 0);
  await page.selectOption('#labJump', { label: 'Clamp' }); await setDial(page, 'clamp'); await page.click('#labSwitch'); await tapT(page, 'L1.a'); assert.match(await lcdOf(page), /0\.50 A/);
  await page.getByRole('button', { name: 'Second wire' }).click(); await tapT(page, 'L1.b'); assert.match(await lcdOf(page), /0\.00 A/); await page.click('[data-o=Clamp]');
  assert.match(await stepNow(page), /1 of 9: Non-contact/); await setDial(page, 'ncv'); await tapT(page, 'S1.a'); await tapT(page, 'S1.b'); await page.click('[data-o^=No]');
  await probes(page, 'acv', 'OUT1.a', 'OUT1.b'); await setDial(page, 'volts'); assert.match(await page.locator('.lab-ok').textContent(), /can kill/);
  await probes(page, 'hz', 'OUT1.a', 'OUT1.b'); assert.match(await page.locator('#labStep').textContent(), /Lab complete/);
  assert.match(await page.locator('.lab').textContent(), /no real-parts version/); assert.deepEqual(page.errors, []); await page.context().close();
});

for (const width of [300, 320, 360, 390, 1280]) test(`layout holds at ${width}px`, async () => {
  const all = {}; for (const m of mods) all[m.id] = 'PHASE_2_GATE';
  const page = await openPage({ width, state: phases(all) }), bad = [];
  const check = async where => bad.push(...await page.evaluate(w => {
    const W = document.documentElement.clientWidth, o = document.querySelector('#overlay'), root = o.hidden ? document.body : o, out = [];
    if (document.documentElement.scrollWidth > W || o.scrollWidth > o.clientWidth) out.push(`${w}: scrolls sideways`);
    for (const e of root.querySelectorAll('button,select,input,textarea,p,h1,h2,h3,li,svg,.bench-read')) {
      if (e.closest('nav.tabs') || e.closest('.sr') || e.classList.contains('sr') || !e.getClientRects().length) continue;
      const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1) out.push(`${w}: ${e.tagName} ${e.textContent.slice(0, 30)}`);
      if (e.tagName === 'BUTTON' && r.height < 43) out.push(`${w}: small button ${e.textContent}`);
    }
    return out; }, where));
  await page.click('[data-focus=mechanical]'); await check('mechanical'); await page.click('[data-focus=all]');
  for (const v of ['home', 'modules', 'bench', 'glossary', 'progress']) { await page.click(`[data-view=${v}]`); if (v === 'glossary') await page.waitForSelector('.gl'); await check(v); }
  for (const m of mods) { await openMod(page, m.id); await check(m.id + ' gate'); await page.click('#closeSheet'); }
  const labs = await page.click('[data-view=bench]').then(() => page.locator('.labs [data-lab]').evaluateAll(b => b.map(x => x.dataset.lab)));
  for (const id of labs) { await openLab(page, id); await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); if (id !== 'free-build') await page.click('#labHint'); await check('lab ' + id); }
  await page.click('[data-view=bench]'); await page.click('[data-meter]'); await page.waitForSelector('.setting'); await check('meter guide');
  await page.click('[data-view=modules]'); await page.click('[data-tracks]'); await page.evaluate(() => document.querySelectorAll('details').forEach(d => { d.open = true; })); await check('choose your path');
  await page.click('[data-view=modules]'); await page.click('#toRules');
  for (const f of ['electrical', 'mechanical']) { await page.click(`[data-field=${f}]`); await check('rules ' + f); }
  await page.click('[data-view=modules]'); await page.click('#toKit'); await page.waitForSelector('.kit');
  for (const k of ['tools', 'materials']) { await page.click(`[data-kind=${k}]`); await page.evaluate(() => document.querySelectorAll('.kit').forEach(d => { d.open = true; })); await check('kit ' + k); }
  await page.click('[data-view=modules]');
  for (let i = 0; i < mods.length; i++) { await toLesson(page, page.locator('[data-read]').nth(i)); await check(`lesson ${i}`); await page.click('#closeSheet'); }
  assert.deepEqual([...new Set(bad)], []); await page.context().close();
});

test('offline: works after one visit, survives another app clearing the cache, and leaves other caches alone', async () => {
  const page = await openPage({ sw: 'allow', otherCache: 'aegis-v1.8.0' }), ctx = page.context();
  const keys = () => page.evaluate(async () => { const o = {}; for (const k of await caches.keys()) o[k] = (await (await caches.open(k)).keys()).length; return o; });
  const full = async () => { for (let i = 0; i < 50; i++) { const k = await keys(); const n = k[Object.keys(k).find(x => x.startsWith('volta-'))] || 0; if (n >= 32 + mods.length) return true; await new Promise(r => setTimeout(r, 100)); } return false; };
  await page.evaluate(() => navigator.serviceWorker.ready); assert.ok(await full(), 'first visit fills the cache');
  await page.waitForFunction(() => navigator.serviceWorker.controller?.state === 'activated');
  await page.evaluate(async () => { for (const k of await caches.keys()) if (k.startsWith('volta-')) await caches.delete(k); });   // what an AEGIS update does
  await page.reload(); await page.waitForSelector('.today'); assert.ok(await full(), 'the next online visit refills it');
  assert.ok('aegis-v1.8.0' in await keys());
  await ctx.setOffline(true); await page.reload(); await page.waitForSelector('.trace li');
  assert.equal(await page.locator('.trace li').count(), mods.length);
  await page.click('[data-view=glossary]'); await page.waitForSelector('.gl'); assert.deepEqual(page.errors, []); await ctx.close();
});
test('every lesson says it was reviewed by AI only and links to its sources, loudest on safety', async () => {
  const page = await openPage(), reading = JSON.parse(readFileSync(join(ROOT, 'docs/sources-registry.json'))).reading;
  assert.match(await page.locator('footer').textContent(), /reviewed by AI only/);
  await page.click('[data-view=modules]');
  for (const m of mods) {
    await toLesson(page, page.locator(`[data-read="${m.id}"]`));
    const notice = page.locator('.ai-notice'), safety = m.dag_branch === 'ee.safety';
    assert.match(await notice.textContent(), /AI only/, m.id);
    assert.equal(await notice.evaluate(e => !!(e.compareDocumentPosition(document.querySelector('#sheetBody .read')) & 4)), true, 'before the lesson');
    assert.equal(await page.locator('.ai-notice.bad').count(), safety ? 1 : 0);
    assert.deepEqual(await page.locator(`${safety ? '.ai-notice' : '.read.sources'} a`).evaluateAll(a => a.map(x => x.getAttribute('href'))), reading[m.id].links.map(l => l.url), m.id);
    await page.keyboard.press('Escape');
  }
  await openMod(page, mods[0].id); await page.click('#toLesson');
  assert.equal(await page.locator('.ai-notice').count(), 1, 'also on the lesson inside the module'); await page.context().close();
});
test('field switch, automotive: shared basics stay, bench-only topics go, and nothing about credit changes', async () => {
  const color = 'volta.ee.color-code', page = await openPage({ state: phases({ [color]: 'PHASE_4_SPACED_QUEUE' }, T0 - HOUR) });
  const before = (await saved(page)).fsm, automotive = mods.length - 1 - mods.filter(m => /^volta\.(theory|build|repair|ac|cctv|mech|master)\./.test(m.id)).length;      // no color code, no theory, no master electrician theory, no cameras, no mechanics, and no circuit building
  await page.click('[data-focus=automotive]');
  assert.equal(await page.locator(`.trace [data-status="${color}"]`).count(), 0);
  assert.equal(await page.locator('.trace li').count(), automotive);
  assert.match(await page.locator('.today').textContent(), /Resistor Color Code/, 'a review that is due still shows');
  assert.match(await page.locator('.meters').textContent(), /of 56/);
  await page.click('[data-view=modules]'); assert.equal(await page.locator('[data-read]').count(), automotive);
  await page.click('[data-view=bench]'); assert.deepEqual([await page.locator('#tOhm').count(), await page.locator('#tFault').count(), await page.locator('#tBands').count()], [1, 1, 0]);
  await page.click('[data-view=glossary]'); await page.waitForSelector('.gl');
  const has = async (q, name) => { await page.fill('#gQ', q); return (await page.locator('.gl h3').allTextContents()).some(x => x.startsWith(name)); };
  assert.ok(await has('alternator', 'Alternator')); assert.ok(await has("ohm's law", "Ohm's law")); assert.ok(await has('metric prefix', 'Metric prefix'));
  assert.equal(await has('lathe', 'Lathe'), false);
  await page.reload(); await page.waitForSelector('.gl'); assert.equal(await page.locator('[data-focus=automotive]').getAttribute('aria-pressed'), 'true', 'the choice is remembered');
  assert.deepEqual((await saved(page)).fsm, before);
  await page.click('[data-focus=all]'); assert.ok(await has('lathe', 'Lathe') || (await page.selectOption('#gF', ''), await has('lathe', 'Lathe')));
  await page.click('[data-view=home]'); assert.equal(await page.locator('.trace li').count(), mods.length);
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('field switch, mechanical and electrical: each keeps its own and what they share', async () => {
  const page = await openPage(), lessons = async () => { await page.click('[data-view=modules]'); return page.locator('[data-read]').count(); };
  await page.click('[data-focus=mechanical]');
  assert.doesNotMatch(await page.locator('.today').textContent(), /finding a fault/, 'does not promise a hidden lesson');
  assert.match(await page.locator('.today').textContent(), /Start with a push and a pull.*8 modules/s);
  assert.doesNotMatch(await page.locator('#focusNote').textContent(), /not built yet/);
  assert.equal(await lessons(), 11); assert.match(await page.locator('[data-read]').first().textContent(), /Force, Mass and Units/, 'its own lessons come first');
  await page.click('#toRules'); await page.waitForSelector('.rules'); assert.equal(await page.locator('[data-field=mechanical]').getAttribute('aria-pressed'), 'true');
  await page.click('[data-view=bench]'); assert.equal(await page.locator('.tool').count(), 1); assert.equal(await page.locator('.labs [data-lab]').count(), 8 + 3 + 1, 'one for each lesson listed, and the free board');
  const has = async (q, name) => { await page.click('[data-view=glossary]'); await page.waitForSelector('.gl'); await page.fill('#gQ', q); return (await page.locator('.gl h3').allTextContents()).some(x => x.startsWith(name)); };
  assert.deepEqual([await has('lathe', 'Lathe'), await has('voltage', 'Voltage'), await has('metric prefix', 'Metric prefix'), await has('alternator', 'Alternator')], [true, true, true, false]);
  await page.click('[data-focus=electrical]');
  assert.deepEqual([await has('lathe', 'Lathe'), await has('alternator', 'Alternator'), await has('metric prefix', 'Metric prefix')], [false, true, true]);
  assert.equal(await lessons(), mods.length - 8 - 41); assert.deepEqual(page.errors, []); await page.context().close();
});
test('completion percentages: reading and opening earn nothing, proof does, and a slip takes it back', async () => {
  const st = phases({ 'volta.ee.basics': 'MASTERED', 'volta.ee.ohms-law': 'PHASE_4_SPACED_QUEUE', 'volta.ee.safety': 'NEEDS_RECALIBRATION', 'volta.ee.components': 'PHASE_2_GATE', 'volta.ee.series-parallel': 'PHASE_3_SYNTHESIS' });
  st.fsm['volta.ee.ohms-law'].interval_days = 15; st.fsm['volta.ee.series-parallel'].interval_days = 0; st.read = Object.fromEntries(mods.map(m => [m.id, true]));
  const page = await openPage({ state: st }); await page.click('[data-view=modules]');
  const pct = name => page.locator(`[role=progressbar][aria-label="${name} completion"]`).getAttribute('aria-valuenow');
  const want = { 'Voltage, Current and Resistance': '100', "Ohm's Law and Power": '62', 'Series and Parallel Circuits': '25', 'Electrical Safety': '0', 'Components and Symbols': '0', 'Using a Multimeter': '0', 'Circuit basics': '62', 'Components': '0' };
  for (const [name, n] of Object.entries(want)) assert.equal(await pct(name), n, name);
  await page.context().close();
});
test('every dangerous-voltage term carries the warning, at phone width too, and safe terms do not', async () => {
  const g = Object.values(JSON.parse(readFileSync(join(ROOT, 'data/glossary.json')))), page = await openPage({ width: 300 });
  await page.click('[data-view=glossary]'); await page.waitForSelector('.gl');
  const topic = 'Master electrician theory', count = g.filter(t => t.d === topic).length;
  await page.selectOption('#gD', topic);
  assert.equal(await page.locator('.gl').count(), count); assert.equal(await page.locator('.gl .danger').count(), count);
  assert.match(await page.locator('.danger').first().textContent(), /Study only.*24 V DC or below/s);
  assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth), false);
  await page.selectOption('#gD', 'Electricity basics'); assert.equal(await page.locator('.gl .danger').count(), g.filter(t => t.d === 'Electricity basics' && t.theory).length);
  await page.context().close();
});
test('OSHA and governance: both fields load, warn, and link every rule to a source', async () => {
  const data = JSON.parse(readFileSync(join(ROOT, 'data/governance.json'))), page = await openPage();
  await page.click('[data-view=modules]'); await page.click('#toRules');
  for (const f of data.fields) {
    await page.click(`[data-field=${f.id}]`);
    assert.match(await page.locator('.ai-notice.bad').textContent(), /AI only.*not legal advice/s);
    assert.deepEqual(await page.locator('.rules a').evaluateAll(a => a.map(x => x.getAttribute('href'))), f.sections.flatMap(s => s.items.flatMap(i => [i, i.also].filter(Boolean).map(l => l.url))));
  }
  await page.reload(); await page.waitForSelector('.rules'); assert.deepEqual(page.errors, []); await page.context().close();
});
test('tools and materials: warns, follows the field switch, and links to labs and sources', async () => {
  const kit = JSON.parse(readFileSync(join(ROOT, 'data/kit.json'))), page = await openPage();
  const inField = f => kit.items.filter(i => i.tracks.includes('shared') || i.tracks.includes(f)).length;
  const count = async () => { let n = 0; for (const k of ['tools', 'materials']) { await page.click(`[data-kind=${k}]`); n += await page.locator('.kit').count(); } return n; };
  await page.click('[data-view=modules]'); await page.click('#toKit'); await page.waitForSelector('.kit');
  assert.match(await page.locator('.ai-notice.bad').textContent(), /AI only.*24 V DC or below/s);
  assert.equal(await count(), kit.items.length);
  for (const f of ['electrical', 'automotive', 'mechanical']) { await page.click(`[data-focus=${f}]`); assert.equal(await count(), inField(f), f); }
  assert.match(await page.locator('#focusNote').textContent(), /mechanical work/);
  await page.click('[data-focus=all]'); await page.click('[data-kind=materials]');
  await page.click('[data-kit-go=multimeter]'); const meter = page.locator('#kit-multimeter');
  assert.equal(await meter.getAttribute('open'), ''); assert.ok(await meter.locator('.sources a').count() >= 1);
  await meter.locator('[data-guide]').click(); await page.locator('#overlay h2, main h1').filter({ hasText: /multimeter/i }).first().waitFor(); await page.keyboard.press('Escape');
  await page.evaluate(() => { location.hash = 'kit'; }); await page.waitForSelector('#kit-multimeter[open]');
  await page.locator('#kit-multimeter [data-kit-lab=light-an-led]').click(); await page.waitForSelector('.lab'); assert.match(await page.locator('h1').textContent(), /Light an LED/);
  await page.evaluate(() => { location.hash = 'kit'; }); await page.waitForSelector('.kit'); await page.reload(); await page.waitForSelector('.kit');
  assert.deepEqual(page.errors, []); await page.context().close();
});
test('a damaged module is left out without breaking the course', async () => {
  const page = await openPage(); await page.route('**/e1-02-*', r => r.fulfill({ status: 200, contentType: 'application/json', body: '{"id":"broken"}' }));
  await page.reload(); await page.waitForSelector('.trace li');
  const out = new Set([ohm.id]); for (const m of mods) if (m.prerequisites.some(p => out.has(p))) out.add(m.id);
  assert.equal(await page.locator('.trace li').count(), mods.length - out.size, 'Ohm\'s law and everything that depends on it are out');
  assert.match(await page.locator('.note.bad').textContent(), new RegExp(`${out.size} of ${mods.length}`)); await page.context().close();
});
