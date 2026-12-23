/* The runtime on the ARC release, without a browser: module overrides, gate submissions, and the copies in arc/. */
import test, { mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as arc from '../js/arc.mjs';
import { SPEC_VERSION, step, initialState } from '../arc/engine/arc-core.mjs';

const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const HOUR = 36e5, T0 = Date.parse('2027-01-04T15:00:00Z'), id = 'volta.ee.basics';
mock.timers.enable({ apis: ['Date'], now: T0 });

/** Loads the real corpus with some fields of the first module replaced, and clears all progress. */
async function load(over = {}) {
  await arc.loadModules(async url => { const o = JSON.parse(read(url)); return o.id === id ? { ...o, ...over } : o; });
  arc.reset(); return arc.byId(id);
}
const sorted = (m, right) => { const b = m.gate.validation_payload.buckets, names = Object.keys(b); return Object.fromEntries(names.flatMap(n => b[n].map(it => [it, right ? n : names.find(x => x !== n)]))); };
const toGate = () => { arc.begin(id); arc.saveGuess(id, 0); arc.finishGuess(id); arc.finishReading(id, 6e4); assert.equal(arc.phase(id), 'PHASE_2_GATE'); };
const pass = m => { const r = arc.submitGate(id, sorted(m, true), 4); assert.equal(r.cleared, true, r.error); return r; };

test('the ARC copies, the module index and the README name the same version', () => {
  assert.equal(JSON.parse(read('arc/RELEASE.json')).version, SPEC_VERSION);
  assert.equal(JSON.parse(read('modules/index.json')).spec_version, SPEC_VERSION);
  assert.ok(read('README.md').includes(`engine v${SPEC_VERSION}`));
});
test('a module that sets its own wait, mastery interval and miss limit gets them', async () => {
  const m = await load({ consolidation_hours: 2, mastery_interval_days: 2, remediation_threshold: 2 });
  toGate(); arc.submitGate(id, sorted(m, false), 4); assert.equal(arc.phase(id), 'PHASE_2_GATE');
  arc.submitGate(id, sorted(m, false), 4); assert.equal(arc.phase(id), 'PHASE_1_CHUNK', 'back to the lesson after 2 misses, not 3');
  arc.finishReading(id, 6e4); pass(m); arc.finishSynthesis(id);
  assert.equal(arc.waitMs(id), 2 * HOUR); mock.timers.tick(2 * HOUR); arc.tick(); assert.equal(arc.phase(id), 'PHASE_4_SPACED_QUEUE');
  const r = arc.submitDrill(id, arc.drillFor(id).validation_payload.accept.map(a => a[0]), 1000);
  assert.ok(r.days >= 2 && r.days < 60, `${r.days}`); assert.equal(r.state, 'MASTERED', 'at 2 days, not 60');
});
test('a module that sets none, or only one, keeps the ARC defaults for the rest', async () => {
  for (const over of [{}, { mastery_interval_days: 2 }]) {
    const m = await load(over); toGate();
    for (const want of ['PHASE_2_GATE', 'PHASE_2_GATE', 'PHASE_1_CHUNK']) { arc.submitGate(id, sorted(m, false), 4); assert.equal(arc.phase(id), want); }
    arc.finishReading(id, 6e4); pass(m); arc.finishSynthesis(id); assert.equal(arc.waitMs(id), 24 * HOUR);
  }
});
test('gate submissions are complete in both states that accept one', async () => {
  const m = await load(); toGate(); arc.useHint(id); mock.timers.tick(5000);
  const first = pass(m); assert.deepEqual([first.hints_used, first.latency_ms, first.state], [1, 5000, 'PHASE_3_SYNTHESIS']);
  arc.finishSynthesis(id); mock.timers.tick(24 * HOUR); arc.tick();
  arc.submitDrill(id, arc.drillFor(id).validation_payload.accept.map(() => 'no idea'), 1000); assert.equal(arc.phase(id), 'NEEDS_RECALIBRATION');
  assert.equal(pass(m).state, 'PHASE_4_SPACED_QUEUE');
  // What the engine does with less: it refuses, and never believes the caller's own verdict.
  const full = { raw_accuracy: 1, correct_count: 12, item_count: 12, hints_used: 0, latency_ms: 1 };
  for (const state of ['PHASE_2_GATE', 'NEEDS_RECALIBRATION']) {
    assert.throws(() => step(initialState(state), { type: 'GATE_SUBMIT', passed: true, fluency_cleared: true }), /3\.3\.1/);
    assert.throws(() => step(initialState(state), { type: 'GATE_SUBMIT', submission: full }), /3\.3\.1/);
    for (const k of Object.keys(full)) assert.throws(() => step(initialState(state), { type: 'GATE_SUBMIT', gate: m.gate, submission: { ...full, [k]: undefined } }), new RegExp(k));
  }
});
test('nothing is loaded from the ARC repo, and the offline copy holds both engine files', () => {
  const sw = read('sw.js');
  for (const f of ['./arc/engine/arc-core.mjs', './arc/engine/arc-fsrs6.mjs']) assert.ok(sw.includes(`'${f}'`), f);
  for (const f of ['js/arc.mjs', 'js/app.mjs', 'sw.js', 'index.html']) assert.doesNotMatch(read(f), /cartoticus\/arc|cartoticus\.github\.io\/arc/, f);
});
