/* Guess first, the explained guess, what a failed gate may show, and the module status page (0.6.0).
     G  no route shows a lesson before its guess, and the guess never stops anyone
     L  before a pass no screen names a missed question or an answer; after a pass both show; after a lapse they are gone
     N  looking at the status page changes nothing */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, mods, HOUR, DAY, T0, openPage, saved, phaseOf, phases, answer, gate, openStat, openMod, toLesson } from './browser-kit.mjs';

const short = id => id.split('.').pop(), by = s => mods.find(m => short(m.id) === s), basics = mods[0], safety = by('safety'), ohm = by('ohms-law');
const lead = m => m.content.reading_markdown.split('\n').find(l => /^[A-Z*].{40,}/.test(l)).replace(/\*/g, '').slice(0, 60);
const sheet = page => page.locator('#overlay').textContent();
const choose = (page, i) => page.locator('.choice').nth(i).click();
const ready = m => Object.fromEntries(m.prerequisites.map(p => [p, 'PHASE_4_SPACED_QUEUE']));
const at = (m, phase, dueAt) => phases({ ...ready(m), [m.id]: phase }, dueAt);
const guesses = async (page, id) => (await saved(page)).log.filter(e => e.module_id === id && e.site === 'prequestion');
const done = async page => { assert.deepEqual(page.errors, []); await page.context().close(); };
const part = (page, k) => page.locator(`[data-part=${k}]`);

for (const m of mods) test(`guess and explanation, every option, from Read on a locked module and inside the module: ${short(m.id)}`, async () => {
  const q = m.content.prequestion;
  for (let i = 0; i < q.options.length; i++) for (const inside of [false, true]) {
    const page = await openPage({ state: inside ? at(m, 'PHASE_0_PREQUESTION') : undefined }), before = await saved(page);
    if (inside) await openMod(page, m.id); else { await page.click('[data-view=modules]'); await page.click(`[data-read="${m.id}"]`); }
    let t = await sheet(page); assert.ok(t.includes(q.prompt)); assert.ok(!t.includes(lead(m)), 'no lesson text before the guess'); assert.ok(!t.includes(q.why), 'no answer before the guess');
    assert.equal(await page.locator('.choice').last().textContent(), 'Not sure');
    await choose(page, i); t = await sheet(page);
    assert.equal(await page.locator('#whyRight p').textContent(), q.why); assert.equal(await page.locator('.guess .right span').textContent(), q.options[q.answer]);
    assert.deepEqual(await page.locator('#whyNot p').allTextContents(), q.why_not[i] ? [q.why_not[i]] : []); assert.ok(!t.includes(lead(m)), 'no lesson text before the explanation is read');
    assert.deepEqual((await saved(page)).fsm, before.fsm, 'guessing moves nothing');
    await page.click('#toLesson'); assert.ok((await sheet(page)).includes(lead(m)), 'every answer reaches the lesson');
    assert.equal(await phaseOf(page, m.id), inside ? 'PHASE_1_CHUNK' : 'LOCKED');
    const s = await saved(page); assert.deepEqual([s.cards, s.streak, s.attempt, s.read], [before.cards, before.streak, before.attempt, before.read], 'unscored'); await done(page);
  }
});

