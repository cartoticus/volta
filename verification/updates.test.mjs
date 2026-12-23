/* What happens to a learner when a lesson they have started is revised (ARC 3.5 row 18, 8.2).
   Run with --record after giving a changed lesson its new version. */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import * as arc from '../js/arc.mjs';
import { STATES, initialState } from '../arc/engine/arc-core.mjs';

const file = f => new URL('../' + f, import.meta.url), json = f => JSON.parse(readFileSync(file(f), 'utf8'));
const LOCK = 'verification/lesson-versions.json', mods = json('modules/index.json').modules.map(e => json('modules/' + e.file));
/** Everything a revision could change under a learner who has been through it. Guesses and the ideas line are not graded. */
const print = m => createHash('sha256').update(JSON.stringify([m.content.reading_markdown, { ...m.gate, revisit: undefined }, m.drills, m.analog_synthesis])).digest('hex').slice(0, 16);

if (process.argv.includes('--record')) {
  writeFileSync(file(LOCK), JSON.stringify(Object.fromEntries(mods.map(m => [m.id, { version: m.version, print: print(m) }])), null, 2) + '\n');
  console.log(`recorded ${mods.length} lessons`); process.exit(0);
}

const DAY = 864e5, T0 = Date.parse('2027-01-04T15:00:00Z'), id = 'volta.ee.basics', basics = mods[0];
mock.timers.enable({ apis: ['Date'], now: T0 });
/** Loads the corpus as a new release would, with the first module changed. */
const release = (version, invalidation_policy, over = {}) => arc.loadModules(async url => { const o = json(url); return o.id === id ? { ...o, version, invalidation_policy, ...over } : o; });
/** A learner in the given phase, last on version 1.0.0. */
function learner(state, { ver = '1.0.0', card = /PHASE_4|MASTERED|NEEDS/.test(state), interval = 40 } = {}) {
  arc.reset();
  arc.state.fsm[id] = { ...initialState(state), repetitions: 3, cumulative_attempts: 2, consecutive_failures: 1, interval_days: interval };
  if (ver) arc.state.ver[id] = ver;
  if (card) arc.state.cards[id] = { stability: 40, difficulty: 3, due: new Date(T0 + 30 * DAY).toISOString(), state: 'review', reps: 3, lapses: 0, last_review: new Date(T0 - 10 * DAY).toISOString() };
  arc.state.read[id] = true;
}
const copy = () => structuredClone(arc.state);

