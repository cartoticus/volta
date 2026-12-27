/* Master electrician theory: every gate and worked example, worked out again from the question's own numbers, and the
   four on-screen models checked by a second method. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BREAKERS, FAULT, LOADS, SYSTEMS, WIRES, dayOf, makeMatch, makePath, makeSplit, makeThree, mostFor, needOf, pathFlows, settlePath, smallest, splitFlows, voltsBetween } from '../js/master.mjs';
import { PLANS } from '../js/master-figures.mjs';
import { figure } from '../js/figures.mjs';
import { LABS, labById } from '../js/labs.mjs';
import { prepare } from '../js/arc.mjs';
import { tidyNumber } from '../js/numeric.mjs';
import { masterDanger } from '../js/ui.mjs';
import { scoreAccuracy } from '../arc/engine/arc-core.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules, lessons = index.filter(m => m.id.startsWith('volta.master.') && !m.instead_of).map(e => json('modules/' + e.file));
const by = slug => lessons.find(m => m.id === 'volta.master.' + slug), read = slug => by(slug).content.reading_markdown, key = slug => by(slug).gate.validation_payload.accept.map(a => a[0]);
const R3 = Math.sqrt(3), up = (list, x) => list.find(s => s >= x - 1e-9), half = x => 10000 + (x - 10000) / 2;
const STANDARD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110, 125, 150, 175, 200, 225, 250, 300, 350, 400, 450, 500, 600, 700, 800, 1000, 1200, 1600, 2000];
/** The gate of a lesson, against numbers worked out here. A string is compared as it stands; every accepted spelling has to be close. */
function gate(slug, want, tol = 0.012) {
  const { accept, slot_labels: labels } = by(slug).gate.validation_payload; assert.equal(accept.length, want.length, slug);
  accept.forEach((keys, i) => { for (const k of keys) typeof want[i] === 'string' ? assert.equal(k, want[i], labels[i]) : assert.ok(Math.abs(Number(k) - want[i]) <= Math.abs(want[i]) * tol, `${slug}, ${labels[i]}: ${k} is not ${want[i]}`); });
}
/** Each number has to be in the lesson, in this order. */
function says(slug, ...values) { let from = 0; const text = read(slug).slice(read(slug).indexOf('## Worked example')); for (const v of values) { const at = text.indexOf(String(v), from); assert.ok(at >= 0, `${slug}: ${v} is not in the example, or is out of order`); from = at; } }

