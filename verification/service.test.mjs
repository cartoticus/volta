/* The automotive service lessons: every sum in a gate and in a worked example worked out again, and every walkthrough
   played through, with wrong moves tried at each point. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JOBS, MANUAL, anyOrder, makeWalk, stateOf, use } from '../js/service.mjs';
import { SCENE_IDS, TOOL_IDS, sceneArt, toolArt } from '../js/service-art.mjs';
import { LABS } from '../js/labs.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.service.')), by = slug => json('modules/' + index.find(m => m.id === 'volta.service.' + slug).file);
const near = (x, want, note = '') => assert.ok(Math.abs(x - want) <= Math.abs(want) * 0.01 + 1e-9, `${note} ${x} is not ${want}`);
function slots(spec, want) { const { accept, slot_labels: l } = spec.validation_payload; assert.equal(accept.length, want.length); accept.forEach(([k], i) => (typeof want[i] === 'string' ? assert.equal(k, want[i], l[i]) : near(Number(k), want[i], l[i]))); }
const drill = (slug, tier) => by(slug).drills.find(d => d.id.includes(`.${tier}.`));
/** Each number has to be in the worked example, in this order. */
function says(slug, ...values) { let from = 0; const text = by(slug).content.reading_markdown.split('## Worked example')[1]; for (const v of values) { const at = text.indexOf(String(v), from); assert.ok(at >= 0, `${slug}: ${v} is not in the example, or is out of order`); from = at; } }