test('every other route to a lesson asks first: home, status, locked, paused, lab, and the module itself', async () => {
  const q = basics.content.prequestion.prompt, asks = async (page, prompt, m) => { const t = await sheet(page); assert.ok(t.includes(prompt)); assert.ok(!t.includes(lead(m))); };
  let page = await openPage(); await page.click('#todayGo'); await asks(page, q, basics); await done(page);
  page = await openPage(); await openStat(page, basics.id); await page.click('#stGo'); await asks(page, q, basics); await done(page);
  page = await openPage(); await openStat(page, basics.id); await page.click('#reread'); await asks(page, q, basics); assert.equal(await phaseOf(page, basics.id), 'LOCKED'); await done(page);
  page = await openPage(); await openStat(page, safety.id); assert.match(await page.locator('.next-step').textContent(), /Locked until Voltage/); await page.click('#reread'); await asks(page, safety.content.prequestion.prompt, safety); await done(page);
  page = await openPage({ state: at(safety, 'LOCKED', T0 - 3 * DAY) }); await openStat(page, safety.id); assert.match(await page.locator('.next-step').textContent(), /paused/); await page.click('#reread'); await asks(page, safety.content.prequestion.prompt, safety);
  await page.locator('.choice').last().click(); await page.click('#toLesson'); assert.ok((await sheet(page)).includes(lead(safety)), 'a paused module can still be read'); await done(page);
  for (const m of mods.filter(x => /^volta\.(ee|build|repair|ac)\./.test(x.id))) {   // the lessons with a lab
    page = await openPage(); await page.click('[data-view=modules]'); await page.locator('article.mod', { has: page.locator(`[data-read="${m.id}"]`) }).locator('[data-lab]').click(); await page.waitForSelector('#labLesson');
    await page.click('#labLesson'); await asks(page, m.content.prequestion.prompt, m); await done(page);
  }
});

test('one guess per module: the first answer stands, across routes, closing and reloading', async () => {
  const page = await openPage(), q = safety.content.prequestion, read = async () => { await page.click('[data-view=modules]'); await page.click(`[data-read="${safety.id}"]`); };
  await read(); await choose(page, 0); await page.click('#closeSheet'); await read();
  assert.equal(await page.locator('.choice').count(), 0); assert.equal(await page.locator('#whyNot').count(), 1, 'closed on the explanation, opens on the explanation');
  await page.reload(); await page.waitForSelector('.mod'); await read(); assert.equal(await page.locator('#whyNot p').textContent(), q.why_not[0], 'after a reload too');
  await page.click('#toLesson'); await page.click('#closeSheet'); await read(); assert.ok((await sheet(page)).includes(lead(safety)), 'asked and explained once, then the lesson');
  const log = await guesses(page, safety.id); assert.equal(log.length, 1); assert.equal(log[0].answer, 0); assert.equal(await phaseOf(page, safety.id), 'LOCKED'); await page.click('#closeSheet');
  // the module opens later: the saved guess and its explanation, then on
  await page.evaluate(([id, s]) => { const k = 'volta.state.v1', o = JSON.parse(localStorage.getItem(k)); Object.assign(o.fsm, s.fsm); Object.assign(o.cards, s.cards); localStorage.setItem(k, JSON.stringify(o)); }, [safety.id, phases({ [basics.id]: 'PHASE_4_SPACED_QUEUE' })]);
  await page.reload(); await page.waitForSelector('.mod'); await openMod(page, safety.id);
  assert.equal(await phaseOf(page, safety.id), 'PHASE_0_PREQUESTION'); assert.equal(await page.locator('.choice').count(), 0); assert.equal(await page.locator('#whyNot p').textContent(), q.why_not[0]);
  await page.click('#toLesson'); assert.equal(await phaseOf(page, safety.id), 'PHASE_1_CHUNK'); assert.equal((await guesses(page, safety.id)).length, 1); await done(page);
});

test('learners past the guess are never asked, and every later route opens the lesson directly', async () => {
  for (const p of ['PHASE_1_CHUNK', 'PHASE_2_GATE', 'NEEDS_RECALIBRATION', 'PHASE_3_SYNTHESIS', 'PHASE_4_SPACED_QUEUE', 'MASTERED']) {
    const page = await openPage({ state: at(basics, p) }); await page.click('[data-view=modules]'); await page.click(`[data-read="${basics.id}"]`);
    assert.equal(await page.locator('.choice, #whyRight').count(), 0, p); assert.ok((await sheet(page)).includes(lead(basics)), p); await done(page);
  }
});

