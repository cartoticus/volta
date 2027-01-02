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
  slots(by('four-stroke').gate, [3000 / 2, 3000 / 2, 3000 / 2 * 6, 'intake', 'power', 'compression']); says('four-stroke', (2000 / 2).toLocaleString('en-US'), (2000 / 2 * 4).toLocaleString('en-US'), '1,000 rpm'); near(0.015, 60 / 2000 / 2); assert.equal(Math.round(4000 / 60), 67);
  says('timing', (100000 - 88000).toLocaleString('en-US'), 24 * 2, 360 / 48, 360 / 48 * 2); slots(drill('timing', 'd7'), [360 / 40, 360 / 40 * 2, 'the oil level and condition']);
  slots(by('lubrication').gate, [600 / 100, 2400 / 100, 'the sender', 'worn bearings', 'a relief valve stuck open', 'switch the engine off']); says('lubrication', 12, 45, '8 psi', '30 psi', '3 psi', '14 psi'); assert.ok(12 > 8 && 45 > 30 && 3 < 8 && 14 < 30);
  says('cooling', 212 + 16 * 3, 212 + 7 * 3); slots(drill('cooling', 'd7'), [212 + 13 * 3, 212 + 5 * 3, 'a cold engine', 13]); slots(drill('cooling', 'd1'), [3, 'run too cold', 'distilled water']);
  const psi = [190, 186, 184, 130], floor = Math.max(...psi) * 0.9; slots(by('engine-condition').gate, [floor, psi.filter(x => x < floor).length, 'a valve', 'the exhaust valve', 'the rings', 'top dead center']); says('engine-condition', 185 * 0.9); near(145.8, 162 * 0.9); slots(drill('engine-condition', 'd7'), [162 * 0.9, 'the rings', 'switched off']);
  slots(by('fuel').gate, [10 + 13, 1 + 4, 'a vacuum leak', 11 + 10, 'a weak fuel pump', 'takes fuel away']); says('fuel', `+${9 + 15}%`, `+${1 + 3}%`, `+${-1 + 2}%`); slots(drill('fuel', 'd1'), ['added', 6 + 7, 'at idle']);
  says('induction', 18 - 10, (14.7 + 18).toFixed(1), (14.7 + 10).toFixed(1), Math.round((14.7 + 10) / (14.7 + 18) * 100)); slots(drill('induction', 'd7'), [16 - 10, 14.7 + 16, 'off and cool', 'last']); near(1.612, (14.7 + 9) / 14.7);
  says('emissions', (1400 - 60).toLocaleString('en-US')); slots(by('monitors').gate, [9 - 5, 9 - 5 - 1, 'has not finished yet', 'the oxygen sensor monitors', 'the freeze frame', 'has run without a new code']); says('monitors', 3 - 1, '7 of 8');
  assert.equal(Math.round(18 * 0.4912), 9); says('power-brakes', 9 * 70); slots(drill('power-brakes', 'd1'), ['drop a little', 8 * 90, 'service mode']);
});
test('the sums in the transmission, driveline and chassis lessons are right', () => {
  const low = (s, r) => 1 + r / s, second = (s, r) => 1 + s / r, planet = (s, r) => (r - s) / 2, n = x => x.toLocaleString('en-US');
  slots(by('converter').gate, [1900 - 1710, 1710 / 1900 * 100, 'the pump', 'the lock-up clutch', 'does not let go', "the stator's one-way clutch"]); says('converter', 2150 - 1980); slots(drill('converter', 'd7'), [2000 - 1960, 0, 'heat']);
  slots(by('planetary').gate, [low(32, 96), 2800 / low(32, 96), 96 / 32, 'backward', planet(32, 96), 'the clutch that works only in that gear']); says('planetary', low(28, 70), n(3500 / low(28, 70)), second(28, 70), 70 / 28, planet(28, 70)); slots(drill('planetary', 'd7'), [low(40, 80), second(40, 80), 80 / 40, 'larger']);
  says('auto-shift', (2400 / 1500).toFixed(2), (2400 / 1600).toFixed(2)); slots(drill('auto-shift', 'd7'), [2100 / 1400, 'slips', 2100 / 1.25]); slots(drill('auto-shift', 'd1'), ['the engine', 'foams', 'engine codes']);
  says('clutch', n(1900 - 120)); says('axles', 88 / 80); near(88, 5 * 5280 * 12 / 3600); near(55 * 5280 * 12 / 60 / 75, 800 * 0.97, 'axle speed at 55 mph'); slots(drill('axles', 'd1'), ['outer joint', 'inner joint', 'grease']);
  slots(by('differential').gate, [35 / 10, 2 * 260 - 235, 260 * 3.5, 'almost no torque', 'binds', 'work all the time']); says('differential', 2 * 150 - 130, 44 / 11, 150 * 4); slots(drill('differential', 'd7'), [2 * 320 - 290, 320 * 4, 320]);
  says('ride', (26.3 - 25.4).toFixed(1)); slots(drill('ride', 'd7'), [0.7, 'too much', 'probably good', 'left spring']); near(0.7, 27.8 - 27.1); slots(drill('ride', 'd1'), ['spring', 'heat', 'a squeezed spring']);
  says('steering', 16 * 1.5, 2 * 1.5); slots(drill('steering', 'd7'), [18 * 1.5, 18, 1.5, 'an alignment']); slots(drill('steering', 'd1'), ['tie rod', 'wheel bearing or ball joint', 'fluid level']); assert.ok(Math.abs(3 / 25.4 - 1 / 8) < 0.01);
  slots(by('alignment').gate, [0.3 + 0.6, 0.12 - 0.04, 'right', 'toe', 'caster', 'the rear ones']); says('alignment', (0.15 + 0.05).toFixed(2), (0.9 + 0.1).toFixed(1));
  says('wheels', 62 / 31, (62 / 31) ** 2); slots(drill('wheels', 'd1'), ['brake discs', 'front wheels', 2 ** 2]);
});
test('the sums in the electrical, air conditioning and diesel lessons are right', () => {
  const n = x => x.toLocaleString('en-US'), r1 = x => +x.toFixed(1);
  slots(by('charging').gate, [r1(11.4 - 1.5 - 0.4), 'the plus cable and its ends', 1.5 / 150, 'keeps up', 'a diode', 'cranking']); says('charging', r1(10.9 - 0.3 - 2.1), (2.1 / 180).toFixed(3)); slots(drill('charging', 'd1'), ['engine, through a belt', 6 * 2.1, 'power']); slots(drill('charging', 'd7'), [1.2 / 200, 'yes', r1(11 - 0.2 - 1.2)]);
  says('battery', `${Math.round(352 / 640 * 100)}%`); slots(drill('battery', 'd1'), ['negative', 75, 'heat']); const b = by('battery').gate.validation_payload.buckets, share = t => { const [, a, c] = t.match(/(\d+) of (\d+) CCA/) || []; return a / c; };
  for (const t of b['Keep it']) assert.ok(share(t) > 0.9 && parseFloat(t) >= 12.4, t); for (const t of b['Replace it']) assert.ok(share(t) < 0.5, t); for (const t of b['Charge, then test again']) assert.ok(parseFloat(t) < 12.2, t);
  slots(by('lights').gate, [12.5 - 2.5, (12.5 - 2.5) / 12.5 * 100, 'behind the lamp, at its ground', 'open', 'bare metal', 'left to a specialist']); says('lights', r1(12.3 - 4.9), `${Math.round(7.4 / 12.3 * 100)}%`); slots(drill('lights', 'd7'), [9, r1(12.4 - 9), 'good']);
  slots(by('scope').gate, [3 * 1, 5 * 2, 1000 / (5 * 2), 2 / 5 * 100, 'trigger', 'time per square']); says('scope', `${2.5 * 2} V`, `${4 * 5} ms`, `${1000 / 20} Hz`, `${5 / 20 * 100}%`); slots(drill('scope', 'd7'), [2 * 5, 1000 / 10, 50, 'more pulses per second']);
  says('aircon', Math.round(92 * 2.2), 92 * 2.5); slots(drill('aircon', 'd7'), [100 * 2.2, 100 * 2.5, 'condenser and its fan', 'a scale']); says('airflow', 79 - 47); slots(drill('airflow', 'd7'), [85 - 50, 'cold', 'does not follow', 'calibration']);
  slots(by('refrigerant').gate, [20 - 13, (20 - 13) / 20 * 100, 20, 'still a leak', 'needs a certificate', 'a separate container']); says('refrigerant', `${24 - 15} ounces`, `${9 / 24 * 100}%`);
  says('diesel', `${24000 / 32} times`, `${24000 / 3000} times`); slots(by('glow').gate, [12 / 0.8, 3 * 12 / 0.8, 0, 'does its work', 'a low value that looks good', 'warm']); says('glow', `${(12.1 / 5.5).toFixed(1)} A`, `${Math.round(12.1 / 1.1)} A`, (1 / (2 / 1.1 + 1 + 1 / 5.5)).toFixed(1)); slots(drill('glow', 'd7'), [12 / 1.2, 6 * 12 / 1.2, 12 / 12, 'cold']);
  says('aftertreatment', `${5 / 0.04} gallons`, `${n(125 * 20)} miles`); slots(drill('aftertreatment', 'd7'), [6 / 0.03, 200 * 15, 'limits its speed']); assert.equal(Math.round(500 * 1.8 + 32), 932); says('diesel-diag', `${Math.round(1200 / 4500 * 100)}%`);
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
test('the engine jobs: pressure out before a joint is opened, nothing turns without its belt, and no hand on the ignition', () => {
  const parts = id => JOBS[id].steps.flatMap(x => x.parts), when = (id, at) => { const w = makeWalk(id); for (const p of parts(id).slice(0, at)) use(w, p.tool, p.spot.split('|')[0]); return w; };
  for (const id of ['misfire', 'compression']) for (const p of parts(id)) assert.ok(!(p.tool === 'hand' && /^c\d/.test(p.spot)), 'no step touches a coil');
  for (let i = 0; i < parts('misfire').length; i++) for (const c of ['c1', 'c2', 'c3', 'c4']) assert.match(use(when('misfire', i), 'hand', c).say, /Hands off/);
  parts('timing').forEach((p, i) => { const w = when('timing', i), s = stateOf(w); if (/slack|off/.test(s.belt)) assert.match(use(w, 'socket', 'crank').say, /^Stop/); });
  parts('coolant').forEach((p, i) => { const s = stateOf(when('coolant', i)); if (p.tool === 'newclamp') assert.equal(s.psi, 0); if (p.spot === 'cap') assert.equal(s.hot, false); });
  parts('oilpress').forEach((p, i) => { if (p.tool === 'wrench') assert.ok(!stateOf(when('oilpress', i)).run); }); parts('boost').forEach((p, i) => { const s = stateOf(when('boost', i)); if (p.spot === 'joint' && /hand|socket/.test(p.tool)) assert.ok(!s.air && !s.run); });
  for (const id of ['catalyst', 'trims']) parts(id).forEach((p, i) => { if (/light|gasket|torque|smoke|newhose|blockoff/.test(p.tool)) assert.ok(!stateOf(when(id, i)).run, `${id} ${i}`); });
  assert.equal(parts('compression')[0].spot, 'tag'); assert.equal(JOBS.strokes.steps.at(-1).parts[0].set.deg, 720);
});
test('the chassis jobs: stands before hands, the strut spring left alone, and the order of the big nuts', () => {
  const parts = id => JOBS[id].steps.flatMap(x => x.parts), when = (id, at) => { const w = makeWalk(id); for (const p of parts(id).slice(0, at)) use(w, p.tool, p.spot.split('|')[0]); return w; };
  for (const id of ['axle', 'strut', 'tierod']) { const list = parts(id), up = list.findIndex(p => p.tool === 'jack'); assert.equal(list[up + 1].tool, 'stands', `${id}: stands come straight after the jack`); }
  assert.ok(parts('strut').every(p => p.spot !== 'center')); parts('strut').forEach((p, i) => { for (const t of ['socket', 'torque']) assert.match(use(when('strut', i), t, 'center').say, /^Never that one/); });
  const axle = parts('axle').map(p => `${p.tool}>${p.spot}`), at = x => axle.indexOf(x); assert.ok(at('longbar>nut') < at('jack>point') && at('torque>nut') > axle.lastIndexOf('jack>point'), 'the axle nut is turned on the ground'); assert.ok(at('pan>inner') < at('prybar>inner'));
  assert.equal(parts('clutch')[0].tool, 'spray', 'dust is wetted first'); const a = parts('align').map(p => p.spot); assert.ok(a.indexOf('rear') < a.indexOf('steer') && a.indexOf('steer') < a.indexOf('left')); assert.ok(a.indexOf('left|right') < a.indexOf('rear'), 'joints before angles');
});
test('the electrical, air conditioning and diesel jobs: clamps in order, nothing vented, no hand near a fuel jet, and heat only in a safe place', () => {
  const parts = id => JOBS[id].steps.flatMap(x => x.parts), when = (id, at) => { const w = makeWalk(id); for (const p of parts(id).slice(0, at)) use(w, p.tool, p.spot.split('|')[0]); return w; }, each = (id, f) => parts(id).forEach((p, i) => f(p, stateOf(when(id, i)), i));
  const clamps = parts('batt').filter(p => p.tool === 'wrench' && /^(neg|pos)$/.test(p.spot)).map(p => p.spot); assert.deepEqual(clamps, ['neg', 'pos', 'pos', 'neg']); each('batt', (p, s) => { if (p.spot === 'case') assert.ok(!s.neg && !s.pos); });
  each('recover', (p, s, i) => { assert.match(use(when('recover', i), 'hand', 'vent').say, /^Stop\. Letting refrigerant/); assert.notEqual(p.spot, 'vent'); if (p.tool === 'newring') assert.equal(s.psi, 0); if (p.spot === 'charge') assert.ok(s.ring && s.holds); if (p.spot === 'recover') assert.ok(s.card && s.pure); });
  each('rail', (p, s, i) => { for (const t of ['line', 'rail']) assert.match(use(when('rail', i), 'hand', t).say, /^Never/); if (p.tool === 'pan') assert.ok(!s.run); }); each('nostart', (p, s, i) => assert.match(use(when('nostart', i), 'hand', 'pump').say, /^Hands off/));
  each('soot', (p, s, i) => { assert.match(use(when('soot', i), 'defjug', 'fuel').say, /^Stop/); if (p.set.hot || p.spot === 'engine') assert.ok(s.oilok && s.placeok && s.read); }); each('scope', (p, s, i) => assert.match(use(when('scope', i), 'probe', 'coil').say, /^No\./));
  each('aircon', (p, s, i) => { if (p.tool === 'rinse') assert.ok(!s.run); if (p.tool === 'hand') assert.equal(p.spot, 'vent'); for (const t of ['ports', 'valve']) assert.match(use(when('aircon', i), 'hand', t).say, /Never let|Nobody opens/); }); each('crank', (p, s) => { if (p.tool === 'brush') assert.ok(!s.run); });
});
test('left and right: in a car from above that points left, its right side is at the top', () => { for (const [id, j] of Object.entries(JOBS)) for (const [l, r] of [['lf', 'rf'], ['lr', 'rr'], ['left', 'right']]) if (j.spots[l] && j.spots[r]) assert.ok(j.spots[r][2] < j.spots[l][2], `${id}: ${r} is drawn on the wrong side`); });
test('the limits: theory, the factory manual, and nothing that must be left alone', () => {
  assert.match(MANUAL, /theory.*vary by make, model and year.*factory repair manual/s);
  for (const e of index) { const m = by(e.id.split('.').pop()); assert.deepEqual(e.tracks, ['automotive']); assert.equal(m.provenance.reviewed_by, null); assert.match(json('docs/sources-registry.json').reading[m.id].not_covered, /not a repair manual/); }
  for (const l of LABS.filter(x => x.job)) assert.equal(l.real, undefined, `${l.id} is on the screen only`);
  for (const l of LABS) for (const q of l.steps) if (q.tol !== undefined) assert.ok(q.tol > 0 && q.tol <= 0.1, `${l.id}: the tolerance is a share of the answer, not an amount`);
  for (const [id, j] of Object.entries(JOBS)) assert.doesNotMatch(JSON.stringify([j.tools, j.spots]), /airbag|orange|high.voltage|ignition coil|tensioner of the belt/i, id);
});