test('the sums in the lessons, their gates and their reviews are right', () => {
  says('lifting', (3400 * 0.4).toLocaleString('en-US'));
  slots(by('fluids').gate, [48500 - 44000, 6000 - 4500, 1500 / 500, 3 < 6 - 2 ? 'the miles' : 'the months', 5 + 1 / 12 > 5 ? 'due now' : '', 1500 / 200 < 4 ? 'the miles' : 'the months']);
  says('fluids', (61200 - 55000).toLocaleString('en-US'), (7500 - 6200).toLocaleString('en-US'), 12 - 5); assert.ok(1300 / 1000 < 7);
  slots(by('tires').gate, [225 * 0.45, 17, 'February 2022', 36 - (70 - 30) / 10, 'add air, up to the label', 'wheel alignment']); assert.equal(new Date(2022, 0, 4 + 7 * 7).getMonth(), 1);
  slots(drill('tires', 'd7'), [245 * 0.4, 40, 38 - 31]); says('tires', 215 * 0.6, 35 - 27, (35 - 27) * 10); near(113, 205 * 0.55);
  says('tpms', 40 * 0.75, (40 - 30) / 2, 40 - 2 * 4); slots(drill('tpms', 'd7'), [44 * 0.75, 44 - 33, 'a monthly check with a gauge']);
  const P = 60 * 5 / 0.75; slots(by('hydraulics').gate, [60 * 5, P, P * 3, 'a shorter way', 'air in the lines', 'the other circuit']); says('hydraulics', 50 * 4, 200 / 1, 200 * 2.5, 200 * 0.6); slots(drill('hydraulics', 'd1'), ['air in the lines', 'water', 800 / 2]);
  says('discs', 11 - 6, (40000 / 5).toLocaleString('en-US'), 6 - 3, (3 * 8000).toLocaleString('en-US'), (24.1 - 23).toFixed(1)); slots(drill('discs', 'd1'), [(60 / 20) ** 2, 'the sliding caliper', 'a wet cloth']); slots(drill('discs', 'd7'), [30000 / (12 - 7), 6000 * (7 - 3), 21.8 < 22 ? 'replaced' : 'kept']);
  assert.equal(Math.round(18 * 0.4912), 9); says('power-brakes', 9 * 70); slots(drill('power-brakes', 'd1'), ['drop a little', 8 * 90, 'service mode']);
});
test('tire pressure gate: the lamp\'s limit sorts the readings', () => {
  const limit = 36 * 0.75, b = by('tpms').gate.validation_payload.buckets, psi = list => list.flatMap(t => [...t.matchAll(/measures (\d+)/g)].map(m => +m[1]));
  assert.ok(psi(b['A tire needs air or repair']).every(x => x <= limit)); assert.ok(psi(b['Works as designed']).every(x => x > limit));
});
test('every walkthrough can be finished, only in its own order, and the picture follows', () => {
  assert.deepEqual(LABS.filter(l => l.job).map(l => l.job).sort(), Object.keys(JOBS).sort());
  for (const [id, j] of Object.entries(JOBS)) {
    const w = makeWalk(id); let picture = sceneArt(j.scene, stateOf(w)).replace(/sv\d+/g, ''), changes = 0;
    for (const [n, x] of j.steps.entries()) for (const [k, p] of x.parts.entries()) {
      assert.equal(w.at, n); const fits = (t, s) => (anyOrder(id, n) ? x.parts.filter((_, i) => !w.got.includes(i)) : [p]).some(q => q.tool === t && q.spot.split('|').includes(s));
      for (const t of Object.keys(j.tools)) for (const s of Object.keys(j.spots)) if (!fits(t, s)) { const before = JSON.stringify(w), r = use(w, t, s); assert.equal(r.ok, false, `${id} ${n + 1}: ${t} on ${s}`); assert.ok(r.say.length > 15); assert.equal(JSON.stringify(w), before); }
      const r = use(w, p.tool, p.spot.split('|').at(-1)); assert.ok(r.ok, `${id} ${x.title} ${k}`); assert.equal(r.say, p.say);
      const next = sceneArt(j.scene, stateOf(w)).replace(/sv\d+/g, ''); assert.doesNotMatch(next, /undefined|NaN|\[object/, `${id} ${n + 1}`); if (next !== picture) changes++; picture = next;
    }
    assert.equal(w.at, j.steps.length); assert.equal(use(w, Object.keys(j.tools)[0], Object.keys(j.spots)[0]).ok, false); assert.ok(changes >= j.steps.length - 4, `${id}: only ${changes} moves change the picture`);
  }
});
test('every warning in a walkthrough can come up, and every tool has a drawing and a use', () => {
  for (const [id, j] of Object.entries(JOBS)) {
    assert.ok(SCENE_IDS.includes(j.scene)); const seen = new Set(), used = new Set(), w = makeWalk(id);
    for (const x of j.steps) { for (const p of x.parts) { used.add(p.tool); for (const s of p.spot.split('|')) assert.ok(j.spots[s], `${id} ${s}`); assert.ok(j.tools[p.tool], `${id} ${p.tool}`);
      for (const t of Object.keys(j.tools)) for (const s of Object.keys(j.spots)) { const c = structuredClone(w), r = use(c, t, s); if (!r.ok) seen.add(r.say); } assert.ok(use(w, p.tool, p.spot.split('|')[0]).ok); }
      for (const k of ['title', 'ask', 'hint', 'words']) assert.ok(x[k], `${id} ${k}`); }
    for (const [, tools, spots, say] of j.traps) { assert.ok(seen.has(say), `${id}: "${say}" never shows`); for (const t of tools.split('|')) assert.ok(j.tools[t], `${id} ${t}`); for (const s of spots.split('|')) assert.ok(j.spots[s], `${id} ${s}`); }
    for (const t of Object.keys(j.tools)) { assert.ok(TOOL_IDS.includes(t), t); assert.doesNotMatch(toolArt(t), /undefined/); assert.ok(used.has(t), `${id}: ${t} is never the right tool`); }
    const S = Object.entries(j.spots); for (const [a, [, x, y, r]] of S) { assert.ok(x - r >= -2 && x + r <= 362 && y - r >= -2 && y + r <= 304, `${id} ${a} is off the picture`); for (const [b, [, u, v]] of S) if (a !== b) assert.ok(Math.hypot(x - u, y - v) > 24, `${id}: ${a} and ${b} are too close to tap`); }
  }
});
test('the order that keeps people safe', () => {
  const before = (id, a, b) => { const at = f => JOBS[id].steps.flatMap(x => x.parts).findIndex(f); const [i, k] = [at(a), at(b)]; assert.ok(i >= 0 && k >= 0 && i < k, id); }, on = (t, s) => p => p.tool === t && p.spot.split('|').includes(s);
  before('lift', on('chocks', 'rear'), on('jack', 'cross')); before('lift', on('stands', 'points'), on('hand', 'body')); before('wheel', on('lug', 'n1'), on('jack', 'point')); before('wheel', on('stands', 'frame'), on('hand', 'tire')); before('oil', on('torque', 'plug'), on('oil', 'cap')); before('oil', on('oil', 'cap'), on('key', 'engine'));
  before('pads', on('spray', 'disc'), on('wrench', 'bolt')); assert.ok(JOBS.pads.steps.at(-1).parts.some(p => p.tool === 'foot')); assert.ok(JOBS.bleed.steps.at(-1).parts.some(p => p.tool === 'foot'));
  const star = JOBS.wheel.steps.at(-1).parts.map(p => +p.spot[1]); star.forEach((n, i) => { const m = star[(i + 1) % 5]; assert.equal((m - n + 5) % 5, 2, 'each nut is two along from the last'); });
  const w = makeWalk('lift'); for (const m of [['hand', 'cabin'], ['chocks', 'rear'], ['jack', 'cross']]) use(w, ...m); assert.match(use(w, 'hand', 'points').say, /Only the jack holds/);
});
test('the limits: theory, the factory manual, and nothing that must be left alone', () => {
  assert.match(MANUAL, /theory.*vary by make, model and year.*factory repair manual/s);
  for (const e of index) { const m = by(e.id.split('.').pop()); assert.deepEqual(e.tracks, ['automotive']); assert.equal(m.provenance.reviewed_by, null); assert.match(json('docs/sources-registry.json').reading[m.id].not_covered, /not a repair manual/); }
  for (const l of LABS.filter(x => x.job)) assert.equal(l.real, undefined, `${l.id} is on the screen only`);
  for (const [id, j] of Object.entries(JOBS)) assert.doesNotMatch(JSON.stringify([j.tools, j.spots]), /airbag|orange|high.voltage|ignition coil|tensioner of the belt/i, id);
});