test('a module without the new fields shows its guess and then the lesson, and is never dropped', async () => {
  const page = await openPage(), bare = structuredClone(basics); for (const k of ['answer', 'why', 'why_not', 'reworded']) delete bare.content.prequestion[k]; delete bare.gate.revisit;
  await page.route('**/e1-00-*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(bare) })); await page.reload(); await page.waitForSelector('.trace li');
  assert.equal(await page.locator('.trace li').count(), mods.length); await openMod(page, basics.id); await choose(page, 1);
  assert.equal(await phaseOf(page, basics.id), 'PHASE_1_CHUNK'); assert.ok((await sheet(page)).includes(lead(basics)));
  await page.click('#toGate'); await gate(page, bare, false); assert.doesNotMatch(await sheet(page), /undefined|Ideas/); await page.click('#toStatus'); assert.doesNotMatch(await sheet(page), /undefined|Ideas/);
  assert.match(await part(page, 'guess').textContent(), /You said/); await done(page);
});

/* ---- L: what a gate gives away ---- */
const secrets = m => { const v = m.gate.validation_payload; return [...Object.values(v.buckets || {}).flat(), ...(v.correct || []), ...(v.slot_labels || [])]; };
/** Fails the gate in several different ways, one page each, and returns the two screens with the score taken out. */
async function missOne(page, m, i) {
  const vp = m.gate.validation_payload, root = page.locator('#answer'); await answer(page, m.gate, true);
  if (m.gate.workspace === 'breadboard') await page.click(`#gateBread [data-lift="jumper:${i % 2}"]`);      // one joint comes apart
  else if (vp.buckets) { const names = Object.keys(vp.buckets), items = names.flatMap(b => vp.buckets[b].map(it => [it, b])), n = vp.buckets && m.gate.pass_threshold.item_count - m.gate.pass_threshold.min_correct + 1;
    for (let k = 0; k < n; k++) { const [it, b] = items[(i * 5 + k) % items.length]; await root.locator('label.item', { has: page.getByText(it, { exact: true }) }).locator('select').selectOption(names.find(x => x !== b)); } }
  else if (vp.accept) for (let k = 0; k <= m.gate.pass_threshold.item_count - m.gate.pass_threshold.min_correct; k++) { const j = (i + k) % vp.accept.length, el = root.locator(`[data-i="${j}"]`), o = vp.slot_options?.[j]; if (o) await el.selectOption(o.find(x => x !== vp.accept[j][0])); else await el.fill('987654'); }
  else await root.locator(`[data-m="${i % (vp.correct.length - 1)},1"]`).click();
  await page.click('[data-c="3"]'); await page.click('#submit'); await page.waitForSelector('#next');
}
const noScore = t => t.replace(/\d+ of \d+/g, '#').replace(/\d+ misses? in a row so far\. (One|\d+) more sends?/, '#');
for (const m of mods) test(`a failed gate leaks nothing, a pass shows it, a lapse hides it: ${short(m.id)}`, async () => {
  const seen = new Set(), hidden = secrets(m);
  for (let i = 0; i < 6; i++) {
    const page = await openPage({ state: at(m, 'PHASE_2_GATE') }); await openMod(page, m.id); await missOne(page, m, i);
    assert.equal(await phaseOf(page, m.id), 'PHASE_2_GATE'); assert.ok((await saved(page)).log.at(-1).missed.length, 'the miss is recorded');
    const result = await sheet(page); await page.click('#toStatus'); const stat = await sheet(page);
    for (const [where, t] of [['result', result], ['status', stat]]) { for (const x of hidden) assert.ok(!t.includes(x), `${where} names "${x}"`); assert.ok(t.includes(m.gate.revisit), `${where} names the ideas`); assert.doesNotMatch(t, /Your answer|Right answer|The right order/); }
    seen.add(noScore(result) + noScore(stat)); await done(page);
  }
  assert.equal(seen.size, 1, 'the screens are the same whatever was missed');
  // everything wrong once, then a pass
  const page = await openPage({ state: at(m, 'PHASE_2_GATE') }); await openMod(page, m.id); await gate(page, m, false);
  for (const x of hidden) assert.ok(!(await sheet(page)).includes(x)); await page.click('#next'); await gate(page, m, true); await page.click('#toStatus');
  const vp = m.gate.validation_payload, wrong = await part(page, 'wrong').textContent(), entry = (await saved(page)).log.find(e => e.site === 'gate' && !e.passed);
  const shows = t => { for (const x of entry.missed) { if (x.order) { for (const s of vp.correct) assert.ok(t.includes(s)); assert.match(t, /you put it/); continue; }
    const name = x.item ?? vp.slot_labels[x.slot], right = x.item ? Object.keys(vp.buckets).find(b => vp.buckets[b].includes(x.item)) : vp.accept[x.slot][0]; assert.ok(t.includes(name) && t.includes(x.chose) && t.includes(right), name); } };
  shows(wrong); assert.equal(await part(page, 'wrong').locator('.miss').count(), entry.missed.length); await done(page);
  // the same record after a lapse, and again once it is retaken
  const st = at(m, 'NEEDS_RECALIBRATION', T0 - HOUR); st.log = [entry]; st.cards[m.id] = { stability: 5, difficulty: 5, due: new Date(T0 + DAY).toISOString(), state: 'review', reps: 1, lapses: 1, last_review: new Date(T0 - DAY).toISOString() };
  const p2 = await openPage({ state: st }); await openStat(p2, m.id); let t = await sheet(p2); for (const x of hidden) assert.ok(!t.includes(x), `after a lapse: ${x}`); assert.ok(t.includes(m.gate.revisit));
  await p2.click('#stGo'); await gate(p2, m, true); await p2.click('#toStatus'); shows(await part(p2, 'wrong').textContent()); await done(p2);
});

test('a pass with one miss shows that miss on the result screen, with the choice and the right answer', async () => {
  const page = await openPage({ state: at(basics, 'PHASE_2_GATE') }); await openMod(page, basics.id); await answer(page, basics.gate, true);
  const b = basics.gate.validation_payload.buckets, it = b.Voltage[0]; await page.locator('#answer label.item', { has: page.getByText(it, { exact: true }) }).locator('select').selectOption('Current');
  await page.click('[data-c="4"]'); await page.click('#submit'); await page.waitForSelector('#next');
  assert.equal(await phaseOf(page, basics.id), 'PHASE_3_SYNTHESIS'); assert.equal(await page.locator('.miss').count(), 1); assert.match(await page.locator('.miss').textContent(), /A battery on a shelf.*Your answerCurrent.*Right answerVoltage/); await done(page);
});
test('a slow or hinted skill attempt names no ideas, and says why it did not clear', async () => {
  const page = await openPage({ state: at(ohm, 'PHASE_2_GATE') }); await openMod(page, ohm.id); await page.click('#hint'); await gate(page, ohm, true);
  assert.doesNotMatch(await sheet(page), /Ideas/); await page.click('#toStatus'); const t = await part(page, 'wrong').textContent(); assert.match(t, /needs no hints/); assert.doesNotMatch(t, /Ideas/);
  for (const x of secrets(ohm)) assert.ok(!t.includes(x)); await done(page);
});
test('sent back to the lesson: a note names the ideas and nothing else, and stays after a reload', async () => {
  const page = await openPage({ state: at(basics, 'PHASE_2_GATE') }); await openMod(page, basics.id);
  for (let i = 0; i < 3; i++) { await gate(page, basics, false); if (i < 2) await page.click('#next'); }
  await page.reload(); await page.waitForSelector('.trace li'); await openMod(page, basics.id); const t = await page.locator('#sentBack').textContent(); assert.match(t, /3 misses in a row/); assert.ok(t.includes(basics.gate.revisit));
  for (const x of secrets(basics)) assert.ok(!t.includes(x)); await done(page);
});

/* ---- N: the status page ---- */
test('opening the status page changes nothing, in every phase, and a gate clock starts only at the gate', async () => {
  for (const p of ['LOCKED', 'PHASE_0_PREQUESTION', 'PHASE_1_CHUNK', 'PHASE_2_GATE', 'NEEDS_RECALIBRATION', 'PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING', 'PHASE_4_SPACED_QUEUE', 'MASTERED']) for (const dueAt of [T0 - HOUR, T0 + 9 * DAY]) {
    const st = at(ohm, p, dueAt); if (p === 'CONSOLIDATION_PENDING') st.fsm[ohm.id].consolidation_until = T0 + 5 * 60e3;
    const page = await openPage({ state: st }); await page.click('[data-view=modules]'); const raw = () => page.evaluate(() => localStorage.getItem('volta.state.v1')), before = await raw();
    const button = page.locator(`[data-status="${ohm.id}"]`); assert.equal(await button.count(), 1, 'the button is there in every phase');
    if (p === 'CONSOLIDATION_PENDING') await page.clock.fastForward(10 * 60e3);        // the wait ends while the page sits open
    await button.click(); assert.equal(await page.locator('.st-part').count(), 4); assert.equal(await raw(), before, `${p}: ${dueAt < T0 ? 'due' : 'not due'}`);
    if (p === 'CONSOLIDATION_PENDING') assert.match(await page.locator('.next-step').textContent(), /review is ready/);
    const now = await page.locator('.steps [aria-current=step] span').first().allTextContents();
    assert.deepEqual(now, { LOCKED: [], PHASE_0_PREQUESTION: ['Guess'], PHASE_1_CHUNK: ['Read the lesson'], PHASE_2_GATE: ['Pass the gate'], NEEDS_RECALIBRATION: ['Pass the gate'], PHASE_3_SYNTHESIS: ['Do it on paper'], CONSOLIDATION_PENDING: ['Wait 24 hours'], PHASE_4_SPACED_QUEUE: ['Reviews'], MASTERED: [] }[p], p);
    await done(page);
  }
  const page = await openPage({ state: at(ohm, 'PHASE_2_GATE') }); await openStat(page, ohm.id); await page.clock.fastForward(4 * 60e3); assert.deepEqual((await saved(page)).attempt, {});
  await page.click('#stGo'); const started = (await saved(page)).attempt[ohm.id].started; await page.click('#closeSheet'); await openStat(page, ohm.id); assert.match(await page.locator('.next-step').textContent(), /clock is running/);
  await page.click('#reread'); await page.clock.fastForward(6 * 60e3); await page.click('#toStatus'); assert.equal((await saved(page)).attempt[ohm.id].started, started, 'rereading does not pause it');
  await page.click('#stGo'); await gate(page, ohm, true); assert.match(await sheet(page), /took/); await done(page);
});
test('each module is held to its own mastery interval, and reviews stay score-only', async () => {
  const custom = structuredClone(safety); custom.mastery_interval_days = 12; custom.consolidation_hours = 5;
  for (const m of mods) {
    const st = at(m, 'PHASE_4_SPACED_QUEUE', T0 - HOUR), page = await openPage({ state: st });
    if (m === safety) { await page.route('**/e1-01-*', r => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(custom) })); await page.reload(); await page.waitForSelector('.trace li'); }
    const want = m === safety ? 12 : m.profile === 'SKILL' ? 30 : 60;
    await openStat(page, m.id); assert.match(await part(page, 'reviews').textContent(), new RegExp(`reaches ${want} days`)); if (m === safety) assert.match(await part(page, 'steps').textContent(), /Wait 5 hours/);
    assert.match(await part(page, 'reviews').textContent(), /Next reviewReady now/); await done(page);
  }
  const d = basics.drills[0], page = await openPage({ state: at(basics, 'PHASE_4_SPACED_QUEUE', T0 - HOUR) });
  await openMod(page, basics.id); assert.equal(await page.locator('.ask').textContent(), d.prompt); await answer(page, d, false); await page.click('#submit'); await page.waitForSelector('#reread'); await page.click('#closeSheet');
  assert.equal('missed' in (await saved(page)).log.at(-1), false, 'nothing about the mistakes is saved');
  await openStat(page, basics.id); const t = await part(page, 'reviews').textContent(); assert.match(t, /Review 1, .*Slipped, 0 of 3/); for (const x of d.validation_payload.slot_labels || []) assert.ok(!t.includes(x)); await done(page);
});
test('a locked module says how to unlock it, and leads there', async () => {
  const m = by('fault-finding'), page = await openPage(); await openStat(page, m.id); const t = await page.locator('.next-step').textContent();
  for (const p of m.prerequisites) assert.ok(t.includes(mods.find(x => x.id === p).content.title)); assert.match(t, /pass the gate there/);
  await page.click('#stGo'); assert.equal(await page.locator('#sheetTitle').textContent(), mods.find(x => x.id === m.prerequisites[0]).content.title); await done(page);
});