test('every phase and every policy: earned credit comes back for review, a corrected answer withdraws it, and nobody gains any', async () => {
  for (const state of STATES) {
    learner(state); let before = copy();
    await release('1.0.1', 'PRESERVE');
    assert.deepEqual({ ...copy(), ver: before.ver }, before, `${state}: a typo changes nothing`); assert.equal(arc.state.ver[id], '1.0.1');

    learner(state); before = copy(); await release('1.1.0', 'REVIEW');
    if (['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(state)) {
      const f = arc.fsm(id), c = arc.state.cards[id];
      assert.deepEqual([f.state, f.interval_days, f.previously_mastered, f.repetitions], ['PHASE_4_SPACED_QUEUE', 1, state === 'MASTERED', 3], state);
      assert.equal(Date.parse(c.due), T0 + DAY); assert.deepEqual({ ...c, due: 0 }, { ...before.cards[id], due: 0 }, 'the memory estimate is kept');
      assert.equal(arc.reviewReady(id), false); mock.timers.tick(DAY); assert.equal(arc.reviewReady(id), true); mock.timers.setTime(T0);
    } else { assert.deepEqual(arc.fsm(id), before.fsm[id], `${state}: keeps its place`); assert.deepEqual(arc.state.cards, before.cards); }

    learner(state); arc.state.fsm[id].has_lapsed = true; await release('2.0.0', 'INVALIDATE');
    assert.deepEqual(arc.fsm(id), { ...initialState('LOCKED'), has_lapsed: true }, state);
    if (state !== 'LOCKED') { assert.equal(arc.state.cards[id], undefined); assert.equal(arc.state.read[id], undefined); }
    assert.equal(arc.completion(id), 0);
  }
});
test('loading the same release again does nothing more, and other modules are untouched', async () => {
  learner('MASTERED'); arc.state.fsm['volta.ee.safety'] = initialState('PHASE_1_CHUNK'); arc.state.ver['volta.ee.safety'] = '1.0.0';
  await release('1.1.0', 'REVIEW'); const once = copy(); assert.equal(once.log.length, 1); assert.deepEqual(once.fsm['volta.ee.safety'], initialState('PHASE_1_CHUNK'));
  mock.timers.tick(5 * DAY); await release('1.1.0', 'REVIEW'); assert.deepEqual(copy(), once); mock.timers.setTime(T0);
});
test('a module nobody started, or with no saved version, is handled', async () => {
  arc.reset(); const clean = copy(); await release('2.0.0', 'INVALIDATE'); assert.deepEqual(copy(), clean);
  learner('MASTERED', { ver: null }); const before = copy(); await release('1.0.0', 'REVIEW'); assert.deepEqual(copy(), before, 'every release so far was 1.0.0');
  await release('1.1.0', 'REVIEW'); assert.equal(arc.phase(id), 'PHASE_4_SPACED_QUEUE');
});
test('skipped updates still count: a typo fix does not hide the revision before it', async () => {
  learner('MASTERED'); await release('1.1.1', 'PRESERVE'); assert.equal(arc.phase(id), 'PHASE_4_SPACED_QUEUE');
  learner('MASTERED'); await release('2.1.1', 'PRESERVE'); assert.equal(arc.phase(id), 'LOCKED');
  learner('MASTERED', { ver: '1.9.0' }); await release('1.10.0', 'REVIEW'); assert.equal(arc.phase(id), 'PHASE_4_SPACED_QUEUE', 'numbers, not text');
});
test('the stronger of the version number and the module\'s own policy is used', async () => {
  learner('MASTERED'); await release('1.0.1', 'REVIEW'); assert.equal(arc.phase(id), 'PHASE_4_SPACED_QUEUE');
  learner('MASTERED'); await release('1.1.0', 'INVALIDATE'); assert.equal(arc.phase(id), 'LOCKED');
});
test('an older copy of a lesson is not an update', async () => {
  learner('MASTERED', { ver: '1.1.0' }); const before = copy(); await release('1.0.0', 'REVIEW'); assert.deepEqual(copy(), before);
});
test('a module that has no card yet comes back a day later, not at once', async () => {
  learner('PHASE_4_SPACED_QUEUE', { card: false, interval: 0 }); await release('1.1.0', 'REVIEW');
  assert.equal(arc.reviewReady(id), false); mock.timers.tick(DAY); assert.equal(arc.reviewReady(id), true);
  const r = arc.submitDrill(id, arc.drillFor(id).validation_payload.accept.map(a => a[0]), 1000); assert.ok(r.recalled && r.days >= 1, r.error); mock.timers.setTime(T0);
});
test('the review after an update is from the easiest tier, and recalling it can restore mastery', async () => {
  learner('MASTERED', { interval: 70 }); arc.state.cards[id].stability = 70; await release('1.1.0', 'REVIEW'); mock.timers.tick(DAY);
  assert.equal(arc.drillFor(id).interval_tier, 'RECOGNITION');
  const r = arc.submitDrill(id, arc.drillFor(id).validation_payload.accept.map(a => a[0]), 1000); assert.equal(r.state, 'MASTERED'); mock.timers.setTime(T0);
});
test('an open attempt at the old gate is dropped, and a typo leaves it alone', async () => {
  for (const [v, p, kept] of [['1.0.1', 'PRESERVE', true], ['1.1.0', 'REVIEW', false], ['2.0.0', 'INVALIDATE', false]]) {
    learner('PHASE_2_GATE'); arc.state.attempt[id] = { started: T0 - 60e3, hints: 1 }; await release(v, p); assert.equal(!!arc.openAttempt(id), kept, p);
  }
});
test('old mistakes are not shown against a revised gate, and a withdrawn pass is no longer listed', async () => {
  const wrong = { module_id: id, site: 'gate', ts: new Date(T0).toISOString(), computed_q: 1, missed: [{ item: Object.values(basics.gate.validation_payload.buckets)[0][0], chose: 'x' }] }, right = { ...wrong, computed_q: 5, passed: true, missed: [] };
  const go = async (v, p) => { learner('MASTERED'); arc.state.log.push(structuredClone(wrong), structuredClone(right)); await release(v, p); return [arc.gateLog(id).length, arc.missesSoFar(id).length, arc.hasOutdatedAttempts(id)]; };
  assert.deepEqual(await go('1.0.1', 'PRESERVE'), [2, 1, false]);
  assert.deepEqual(await go('1.1.0', 'REVIEW'), [2, 0, true]);
  assert.deepEqual(await go('2.0.0', 'INVALIDATE'), [0, 0, true]);
  assert.equal(arc.state.log.filter(e => e.site === 'gate').length, 2, 'the record itself is kept');
});
test('the notice goes to those who had read the old version, and an attempt settles it', async () => {
  const told = async (state, v = '1.1.0', p = 'REVIEW') => { learner(state); await release(v, p); return !!arc.pendingUpdate(id); };
  for (const s of STATES) assert.equal(await told(s), !['LOCKED', 'PHASE_0_PREQUESTION', 'PHASE_1_CHUNK'].includes(s), s);
  assert.equal(await told('MASTERED', '1.0.1', 'PRESERVE'), false);
  assert.equal(await told('PHASE_1_CHUNK'), false); arc.finishReading(id, 6e4); assert.equal(arc.pendingUpdate(id), null, 'they read the new version');
  assert.equal(await told('MASTERED', '2.0.0', 'INVALIDATE'), true); arc.begin(id); assert.equal(arc.pendingUpdate(id), null);
  assert.equal(await told('MASTERED'), true); mock.timers.tick(DAY); assert.ok(arc.pendingUpdate(id));
  arc.submitDrill(id, arc.drillFor(id).validation_payload.accept.map(() => 'no'), 1000); assert.equal(arc.pendingUpdate(id), null); mock.timers.setTime(T0);
});

/* ---- the rules for whoever revises a lesson ---- */
test('the version number and the policy say the same thing', () => {
  for (const m of mods) {
    assert.match(m.version, /^[1-9]\d*\.\d+\.\d+$/, m.id); if (m.version === '1.0.0') continue;
    const [, minor, patch] = m.version.split('.').map(Number);
    assert.equal(m.invalidation_policy, patch ? 'PRESERVE' : minor ? 'REVIEW' : 'INVALIDATE', `${m.id} ${m.version}: see "Changing a lesson that is live" in the README`);
  }
});
test('no lesson changes without a new version', () => {
  const lock = json(LOCK), how = 'give it a new version (see the README), then run: node verification/updates.test.mjs --record';
  assert.deepEqual(Object.keys(lock), mods.map(m => m.id), how);
  for (const m of mods) assert.deepEqual(lock[m.id], { version: m.version, print: print(m) }, `${m.id} has changed: ${how}`);
});
