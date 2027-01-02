/* The 2023 and 2026 editions of the electrical code: the 2023 answers worked out again, the wording that is swapped,
   and what a pass in one edition is worth in the other. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as arc from '../js/arc.mjs';
import { initialState } from '../arc/engine/arc-core.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules, twins = index.filter(e => e.instead_of), file = id => json('modules/' + index.find(e => e.id === id).file);
const { changes, wording } = json('data/editions.json'), reg = json('docs/sources-registry.json');
const old = slug => file(`volta.master.${slug}-2023`), now = slug => file(`volta.master.${slug}`), up = x => [70, 100, 110, 125, 150].find(s => s >= x), R3 = Math.sqrt(3);
const load = () => arc.loadModules(async url => json(url));
const near = (m, want, tol = 0.004) => m.gate.validation_payload.accept.forEach((keys, i) => { for (const k of keys) assert.ok(Math.abs(k - want[i]) <= want[i] * tol, `${m.id}, ${m.gate.validation_payload.slot_labels[i]}: ${k} is not ${want[i]}`); });
const says = (m, ...values) => { const text = m.content.reading_markdown.split('## Worked example')[1]; let from = 0; for (const v of values) { const at = text.indexOf(v, from); assert.ok(at >= 0, `${m.id}: ${v}`); from = at; } };
const strings = x => (typeof x === 'string' ? [x] : x && typeof x === 'object' ? Object.values(x).flatMap(strings) : []);
const pass = (id, state = 'PHASE_4_SPACED_QUEUE') => { arc.state.fsm[id] = { ...initialState(state), interval_days: 5 }; };

test('house load, 2023: 3 VA and the first 10,000 VA, and the gate differs from 2026 in every line', () => {
  const house = (ft, fixed, cool) => { const lights = ft * 3, all = lights + 4500 + fixed, cut = 10000 + (all - 10000) * 0.4, t = cut + cool; return [lights, all, cut, t, t / 240, Math.max(100, up(t / 240))]; }, m = old('house-load');
  near(m, house(2400, 12000 + 4500 + 1200 + 5000 + 7200, 6000)); says(m, ...house(1800, 18900, 4800).map(x => Math.round(x).toLocaleString('en-US')));
  assert.equal((5400 + 4500 + 18900 + 4800) / 240, 140); assert.deepEqual(m.drills[0].validation_payload.accept.map(a => +a[0]), [10000 + 0.4 * 8000, 1500 * 3, 100]);
  m.gate.validation_payload.accept.forEach((a, i) => assert.ok(!a.some(k => now('house-load').gate.validation_payload.accept[i].includes(k)), 'an answer by the other edition fails'));
});
test('shop load, 2023: the table has the margin in it, and only the sign gets a quarter more', () => {
  const shop = (ft, n, other, sign) => { const l = ft * 1.9, r = n * 180, cut = 10000 + (r - 10000) / 2, t = l + cut + other, i = v => v / (R3 * 208); return [l, r, cut, t, i(t), i(t + sign / 4), up(i(t + sign / 4))]; }, m = old('commercial-load'), e = shop(3000, 60, 8000, 2000);
  near(m, shop(5000, 80, 15000, 4000)); says(m, '5,700', '10,400', '24,100', `${Math.round(e[4])} A`, '24,600', `${Math.round(e[5])} A`, `${e[6]} A`);
  const twice = (36700 + 1000 + 9500 / 4) / (R3 * 208); assert.ok(m.gate.validation_payload.accept[5].every(k => Math.abs(k - twice) > 5), 'adding the quarter to the lighting again is wrong here');
});
test('finding a rule: load calculations are in Chapter 2 in 2023 and in Chapter 1 in 2026', () => {
  const at = m => Object.entries(m.gate.validation_payload.buckets).find(([, items]) => items.some(x => /volt-amperes to count/.test(x)))[0];
  assert.match(at(old('code')), /^Chapter 2/); assert.match(at(now('code')), /^Chapter 1/); assert.equal(Object.values(old('code').gate.validation_payload.buckets).flat().length, 12);
  assert.ok(old('code').drills[1].validation_payload.correct_set.includes('Load calculations are in Article 220')); assert.ok(now('code').drills[1].validation_payload.distractors.includes('Load calculations are in Article 220'));
});
test('each 2023 lesson stands in for one 2026 lesson, asks for the same first, and gives away no gate line', () => {
  assert.deepEqual(twins.map(t => t.instead_of), ['volta.master.code', 'volta.master.house-load', 'volta.master.commercial-load']);
  for (const t of twins) {
    const a = file(t.id), b = file(t.instead_of), e = index.find(x => x.id === t.instead_of); assert.equal(t.edition, '2023'); assert.equal(e.edition, '2026'); assert.deepEqual([t.unit, t.prerequisites, t.tracks], [e.unit, e.prerequisites, e.tracks]);
    assert.equal(a.dag_branch, 'ee.master'); assert.equal(a.provenance.reviewed_by, null); assert.ok(reg.reading[a.id].links.length >= 2 && reg.reading[a.id].not_covered); assert.match(a.gate.prompt, /2023 edition/); assert.notDeepEqual(a.gate.validation_payload, b.gate.validation_payload);
    for (const it of Object.values(a.gate.validation_payload.buckets || {}).flat()) assert.ok(!a.content.reading_markdown.includes(it), it);
  }
});
test('changes: each names a real lesson and gives both rules and a listed source; lessons outside the list say the same in both', () => {
  const urls = new Set(reg.sources.map(s => s.url)), ids = new Set(changes.map(c => c.lesson)); assert.equal(changes.length, 37);
  for (const c of changes) { assert.ok(index.some(e => e.id === c.lesson), c.lesson); for (const k of ['t', 'was', 'now']) assert.ok(c[k].length > 2, c.t); assert.notEqual(c.was, c.now); assert.ok(c.src.length && c.src.every(s => urls.has(s.url)), c.t); }
  for (const e of index.filter(x => x.id.startsWith('volta.master.') && !x.instead_of && !ids.has(x.id))) assert.doesNotMatch(strings(file(e.id)).join('\n'), /\b20(23|26)\b/, `${e.id} names an edition`);
});
test('2023 wording: every sentence is found once, the right answers stay the right ones, and 2026 comes back untouched', async () => {
  arc.reset(); await load(); const before = structuredClone(arc.modules);
  for (const [id, pairs] of Object.entries(wording)) for (const [was] of pairs) assert.equal(strings(file(id)).reduce((n, s) => n + s.split(was).length - 1, 0), 1, was.slice(0, 50));
  arc.setEdition('2023');
  for (const id of Object.keys(wording)) {
    const a = arc.byId(id), b = file(id), shape = m => m.drills.concat(m.gate).map(q => { const v = q.validation_payload; return [v.accept, v.buckets, v.correct, v.correct_set?.length, v.distractors, v.required_keywords]; });
    assert.deepEqual(shape(a), shape(b), id); assert.deepEqual(a.content.prequestion, b.content.prequestion, 'the guess is the same, so an earlier one still counts'); assert.match(a.content.reading_markdown, /2023 edition/); assert.doesNotMatch(a.gate.prompt, /2026/);
  }
  arc.setEdition('2026'); assert.deepEqual(arc.modules, before); arc.setEdition('1999'); assert.equal(arc.edition(), '2026');
});
test('progress: a pass counts only for its own edition where the test differs, but either one opens the next lesson', async () => {
  arc.reset(); await load(); const H = 'volta.master.house-load', later = 'volta.master.commercial-load'; pass('volta.master.three-phase'); pass(H);
  assert.deepEqual(arc.missingPrereqs(later), []); arc.setEdition('2023'); assert.deepEqual(arc.missingPrereqs(`${later}-2023`), [], 'the 2026 pass opens it'); assert.equal(arc.phase(`${H}-2023`), 'LOCKED'); assert.equal(arc.completion(`${H}-2023`), 0);
  assert.equal(arc.due().some(d => d.id === H), false, 'the other edition asks for no reviews'); arc.setEdition('2026'); assert.equal(arc.due().some(d => d.id === H), true);
  arc.reset(); assert.deepEqual(arc.missingPrereqs('volta.master.plans'), ['volta.master.code']); arc.setEdition('2023'); assert.deepEqual(arc.missingPrereqs('volta.master.plans'), ['volta.master.code-2023'], 'it names the lesson that is on the list');
  arc.reset(); assert.equal(arc.edition(), '2026');
});
test('a 2023 lesson that cannot be loaded is counted in 2023 only, and stops nothing else', async () => {
  arc.reset(); await arc.loadModules(async url => { if (/finding-a-rule-2023/.test(url)) throw new Error('offline'); return json(url); });
  assert.equal(arc.loadProblem, ''); arc.setEdition('2023'); assert.match(arc.loadProblem, /^1 of 127 /); assert.deepEqual(arc.missingPrereqs('volta.master.plans'), ['volta.master.code']); arc.reset(); assert.equal(arc.loadProblem, '');
});
test('if the list of changes cannot be loaded, the course still opens, by the 2026 code', async () => {
  arc.reset(); arc.state.edition = '2023'; await arc.loadModules(async url => { if (/editions/.test(url)) throw new Error('offline'); return json(url); });
  assert.equal(arc.edition(), '2026'); assert.equal(arc.modules.length, index.length); assert.equal(arc.loadProblem, ''); arc.reset();
});