/* ---- progress saved by 0.5.1 ---- */
test('progress saved by 0.5.1 loads unchanged: no one past the guess is asked, and old attempts say what is missing', async () => {
  const old = JSON.parse(readFileSync(join(ROOT, 'verification/state-0.5.1.json'))), now = Date.parse(old.saved_at), page = await openPage({ state: old.state, now, theory: false });
  assert.deepEqual(await saved(page), old.state);
  const stat = async (m, k) => { await openStat(page, m.id); const t = await part(page, k).textContent(); await page.click('#closeSheet'); return t; };
  assert.match(await stat(basics, 'guess'), /earlier version/, 'reworded: the old answer is not replayed'); assert.match(await stat(by('components'), 'guess'), /earlier version/);
  assert.match(await stat(ohm, 'guess'), /You saidNot sure.*AnswerIt becomes four/); assert.match(await stat(safety, 'guess'), /You saidThe power company/);
  for (const m of [basics, safety, ohm, by('components'), by('series-parallel')]) { assert.match(await stat(m, 'wrong'), /\d of \d.*not recorded for attempts made before version 0\.6\.0/); await page.click('[data-view=modules]'); await page.click(`[data-read="${m.id}"]`); assert.equal(await page.locator('.choice, #whyRight').count(), 0, m.id); await page.click('#closeSheet'); }
  assert.match(await stat(basics, 'reviews'), /Mastered.*60 days/);
  const cc = by('color-code'); await openMod(page, cc.id); assert.equal(await page.locator('.choice').count(), 4, 'someone stopped at the old guess step gets the new one');
  await page.locator('.choice').nth(1).click(); await page.click('#toLesson'); assert.equal(await phaseOf(page, cc.id), 'PHASE_1_CHUNK');
  const s = await saved(page); for (const id of Object.keys(old.state.fsm)) if (id !== cc.id) assert.deepEqual(s.fsm[id], old.state.fsm[id]); assert.deepEqual(s.cards, old.state.cards); await done(page);
});

