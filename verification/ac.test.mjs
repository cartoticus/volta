/* The AC basics lessons: every gate number worked out again from the wave, the house circuit or the power supply. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { EXAMPLE_WAVE, GATE_SUPPLY, GATE_WAVE, LESSON_SUPPLY } from '../js/ac-figures.mjs';
import { heatAC, heatDC, makeScope, matched, readable, rmsOf, scopeArt, sine } from '../js/scope.mjs';
import { EVENTS, flows, houseArt, houseWords, makeHouse, runEvent, settle, trips } from '../js/house.mjs';
import { FAULTS, makeSupply, peakOf, rippleHz, rippleOf, run } from '../js/supply.mjs';
import { context, labById, WAVES } from '../js/labs.mjs';
import { tidyNumber } from '../js/numeric.mjs';
import { figure } from '../js/figures.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const lessons = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.ac.')).map(e => json('modules/' + e.file));
const by = name => lessons.find(m => m.id === `volta.ac.${name}`), near = (x, want, tol = 0.02) => assert.ok(Math.abs(x - want) <= Math.abs(want) * tol + 1e-9, `${x} is not ${want}`);
/** Peak, RMS and period of any function of milliseconds, by sampling it. */
function sampled(f, span) {
  const n = 20000, v = Array.from({ length: n }, (_, i) => f(i / n * span)), ups = v.flatMap((x, i) => (i && v[i - 1] < 0 && x >= 0 ? [i / n * span] : []));
  return { peak: Math.max(...v), low: Math.min(...v), rms: Math.sqrt(v.reduce((s, x) => s + x * x, 0) / n), mean: v.reduce((s, x) => s + x, 0) / n, period: ups[1] - ups[0] };
}