test('plans: the gate answers follow from the drawing\'s own data, and exactly one line disagrees with the plan', () => {
  const word = { R: 'receptacle', L: 'light' }, agree = (P, c) => { const row = P.rows.find(r => r[0] === c.n), room = P.rooms.find(([, x, w]) => c.at[0][0] > x && c.at[0][0] < x + w)[0].toLowerCase(); return row[1].toLowerCase().includes(word[c.kind]) && row[1].toLowerCase().includes(room); };
  assert.ok(PLANS.lesson.out.every(c => agree(PLANS.lesson, c))); const G = PLANS.gate, wrong = G.out.filter(c => !agree(G, c)); assert.equal(wrong.length, 1);
  const lights = G.out.find(c => c.kind === 'L' && c.at.length === 2), four = G.out.find(c => c.n === 4);
  gate('plans', [lights.n, G.rows.find(r => r[0] === lights.n)[2], four.at.length, four.at.length * 180, `LA-${wrong[0].n}`, 'One of two switches for the same light']); assert.equal(lights.sw[0], 'S3');
  const l = PLANS.lesson; for (const c of l.out.filter(x => x.kind === 'R')) assert.equal(l.rows.find(r => r[0] === c.n)[3], c.at.length * 180); says('plans', '360 VA', '360 VA', 'LP-3');
  assert.equal(G.rows.find(r => r[0] === 4)[3], null, 'the drawing does not give the answer away'); assert.doesNotMatch(figure('gate-plan'), />540</);
});
test('three-phase: the gate and the example, from phasors', () => {
  const line = p => Math.hypot(p.A[0] - p.B[0], p.A[1] - p.B[1]), VA = (v, i) => { let s = 0; for (const d of [0, 120, 240]) s += v / R3 * i * Math.cos((d - d) * Math.PI / 180); return s; };
  assert.ok(Math.abs(line(SYSTEMS.wye480.points) - 480) < 1e-9);
  gate('three-phase', [480, 40 / R3, 40, VA(480, 40) / 1000, VA(480, 40) * 0.8 / 1000, 480 * 40 / 208], 0.003);
  says('three-phase', (208 / R3).toFixed(0), (VA(208, 50) / 1000).toFixed(1), (50 / R3).toFixed(1));
});
test('ampacity: crowding, temperature and the terminals, with the lower one winning', () => {
  const crowd = n => (n <= 3 ? 1 : n <= 6 ? 0.8 : n <= 9 ? 0.7 : 0.5), a = n => 130 * 0.87 * crowd(n), count = 2 * 4;      // computers: each neutral counts, the ground wire never does
  gate('ampacity', [count, crowd(count) * 100, a(count), 115, Math.min(a(count), 115), Math.min(a(4), 115)], 0.006); assert.match(by('ampacity').gate.prompt, /four-wire .* mostly computers/);
  says('ampacity', (75 * 0.91 * 0.8).toFixed(1), '65 A', (75 * 0.91).toFixed(0));
});
test('overcurrent: need, next standard size, the round-up rule and its 800 A limit', () => {
  const need = 44 * 1.25 + 10, wires = [['8 AWG', 50], ['6 AWG', 65], ['4 AWG', 85]], wire = wires.find(w => w[1] >= need);
  gate('overcurrent', [need, up(STANDARD, need), wire[0], 'Yes, it is the next standard size up', STANDARD.filter(s => s <= 1140).at(-1), 30], 0); assert.equal(up(STANDARD, wire[1]), up(STANDARD, need), 'the breaker is the next size above the wire');
  assert.equal(32 * 1.25 + 12, 52); says('overcurrent', '52 A', `${up(STANDARD, 52)} A`, '6 AWG');
  const listed = read('overcurrent').match(/15, 20, 25[\d, ]+/)[0].split(', ').map(Number); assert.deepEqual(listed, STANDARD.filter(s => s <= 400));
});
test('branch circuits: each spacing in the gate, measured', () => {
  const far = (length, ...at) => Math.max(...Array.from({ length: length * 20 + 1 }, (_, i) => Math.min(...at.map(x => Math.abs(i / 20 - x)))));
  assert.ok(far(14, 2) > 6 && far(7, 0.2) > 2, 'both of these are too far'); assert.ok(far(5, 2.5) <= 6 && far(4, 2) <= 2, 'and both of these are not');
  assert.ok(far(20, 5, 15) <= 6); assert.equal(far(26, 5, 21), 8, 'the example'); says('branch-circuits', '8 ft');
  const b = by('branch-circuits').gate.validation_payload.buckets; assert.deepEqual(Object.values(b).map(x => x.length), [3, 3, 3, 3]);
});
test('voltage drop: the gate and the example from Ohm\'s law on the whole loop', () => {
  const drop = (ft, a, per1000) => a * per1000 / 1000 * ft + a * per1000 / 1000 * ft, wires = [['8 AWG', 0.778], ['6 AWG', 0.491], ['4 AWG', 0.308]], pickWire = wires.find(w => drop(180, 32, w[1]) <= 240 * 0.03);
  gate('voltage-drop', [drop(180, 32, 0.778), drop(180, 32, 0.778) / 2.4, 7.2, pickWire[0], drop(180, 32, pickWire[1]), R3], 0.02);
  const d = drop(90, 16, 1.98); says('voltage-drop', d.toFixed(1), (d / 1.2).toFixed(1), '3.6 V', (3.6 * 1000 / (2 * 90 * 16)).toFixed(2), drop(90, 16, 1.24).toFixed(2)); assert.ok(drop(90, 16, 1.24) <= 3.6);
});
test('house load: the optional method, in one line of arithmetic', () => {
  const house = (ft, fixed, cool, car = 0) => { const lights = ft * 2, all = lights + 4500 + fixed, cut = Math.min(all, 8000) + Math.max(0, all - 8000) * 0.4, total = cut + cool + car; return [lights, all, cut, total, total / 240, Math.max(100, up(STANDARD, total / 240))]; };
  gate('house-load', house(2400, 12000 + 4500 + 1200 + 5000, 6000, 7200), 0.003);
  says('house-load', ...house(1800, 9600 + 4500 + 4800, 4800).map(x => Math.round(x).toLocaleString('en-US'))); const labels = 1800 * 2 + 4500 + 18900 + 4800; assert.ok(labels / 240 > 130);
});
test('commercial load: the load first, then the size', () => {
  const shop = (ft, n, other) => { const l = ft * 1.9, r = n * 180, cut = half(r), t = l + cut + other, i = v => v / (R3 * 208); return [l, r, cut, t, i(t), i(t + l / 4), up(STANDARD, i(t + l / 4))]; };
  gate('commercial-load', shop(5000, 80, 15000), 0.006);
  const e = shop(3000, 60, 8000); says('commercial-load', '5,700', '10,800', '10,400', '24,100', `${Math.round(e[4])} A`, '25,525', `${Math.round(e[5])} A`, `${e[6]} A`);
});
test('feeder: each leg, the neutral and the ground wire', () => {
  const [v240, a, b, cont] = [56, 48, 40, 60], leg = v240 + Math.max(a, b), need = leg + cont / 4, brk = up(STANDARD, need);
  gate('feeder', [leg, need, brk, [['3 AWG', 100], ['2 AWG', 115], ['1 AWG', 130]].find(w => w[1] >= need)[0], Math.max(a, b), brk <= 100 ? '8 AWG' : '6 AWG'], 0);
  says('feeder', '50 A', '42 A', `${16 * 1.25 + 34} A`, `${up(STANDARD, 54)} A`, '6 AWG', '20 A');
});
test('transformer and fault current: both gates and both examples', () => {
  const kva = R3 * 208 * 160 / 1000, size = [45, 75, 112.5].find(s => s >= kva), amps = (k, v) => k * 1000 / (R3 * v);
  gate('transformer', [kva, size, amps(size, 480), amps(size, 208), 480 / 120, kva / size * 100], 0.004);
  says('transformer', (R3 * 24).toFixed(1), '45 kVA', '92%', `${Math.round(amps(45, 480))} A`, `${Math.round(amps(45, 240))} A`);
  const fault = (k, z) => amps(k, 208) * 100 / z, kA = f => `${[10, 14, 22, 42, 65].find(r => r * 1000 >= f)} kA`;
  gate('fault-current', [amps(112.5, 208), fault(112.5, 3), kA(fault(112.5, 3)), fault(225, 2), kA(fault(225, 2)), 'lower'], 0.004);
  says('fault-current', Math.round(37500 / 240), 40, '6,250', '10 kA'); assert.equal(37500 / 240 * 40, 6250);
});
test('panel space: every line of the gate, by the depth table and the three other sizes', () => {
  const depth = (toGround, facing) => (toGround <= 150 ? 36 : { nothing: 36, grounded: 42, live: 48 }[facing]);
  const LINE = { '120/240 V panel, 32 in. from a brick wall': [120, 'grounded', 32], '480Y/277 V panel, 38 in. from a concrete wall': [277, 'grounded', 38], 'Two 480Y/277 V panels face each other, 44 in. apart': [277, 'live', 44], '120/240 V panel, 40 in. deep, 34 in. wide, and the door opens fully': [120, 'grounded', 40], '480Y/277 V panel, 38 in. from a plasterboard wall on wood studs': [277, 'nothing', 38] };
  const width = { '16 in. panel, with 26 in. clear between two shelves': [16, 26], '36 in. panel, with 32 in. clear in front of it': [36, 32], '28 in. panel at one end of a clear space 30 in. wide': [28, 30] }, b = by('panelboards').gate.validation_payload.buckets, ok = b['Nothing is wrong']; let n = 0;
  for (const [t, [v, f, d]] of Object.entries(LINE)) { assert.equal((d < depth(v, f) ? b['Not deep enough'] : ok).includes(t), true, t); n++; }
  for (const [t, [w, c]] of Object.entries(width)) { assert.equal((c < Math.max(30, w) ? b['Not wide enough, or door blocked'] : ok).includes(t), true, t); n++; }
  for (const t of b['Something in the space above']) { assert.ok(Number(t.match(/(\d) ft above/)[1]) < 6, t); n++; }
  assert.equal(n + 1, Object.values(b).flat().length, 'only the door line is left, and it stops at 70 degrees'); assert.equal(depth(277, 'grounded'), 42); says('panelboards', '36 in.', '37 in.', '42 in.');
});
test('conduit and box fill: both gates and both examples', () => {
  const area = 4 * 0.0824 + 3 * 0.0211 + 0.0366, emt = [['¾ in.', 0.213], ['1 in.', 0.346], ['1¼ in.', 0.598], ['1½ in.', 0.814]].find(e => e[1] >= area);
  gate('conduit-fill', [40, area, emt[0], area / 1.496 * 100, 60, 31], 0.012); assert.ok(Math.abs(0.598 / 1.496 - 0.4) < 0.001);
  says('conduit-fill', '0.1521', '0.1732', '0.213', '32%'); assert.ok(Math.abs(3 * 0.0507 + 0.0211 - 0.1732) < 1e-9 && Math.round(0.1732 / 0.533 * 100) === 32);
  const wires = 4 * 2.25 + 3 * 2, total = wires + 2.25 + 2.25 + 4.5; gate('box-fill', [wires, 2.25, 2.25, 4.5, total, `${up([18, 21, 22.5, 25.5, 30.3], total)} in³`], 0); says('box-fill', '8.00', '2.00 in³', '2.00 in³', '4.00', (8 * 2).toFixed(2));
});
test('three-phase model: every reading in all four systems, and any line can be the high leg', () => {
  const r = (s, a, b, high) => Math.round(voltsBetween(makeThree(s, high), a, b));
  for (const [s, line, n] of [['wye208', 208, 120], ['wye480', 480, 277]]) for (const [a, b] of ['AB', 'BC', 'CA']) { assert.equal(r(s, a, b), line); assert.equal(r(s, a, 'N'), n); }
  for (const high of ['A', 'B', 'C']) { for (const p of ['AB', 'BC', 'CA']) assert.equal(r('high240', p[0], p[1], high), 240); for (const l of 'ABC') assert.equal(r('high240', l, 'N', high), l === high ? 208 : 120, `${l} with ${high} high`); }
  for (const p of ['AB', 'BC', 'CA']) assert.equal(r('delta480', p[0], p[1]), 480); assert.ok(Number.isNaN(voltsBetween(makeThree('delta480'), 'A', 'N')));
});
test('service model: the sides share 240 V by resistance when the neutral breaks, and always add up to it', () => {
  for (let i = 1; i < 8; i++) {
    const on = Object.fromEntries(Object.keys(LOADS).map((k, n) => [k, !!(i >> n & 1)])), g = leg => Object.entries(LOADS).reduce((s, [k, l]) => s + (on[k] && l.leg === leg ? 1 / l.ohms : 0), 0), a = g('A'), b = g('B');
    const whole = splitFlows(makeSplit(on)), broken = splitFlows(makeSplit({ ...on, neutral: false })); assert.ok(Math.abs(whole.neutral - 120 * Math.abs(a - b)) < 0.2); assert.equal(broken.neutral, 0);
    for (const v of Object.values(whole.volts)) assert.ok(v > 119 && v < 121);
    if (a && b) { assert.ok(Math.abs(broken.volts.A - 240 * b / (a + b)) < 1.5); assert.ok(Math.abs(broken.volts.A + broken.volts.B - 240) < 1.5); } else assert.deepEqual([broken.a, broken.b], [0, 0], 'no way back, so no current');
  }
});
test('fault path model: only the ground wire and the jumper together trip the breaker, with or without a rod', () => {
  for (const ground of [true, false]) for (const jumper of [true, false]) for (const rod of [true, false]) {
    const p = makePath({ touch: true, ground, jumper, rod }), f = pathFlows(p), trips = settlePath(p); assert.equal(trips, ground && jumper, JSON.stringify({ ground, jumper, rod }));
    if (!trips) { assert.ok(f.caseVolts > 90, 'the case stays live'); assert.ok(f.fault < FAULT.breaker / 2); assert.equal(f.barVolts > 90, ground, 'with no jumper the ground wire makes the service live too'); }
  }
  const f = pathFlows(makePath({ touch: true, ground: false, rod: true })); assert.ok(Math.abs(f.rod - 120 / (25 + FAULT.far)) < 0.1); assert.equal(settlePath(makePath()), false);
});
test('breaker and wire model: every pair for every load, against the rule written out', () => {
  for (const cont of [0, 24, 32, 40]) for (const other of [6, 10, 14, 38]) {
    const good = WIRES.flatMap((w, i) => BREAKERS.map(b => ({ wire: i, breaker: b }))).filter(x => dayOf(makeMatch(cont, other, x)) === 'good'), need = cont * 1.25 + other, s = smallest(makeMatch(cont, other)); assert.equal(needOf(makeMatch(cont, other)), need);
    for (const { wire, breaker } of good) { assert.ok(breaker >= need && WIRES[wire][1] >= need && breaker <= mostFor(wire)); assert.ok(breaker >= s.breaker && wire >= s.wire); } assert.ok(good.some(x => x.wire === s.wire && x.breaker === s.breaker), `${cont} and ${other}`);
  }
  assert.deepEqual(WIRES.map((_, i) => mostFor(i)), [30, 50, 70, 90, 100], 'the next standard size, and the cap on 10 AWG'); assert.equal(dayOf(makeMatch(0, 30, { wire: 1, breaker: 80 })), 'open');
  assert.equal(dayOf(makeMatch(0, 38, { wire: 0, breaker: 50 })), 'hot'); assert.equal(dayOf(makeMatch(0, 38, { wire: 0, breaker: 30 })), 'trips'); assert.equal(dayOf(makeMatch(40, 0, { wire: 1, breaker: 45 })), 'warm');
});
/* Wayne's rule, 2026-12-22: master electrician topics are theory, with a prominent warning and no hands-on project. */
test('35 lessons, study only: the warning, no real-parts lab, no review claimed, sources for each, and every gate picture also in words', () => {
  assert.equal(lessons.length, 35); for (const re of [/can kill|that kill/, /2023 National Electrical Code/, /not a project to try/, /licensed electricians/, /24 V DC or below/]) assert.match(masterDanger('2023'), re);
  const mine = LABS.filter(l => l.module?.startsWith('volta.master.')); assert.equal(mine.length, 7); for (const l of mine) { assert.equal(l.theory, true, l.id); assert.equal(l.real, undefined, l.id); assert.ok(l.danger.includes(`${Math.max(...l.steps.flatMap(s => (s.board ? [s.board(() => 0.5).volts] : []))).toLocaleString('en-US')} V`), `${l.id}: the banner names the highest voltage`); }
  const reg = json('docs/sources-registry.json');
  for (const m of lessons) {
    assert.equal(m.dag_branch, 'ee.master'); assert.equal(m.provenance.reviewed_by, null, `${m.id}: only a person signs this`); assert.ok(reg.reading[m.id].links.length >= 2 && reg.reading[m.id].not_covered, m.id); assert.deepEqual(index.find(x => x.id === m.id).prerequisites, m.prerequisites);
    for (const [, id] of m.content.reading_markdown.matchAll(/!\[fig:([\w-]+)\]/g)) assert.match(figure(id), /The same diagram in words/, id); if (m.gate.diagram) assert.match(figure(m.gate.diagram), /The same diagram in words/);
    const items = Object.values(m.gate.validation_payload.buckets || {}).flat(); for (const it of items) assert.ok(!m.content.reading_markdown.includes(it), `${m.id}: "${it}" is in the lesson`);
    assert.ok(m.analog_synthesis.prompt.match(/paper|Draw|Sketch|sidewalk|Look around|Find a panel|Do the calculation|Write down/i), m.id); assert.doesNotMatch(m.analog_synthesis.prompt, /\b(install|wire up|connect a|remove the cover|open the panel)\b/i, m.id);
  }
});
test('answers are read with their units, inches and feet included', () => {
  for (const [typed, unit, want] of [['0.43 sq in', 'in²', '0.43'], ['0.43 in^2', 'in²', '0.43'], ['15 cubic inches', 'in³', '15'], ['15 cu. in.', 'in³', '15'], ['6 feet', 'ft', '6'], ['30 inches', 'in', '30'], ['30"', 'in', '30'], ['57,600 VA', 'kVA', '57.6'], ['4.8 kVA', 'VA', '4800'], ['10.4 kA', 'A', '10400']]) assert.equal(tidyNumber(typed, unit).text, want, typed);
  assert.equal(tidyNumber('5 min', 's').ok, false, 'minutes are not milli-inches');
  for (const m of lessons.filter(x => x.gate.type === 'CLOZE')) { const vp = m.gate.validation_payload, p = prepare(m.gate, vp.accept.map((a, i) => a.at(-1) + (vp.slot_options?.[i] || !vp.slot_units?.[i] || vp.slot_units[i] === '1' ? '' : ` ${vp.slot_units[i]}`))); assert.equal(scoreAccuracy('correct_slot_ratio', p.submission).raw_accuracy, 1, m.id); }
});