for (const width of [300, 320, 360, 390]) test(`guess, explanation, results and status hold at ${width}px`, async () => {
  const bad = [], check = async (page, w) => bad.push(...await page.evaluate(w => { const o = document.querySelector('#overlay'), W = document.documentElement.clientWidth, out = []; if (o.scrollWidth > o.clientWidth) out.push(`${w}: scrolls sideways`);
    for (const e of o.querySelectorAll('*')) { if (e.closest('.sr') || !e.getClientRects().length || e.closest('svg')) continue; const r = e.getBoundingClientRect(); if (r.right > W + 1 || r.left < -1 || e.scrollWidth > e.clientWidth + 1 && getComputedStyle(e).display !== 'inline') out.push(`${w}: ${e.tagName}.${e.className} ${e.textContent.slice(0, 30)}`); if (e.tagName === 'BUTTON' && r.height < 43) out.push(`${w}: small ${e.textContent}`); } return out; }, `${w}`));
  for (const m of mods) {
    const page = await openPage({ width }); await page.click('[data-view=modules]'); await page.click(`[data-read="${m.id}"]`); await check(page, `${short(m.id)} guess`); const i = m.content.prequestion.why_not.findIndex(Boolean); await choose(page, i); await check(page, `${short(m.id)} why`);
    await page.click('#closeSheet'); await openStat(page, m.id); await check(page, `${short(m.id)} locked`); await done(page);
    const p2 = await openPage({ width, state: at(m, 'PHASE_2_GATE') }); await openMod(p2, m.id); await gate(p2, m, false); await check(p2, `${short(m.id)} failed`); await p2.click('#toStatus'); await check(p2, `${short(m.id)} status`);
    await p2.click('#stGo'); await gate(p2, m, true); await p2.click('#toStatus'); await check(p2, `${short(m.id)} passed`); await done(p2);
  }
  assert.deepEqual([...new Set(bad)], []);
});