test('lesson 1: the gate and the example are what the drawn wave shows, by sampling it', () => {
  const g = by('what-ac-is').gate.validation_payload.accept, w = sampled(sine(GATE_WAVE.peak, GATE_WAVE.period), GATE_WAVE.period * 5);
  [w.peak, w.peak - w.low, w.period, 1000 / w.period, w.rms, w.rms ** 2 / GATE_WAVE.load].forEach((x, i) => near(Number(g[i][0]), x, 0.015));
  const e = sampled(sine(EXAMPLE_WAVE.peak, EXAMPLE_WAVE.period), EXAMPLE_WAVE.period * 5), text = by('what-ac-is').content.reading_markdown;
  near(e.rms, 21.2); near(1000 / e.period, 100); near(e.mean, 0, 0.02); assert.match(text, /30 V\*\*.*60 V\*\*.*10 ms\*\*.*100 Hz\*\*.*21\.2 V\*\*/s);
  for (const [w2, id] of [[EXAMPLE_WAVE, 'scope-example'], [GATE_WAVE, 'gate-wave']]) { assert.ok(figure(id).includes(`${w2.volts} V per square`) && figure(id).includes(`${w2.ms} ms per square`)); assert.match(figure(id), new RegExp(`is ${w2.peak / w2.volts} squares above`)); assert.match(figure(id), new RegExp(`cycle is ${w2.period / w2.ms} squares`)); }
});
test('scope: the trace is drawn where the numbers say, and hertz are read with their prefixes', () => {
  const ys = art => art.match(/sc-trace" d="M([^"]+)"/)[1].split('L').map(p => Number(p.split(' ')[1])), y = ys(scopeArt({ f: sine(6, 8), volts: 2, ms: 2 }));
  near(120 - Math.min(...y), 90); near(Math.max(...y) - 120, 90);
  assert.equal(readable(makeScope(6, 8)), false, 'the lab starts with a wave that cannot be read'); assert.ok(readable({ ...makeScope(6, 8), volts: 2, ms: 2 })); assert.equal(readable({ ...makeScope(12, 8), volts: 2, ms: 2 }), false, 'clipped');
  const s = makeScope(16, 20); s.dc = rmsOf(16); near(heatAC(s), heatDC(s));
  assert.equal(tidyNumber('0.125 kHz', 'Hz').text, '125'); assert.equal(tidyNumber('1 MHz', 'Hz').text, '1000000'); assert.equal(tidyNumber('125 hertz', 'Hz').text, '125'); assert.equal(tidyNumber('8 ms', 'Hz').text, '8 ms');
});

/* Each line of the gate, as a change to a healthy circuit with a 12 ohm heater. */
const LINE = {
  'the heater is on': { on: true }, 'the heater is on, and the ground wire is broken': { on: true, ground: false }, 'the heater is on, the ground wire is broken, and hot touches the case': { on: true, ground: false, touch: true },
  'the heater is switched off': {}, 'the heater is switched on, but the neutral wire is broken': { on: true, neutral: false }, 'hot touches the case, but the ground wire is broken': { ground: false, touch: true }, 'the heater is off, and hot touches the case': { touch: true }, 'hot touches neutral inside the plug': { solid: true },
};
test('lesson 2: every line of the gate, solved as a circuit', () => {
  const { buckets } = by('hot-neutral-ground').gate.validation_payload; let n = 0;
  for (const [bucket, items] of Object.entries(buckets)) for (const it of items) {
    const [wire, what] = it.split(' wire: '), change = LINE[what]; assert.ok(change, it);
    for (const on of 'on' in change || what.includes('off') ? [change.on ?? false] : [false, true]) {      // where the line does not say, it must not matter
      const a = flows(makeHouse({ load: 12, ...change, on }), true)[wire.toLowerCase()]; assert.equal(a > 100 ? 'Far more than 10 A' : a > 9 && a < 11 ? 'About 10 A' : a < 0.005 ? 'None' : '?', bucket, it); } n++;
  }
  assert.equal(n, 12);
});
test('house: the case, the broken neutral and the person behave as the lesson says', () => {
  const f = over => flows(makeHouse({ on: true, ...over }), true);
  assert.equal(f({}).ground, 0); near(f({}).hot, f({}).neutral, 1e-6); assert.ok(f({ neutral: false }).returnVolts > 119); assert.equal(f({ neutral: false }).hot, 0);
  assert.ok(f({ touch: true, ground: false }).caseVolts > 115); near(f({ touch: true, ground: false }).hot, f({}).hot, 1e-6);
  const p = f({ touch: true, ground: false, person: 'case' }); assert.ok(p.person > 0.05 && p.person < 0.15); near(p.hot - p.neutral, p.person, 1e-3);
  assert.deepEqual(trips(makeHouse({ on: true, touch: true })).map(t => [t.what, t.when]), [['breaker', 'at once']]); assert.deepEqual(trips(makeHouse({ on: true, touch: true, ground: false, person: 'case' })), []);
  const h = makeHouse({ on: true, touch: true }); settle(h); assert.ok(h.tripped); assert.equal(flows(h).hot, 0, 'off after the trip'); assert.match(houseWords(h), /tripped at once.*about \d+0 A/); assert.match(houseArt(h), /about \d+0 A/);
});
test('protection: each event is caught by its own device and by no other', () => {
  const want = { normal: [], overload: ['breaker'], solid: ['breaker'], leak: ['GFCI'], earth: ['GFCI'], across: [], arc: ['AFCI'] };
  for (const id of Object.keys(EVENTS)) { const h = makeHouse({ gfci: true, afci: true }); runEvent(h, id); assert.deepEqual((h.tripped?.by || []).map(b => b.what), want[id], id); const bare = makeHouse(); runEvent(bare, id); assert.deepEqual((bare.tripped?.by || []).map(b => b.what), want[id].filter(w => w === 'breaker'), id); }
});
/* The currents each line of the third gate describes: [amps out, amps missing, sparking, short]. */
const FAULT = { jammed: [28, 0], clamped: [260, 0], 'hair dryers': [35, 0], 'damp drill': [5, 0.012], 'wet floor': [5, 0.03], pump: [5, 0.08], screw: [4, 0, true], crushed: [1, 0, true], sputters: [6, 0, true], boots: [5, 0], paper: [12, 0], 'old lamp': [0, 0] };
test('lesson 3: every line of the gate, put through the rules of the three devices', () => {
  const { buckets } = by('protection').gate.validation_payload, used = new Set();
  for (const [bucket, items] of Object.entries(buckets)) for (const it of items) {
    const keys = Object.keys(FAULT).filter(k => it.includes(k)); assert.equal(keys.length, 1, it); used.add(keys[0]);
    const [out, missing, arc] = FAULT[keys[0]], by = trips(makeHouse({ gfci: true, afci: true, arc }), { hot: out, neutral: out - missing }).map(t => t.what);
    assert.deepEqual(by, bucket === 'None of them' ? [] : [bucket === 'Breaker' ? 'breaker' : bucket], it);
  }
  assert.equal(used.size, 12);
});
test('lesson 4: the gate and the example, from a supply stepped through time', () => {
  const g = by('power-supplies').gate.validation_payload.accept, G = GATE_SUPPLY, s = makeSupply({ volts: G.volts, hz: G.hz, ratio: G.ratio, out: G.out, farads: 2200e-6 }), r = run(s);
  assert.equal(G.turns[0] / G.turns[1], G.ratio); near(peakOf(r.B) / Math.SQRT2, Number(g[0][0])); near(peakOf(r.B), Number(g[1][0])); near(peakOf(r.C), Number(g[2][0])); assert.equal(rippleHz(r.C, G.hz), Number(g[3][0])); near(G.second / G.ratio * 1000, Number(g[4][0]));
  assert.ok(figure('gate-supply').includes('1,200') && figure('gate-supply').includes('50 Hz'));
  const e = run(makeSupply({ ...LESSON_SUPPLY })); near(peakOf(e.B), 17); near(peakOf(e.C), 15.6); assert.equal(rippleHz(e.C, 60), 120); assert.equal(Math.min(...e.D), 9);
  const seen = fault => { const x = run({ ...s, fault }); return { zero: Math.min(...x.C) < 0.01, rate: rippleHz(x.C, G.hz), more: rippleOf(x.C) > 1.5 * rippleOf(r.C), dead: peakOf(x.C) === 0, out: peakOf(x.D) }; };
  const cap = seen('cap'), diode = seen('diode'); assert.ok(cap.zero && cap.rate === 100 && !cap.dead); assert.equal(g[5][0], 'The capacitor is open'); assert.ok(diode.rate === 50 && diode.more); assert.equal(g[6][0], 'One diode is open');
  assert.ok(seen('winding').dead); assert.ok(!seen('regulator').more && seen('regulator').out === 0 && seen('regulator').rate === 100);
});
test('adapter lab: each hidden fault can be told from the others at the four points', () => {
  const mark = f => { const r = run(makeSupply({ fault: f, farads: 2200e-6 })); return [peakOf(r.B) > 1, rippleHz(r.C, 60), Math.min(...r.C) > 1, peakOf(r.D) > 1].join(); };
  assert.equal(new Set(['', ...Object.keys(FAULTS)].map(mark)).size, 5);
  for (const step of labById('inside-an-adapter').steps.filter(s => s.kind === 'choice')) for (const x of [0, 0.99]) { const b = step.board(() => x); assert.ok(step.options(b).includes(step.want(b))); }
});
test('three wires lab: the breaker trips again while the fault is still there, and a step needs the fault it names', () => {
  const lab = labById('three-wires'), b = lab.steps[0].board(); Object.assign(b.house, { on: true, touch: true }); settle(b.house); b.house.tripped = null; assert.ok(settle(b.house));
  Object.assign(b.house, { tripped: null, touch: false, ground: false }); assert.equal(lab.steps[4].test(context(b)), false, 'a broken ground wire with no fault does not count');
});
test('no number in a gate can be read off its own lesson, and no lesson suggests working on household wiring', () => {
  for (const [name, taken] of [['what-ac-is', ['125 Hz', '4.2', '8 ms', '12 V']], ['power-supplies', ['14.1', '12.7', '25 mA', '100 humps', '240 V']], ['hot-neutral-ground', ['10 A']]]) for (const t of taken) assert.ok(!new RegExp(`(?<![\\d.])${t.replace('.', '\\.')}`).test(by(name).content.reading_markdown.replace(/12 V RMS|12 × 1/g, '')), `${name}: ${t}`);
  for (const m of lessons) { assert.equal(m.dag_branch, 'ee.ac'); const lab = labById(['read-a-wave', 'three-wires', 'what-trips', 'inside-an-adapter'][lessons.indexOf(m)]); assert.equal(lab.module, m.id); assert.equal(lab.real, undefined, 'on the screen only'); assert.equal(!!lab.theory, m !== lessons[0]); }
});
test('scope lab: every wave it can pick has one DC setting that matches, and it is the one with the closest heat', () => {
  for (const [peak, period] of WAVES) {
    const at = Array.from({ length: 41 }, (_, i) => ({ ...makeScope(peak, period), dc: i / 2 })), ok = at.filter(matched), gap = s => Math.abs(heatDC(s) - heatAC(s));
    assert.equal(ok.length, 1, `${peak} V`); assert.equal(gap(ok[0]), Math.min(...at.map(gap)), `${peak} V`);
  }
});
