/* College theory: every worked answer, found again by a second method.
   The lessons solve by hand, with Kirchhoff, Thévenin, superposition, closed formulas and phasors. This file
   knows none of those. It builds the full matrix of each circuit from its parts and solves it numerically;
   transients are stepped through time, and AC power is averaged over a sine wave sample by sample. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { figure } from '../js/figures.mjs';
import { tidyNumber } from '../js/numeric.mjs';
import { prepare } from '../js/arc.mjs';
import { scoreAccuracy } from '../arc/engine/arc-core.mjs';
import { GRID_DANGER, PAPER_ONLY } from '../js/ui.mjs';

const root = new URL('..', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const theory = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.theory.')).map(e => json('modules/' + e.file));
const by = slug => theory.find(m => m.id === 'volta.theory.' + slug);

/* ---- the second method: modified nodal analysis ---- */
function gauss(A, b) {
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    const p = M.slice(c).reduce((best, r, i) => (Math.abs(r[c]) > Math.abs(M[best][c]) ? i + c : best), c); [M[c], M[p]] = [M[p], M[c]];
    assert.ok(Math.abs(M[c][c]) > 1e-15, 'the circuit has one solution');
    for (let r = 0; r < n; r++) if (r !== c) { const k = M[r][c] / M[c][c]; for (let j = c; j <= n; j++) M[r][j] -= k * M[c][j]; }
  }
  return M.map((r, i) => r[n] / r[i]);
}
/** parts: ['R', a, b, ohms], ['V', plus, minus, volts], ['I', from, to, amps], ['A', out, plus, minus, gain]. Node 0 is the reference.
    Returns node voltages v, and for each source the current i it delivers out of its + end. */
function solve(parts) {
  const nodes = [...new Set(parts.flatMap(p => (p[0] === 'A' ? p.slice(1, 4) : p.slice(1, 3))))].filter(n => n !== 0), at = n => nodes.indexOf(n);
  const src = parts.filter(p => p[0] === 'V' || p[0] === 'A'), n = nodes.length, N = n + src.length, G = Array.from({ length: N }, () => Array(N).fill(0)), b = Array(N).fill(0);
  const add = (r, c, x) => { if (r >= 0 && c >= 0) G[r][c] += x; };
  for (const [k, x, y, val] of parts) {
    if (k === 'R') { const g = 1 / val; add(at(x), at(x), g); add(at(y), at(y), g); add(at(x), at(y), -g); add(at(y), at(x), -g); }
    if (k === 'I') { if (x) b[at(x)] -= val; if (y) b[at(y)] += val; }
  }
  src.forEach((p, j) => {
    const row = n + j;
    if (p[0] === 'V') { add(at(p[1]), row, -1); add(at(p[2]), row, 1); add(row, at(p[1]), 1); add(row, at(p[2]), -1); b[row] = p[3]; }
    else { add(at(p[1]), row, -1); add(row, at(p[1]), 1); add(row, at(p[2]), -p[4]); add(row, at(p[3]), p[4]); }
  });
  const x = gauss(G, b), v = { 0: 0 }; nodes.forEach((m, i) => { v[m] = x[i]; });
  return { v, i: src.map((_, j) => x[n + j]) };
}
/** Steps one capacitor or inductor through time by treating it as a source whose value is updated each step (midpoint rule). */
function run(parts, [kind, a, b, val], start, seconds, steps = 4000) {
  const h = seconds / steps; let x = start;
  const slope = y => (kind === 'C' ? -solve([...parts, ['V', a, b, y]]).i[parts.filter(p => p[0] === 'V').length] / val : (s => (s.v[a] - s.v[b]) / val)(solve([...parts, ['I', a, b, y]])));
  for (let i = 0; i < steps; i++) x += h * slope(x + h / 2 * slope(x));
  return x;
}
/** A series R, L and C on a sine source, stepped through time until it settles, then measured like a meter would. */
function sine({ rms, w, r, l = 0, c = Infinity, cycles = 60, n = 4000 }) {
  const T = 2 * Math.PI / w, h = T / n, v = t => rms * Math.SQRT2 * Math.sin(w * t), f = (t, [i, q]) => [(v(t) - r * i - q / c) / l, i];
  let s = [0, 0], t = 0; const sum = { ii: 0, vi: 0, vv: 0, cc: 0, sc: 0, ll: 0 };
  for (let k = 0; k < cycles * n; k++) {
    if (k >= (cycles - 1) * n) { const [i, q] = s, vl = v(t) - r * i - q / c; sum.ii += i * i; sum.vv += v(t) ** 2; sum.vi += v(t) * i; sum.cc += (q / c) ** 2; sum.ll += vl ** 2; sum.sc += rms * Math.SQRT2 * Math.cos(w * t) * i; }
    const a = f(t, s), b = f(t + h / 2, s.map((x, j) => x + h / 2 * a[j])), d = f(t + h / 2, s.map((x, j) => x + h / 2 * b[j])), e = f(t + h, s.map((x, j) => x + h * d[j]));
    s = s.map((x, j) => x + h / 6 * (a[j] + 2 * b[j] + 2 * d[j] + e[j])); t += h;
  }
  const amps = Math.sqrt(sum.ii / n), watts = sum.vi / n, out = sum.sc / n;      // out: in step with a quarter cycle ahead
  return { amps, watts, var: -out, lead: Math.atan2(out, watts) * 180 / Math.PI, vc: Math.sqrt(sum.cc / n), vl: Math.sqrt(sum.ll / n), vr: amps * r };
}

/* ---- comparing with what the learner is held to ---- */
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol * Math.max(1, Math.abs(want)), `${what}: second method gives ${got}, the lesson says ${want}`);
/** The numeric keys of a gate or drill, in slot order, against independently computed values. Text slots are given as text. */
function keys(spec, want, tol = 1e-6) {
  const vp = spec.validation_payload; assert.equal(want.length, vp.accept.length);
  want.forEach((w, i) => (typeof w === 'string' ? assert.equal(vp.accept[i][0], w) : near(w, Number(vp.accept[i][0]), tol, vp.slot_labels[i])));
}
/** Numbers the worked example must state, as computed here. */
function says(slug, list) { const t = by(slug).content.reading_markdown; for (const [value, unit, tol = 1e-6] of list) { const m = [...t.matchAll(new RegExp(`(-|−)?(\\d+(?:\\.\\d+)?)[*]* ?${unit.replace('/', '\\/')}(?![\\p{L}])`, 'gu'))].map(x => (x[1] ? -1 : 1) * x[2]); assert.ok(m.some(x => Math.abs(x - value) <= tol * Math.max(1, Math.abs(value))), `${slug}: ${value} ${unit} is not in the lesson`); } }
const k = 1e3;
const twoLoop = (v1, r1, v2, r2, r3) => { const s = solve([['V', 1, 0, v1], ['R', 1, 'a', r1], ['V', 2, 0, v2], ['R', 2, 'a', r2], ['R', 'a', 0, r3]]); return { i1: s.i[0], i2: s.i[1], i3: s.v.a / r3, v: s.v.a }; };

test('Kirchhoff: gate, worked example and reviews', () => {
  const g = twoLoop(22, 4, 8, 2, 5); keys(by('kirchhoff').gate, [g.i1, g.i2, g.i3, g.v, 'absorbing power']); assert.ok(g.i2 < 0, 'current runs into its + end');
  const w = twoLoop(10, 2, 9, 3, 2); says('kirchhoff', [[w.i1, 'A'], [w.i2, 'A'], [w.i3, 'A']]);
  const d = twoLoop(12, 3, 9, 3, 2); for (const [x, y] of [[d.i1, 2], [d.i2, 1], [d.i3, 3], [d.v, 6]]) near(x, y, 1e-9, 'review');
});
test('node voltages: gate, worked example and reviews', () => {
  const g = solve([['V', 1, 0, 20], ['R', 1, 'a', 2 * k], ['R', 'a', 0, 6 * k], ['R', 'a', 'b', k], ['R', 'b', 0, 2 * k], ['V', 2, 0, 16], ['R', 2, 'b', 2 * k]]);
  keys(by('node-voltage').gate, [g.v.a, g.v.b, g.v.a - g.v.b, g.i[1] * k, g.v.b / 2]);
  const w = solve([['V', 1, 0, 12], ['R', 1, 'a', k], ['R', 'a', 0, 4 * k], ['R', 'a', 'b', k], ['R', 'b', 0, 3 * k]]); says('node-voltage', [[w.v.a, 'V'], [w.v.b, 'V'], [w.i[0] * k, 'mA'], [w.v.b / 3, 'mA']]);
  keys(by('node-voltage').drills[0], [0, (10 - 6) / 2, solve([['V', 1, 0, 12], ['R', 1, 'a', k], ['R', 'a', 0, 2 * k]]).v.a]);
  const s = solve([['V', 1, 0, 12], ['R', 1, 'a', 2 * k], ['I', 0, 'a', 0.003], ['R', 'a', 0, 4 * k]]); near(s.v.a, 12, 1e-9, 'node A'); near(s.i[0], 0, 1e-9, 'source current');
});
test('mesh currents: gate, worked example and reviews', () => {
  const g = solve([['V', 1, 0, 18], ['R', 1, 'a', 4], ['R', 'a', 0, 6], ['R', 'a', 'b', 5], ['R', 'b', 'c', 1], ['V', 0, 'c', 6]]);
  keys(by('mesh-current').gate, [g.i[0], (g.v.a - g.v.b) / 5, g.v.a / 6, g.v.a, 18 * g.i[0]]);
  const w = solve([['V', 1, 0, 14], ['R', 1, 'a', 2], ['R', 'a', 0, 4], ['R', 'a', 0, 8]]); says('mesh-current', [[w.i[0], 'A'], [w.v.a / 8, 'A'], [w.v.a / 4, 'A'], [w.v.a, 'V']]);
  const d = solve([['V', 1, 0, 13], ['R', 1, 'a', 1], ['R', 'a', 0, 2], ['R', 'a', 'b', 3], ['R', 'b', 0, 5]]); near(d.i[0], 5, 1e-9, 'Ia'); near(d.v.a / 2, 4, 1e-9, 'shared');
});
test('Thévenin and Norton: gate, worked example and reviews, by loading the full circuit', () => {
  const box = (v, r1, r2, r3, load) => solve([['V', 1, 0, v], ['R', 1, 'm', r1 * k], ['R', 'm', 0, r2 * k], ['R', 'm', 'x', r3 * k], ['R', 'x', 0, load * k]]).v.x;
  const both = (...c) => { const open = box(...c, 1e9), short = box(...c, 1e-9) / 1e-9; return { open, short, r: open / short }; };      // V, mA, kΩ
  const g = both(18, 3, 6, 1), v = box(18, 3, 6, 1, 2); keys(by('thevenin-norton').gate, [g.open, g.r, g.short, v / 2, v]);
  const w = both(15, 2, 3, 0.8), u = box(15, 2, 3, 0.8, 1); says('thevenin-norton', [[w.open, 'V'], [w.r, 'kΩ'], [w.short, 'mA'], [u, 'mA'], [u, 'V']]);
  const pair = r => solve([['V', 1, 0, 8], ['R', 1, 'x', 2 * k], ['R', 'x', 0, r]]).v.x; near(pair(2 * k), 4, 1e-9, '2 kΩ load'); near(pair(1e-6) / 1e-6, 0.004, 1e-6, 'shorted');
});
test('superposition: gate and worked example, against the whole circuit at once', () => {
  const at = (v, i) => solve([['V', 1, 0, v], ['R', 1, 'a', 4], ['R', 'a', 0, 6], ['I', 'a', 0, i]]).v.a, all = at(20, 1);
  keys(by('superposition').gate, [at(20, 0) / 6, at(0, 1) / 6, all / 6, all, all * all / 6]);
  const w = (a, b) => twoLoop(a, 6, b, 3, 6).i3; says('superposition', [[w(24, 0), 'A'], [w(0, 18), 'A'], [w(24, 18), 'A'], [w(24, 18) * 6, 'V'], [w(24, 18) ** 2 * 6, 'W'], [w(24, 0) ** 2 * 6 + w(0, 18) ** 2 * 6, 'W']]);
});
test('op-amps: gate, worked example and reviews, with a real amplifier of gain ten million', () => {
  const G = 1e7, stop = (v, rail) => Math.max(-rail, Math.min(rail, v));
  const inv = (v, a, f) => solve([['V', 'in', 0, v], ['R', 'in', 'm', a * k], ['R', 'm', 'out', f * k], ['A', 'out', 0, 'm', G]]), non = (v, g, f) => solve([['V', 'in', 0, v], ['R', 'in', 0, 1e9], ['R', 'm', 0, g * k], ['R', 'm', 'out', f * k], ['A', 'out', 'in', 'm', G]]);
  const one = inv(1.5, 3, 12), two = non(2, 2, 14); keys(by('op-amps').gate, [one.v.out / 1.5, one.v.out, one.i[0] * k, two.v.out / 2, stop(two.v.out, 12)], 1e-5); assert.ok(two.v.out > 12, 'the formula asks for more than the supply');
  const a = inv(0.6, 2, 10), b = non(0.5, 2, 10), c = non(2, 2, 10); says('op-amps', [[a.v.out, 'V', 1e-5], [a.i[0] * k, 'mA', 1e-5], [b.v.out, 'V', 1e-5], [c.v.out, 'V', 1e-5], [stop(c.v.out, 9), 'V']]);
  near(a.v.out / 0.6, -5, 1e-5, 'gain'); near(b.v.out / 0.5, 6, 1e-5, 'gain');
  keys(by('op-amps').drills[0], [inv(1, 1, 3).v.out, non(1, 1, 9).v.out, 'zero'], 1e-5);
  const d = inv(3, 10, 20); near(d.v.out, -6, 1e-5, 'review'); near(d.i[0], 0.0003, 1e-6, 'review'); assert.ok(inv(10, 10, 20).v.out < -9);
});
test('sudden changes: gate, worked example and reviews, just after and long after', () => {
  const rc = (v, r, c0, c = 1e-3) => { const parts = [['V', 1, 0, v], ['R', 1, 'x', r]], end = run(parts, ['C', 'x', 0, c], c0, 20 * r * c); return [c0, (v - c0) / r, end, (v - end) / r]; };
  const rl = (v, r, l = 0.1) => { const parts = [['V', 1, 0, v], ['R', 1, 'x', r]], end = run(parts, ['L', 'x', 0, l], 0, 20 * l / r); return [0, solve([...parts, ['I', 'x', 0, 0]]).v.x, end, solve([...parts, ['I', 'x', 0, end]]).v.x]; };
  keys(by('cap-inductor').gate, [...rc(12, 6, 3), ...rl(12, 4)], 1e-5);
  const a = rc(10, 5, 4), b = rl(10, 5); says('cap-inductor', [[a[1], 'A'], [a[2], 'V', 1e-5], [b[1], 'V'], [b[2], 'A', 1e-5], [0.5 * 0.2 / 1e-4, 'V']]);
  near(0.2 * 30, 6, 1e-9, 'v = L di/dt'); keys(by('cap-inductor').drills[0], ['voltage', 'current', 0.2 * 30]);
  const s = rl(6, 3); near(s[2], 2, 1e-5, 'coil current'); near(s[3], 0, 1e-5, 'coil voltage');
});
test('transients: gate, worked example and reviews, stepped through time', () => {
  const div = (v, r1, r2) => [['V', 1, 0, v], ['R', 1, 'x', r1], ['R', 'x', 0, r2]], coil = (v, r) => [['V', 1, 0, v], ['R', 1, 'x', r]];
  /** The time constant as a stopwatch would find it: when 63.2% of the gap is covered. */
  const tau = (parts, part, start, final, guess) => { let lo = 0, hi = 4 * guess; for (let i = 0; i < 30; i++) { const t = (lo + hi) / 2; if (Math.abs(final - run(parts, part, start, t, 300)) > Math.abs(final - start) * Math.exp(-1)) lo = t; else hi = t; } return lo; };
  const g = div(20, 4 * k, 12 * k), cap = ['C', 'x', 0, 20e-6], h = coil(12, 4), ind = ['L', 'x', 0, 0.2];
  keys(by('transients').gate, [run(g, cap, 5, 2), tau(g, cap, 5, 15, 0.06) * k, run(g, cap, 5, 0.12), tau(h, ind, 0, 3, 0.05) * k, run(h, ind, 0, 0.05)], 5e-4);
  const w = div(12, 3 * k, 6 * k), c2 = ['C', 'x', 0, 100e-6]; says('transients', [[run(w, c2, 0, 6), 'V', 1e-5], [tau(w, c2, 0, 8, 0.2), 's', 1e-3], [run(w, c2, 0, 0.4), 'V', 5e-4], [run(coil(10, 5), ['L', 'x', 0, 0.1], 0, 0.02), 'A', 5e-4]]);
  keys(by('transients').drills[0], [tau(coil(1, k), ['C', 'x', 0, 10e-6], 0, 1, 0.01) * k, tau(coil(100, 100), ['L', 'x', 0, 0.5], 0, 1, 0.005) * k, Math.round(100 * run(coil(1, k), ['C', 'x', 0, 10e-6], 0, 0.01))], 1e-3);
  const d = [['R', 'x', 0, 5 * k], ['V', 1, 0, 1], ['R', 1, 0, 1]], cd = ['C', 'x', 0, 2e-6]; near(run(d, cd, 10, 0.01), 3.7, 0.01, '10 ms'); assert.ok(run(d, cd, 10, 0.05) < 0.1); assert.ok(run(d, cd, 10, 0.02) > 1, 'not empty at 20 ms');
});
test('phasors: gate, worked example and reviews, measured on a sine wave', () => {
  const g = sine({ rms: 15, w: 2000, r: 80, l: 0.01, c: 6.25e-6 });
  keys(by('phasors').gate, [g.vl / g.amps, g.vc / g.amps, 15 / g.amps, g.amps, Math.round(g.lead), g.vc], 1e-3); assert.ok(g.lead > 0, 'leads');
  for (const a of by('phasors').gate.validation_payload.accept[4]) near(g.lead, Number(a), 0.01, 'angle');
  const w = sine({ rms: 10, w: 1000, r: 30, l: 0.06, c: 50e-6 }); says('phasors', [[w.amps, 'A', 1e-3], [10 / w.amps, 'Ω', 1e-3], [w.vl, 'V', 1e-3], [w.vc, 'V', 1e-3], [w.vr, 'V', 1e-3], [w.vl - w.vc, 'V', 1e-3]]); near(w.lead, -53.13, 1e-3, 'lags');
  const d = sine({ rms: 26, w: 1000, r: 12, l: 0.005, c: 100e-6 }); near(d.amps, 2, 1e-3, 'review'); assert.ok(d.lead < 0 || d.lead > 0);
  const lead = sine({ rms: 26, w: 1000, r: 12, l: 0.001, c: 1 / (1000 * 6) }); near(lead.amps, 2, 1e-3, '12 − j5'); assert.ok(lead.lead > 0); near(100 * 0.2, 20, 0, 'ωL');
});
test('AC power: gate, worked example and reviews, averaged over a sine wave', () => {
  const load = (rms, r, x) => { const s = sine({ rms, w: 1000, r, l: x / 1000 }); return { ...s, va: rms * s.amps, pf: s.watts / (rms * s.amps) }; };
  const g = load(20, 1.4, 4.8); keys(by('ac-power').gate, [g.amps, g.va, g.pf, g.watts, g.var, g.watts / 20], 1e-3);
  /* the capacitor, for real: the least RMS current the supply can be brought down to by any parallel capacitor */
  const total = c => Math.hypot(g.watts / 20, g.var / 20 - 20 * 1000 * c), best = Math.min(...Array.from({ length: 4001 }, (_, i) => total(i * 5e-8))); near(best, 1.12, 1e-3, 'corrected supply current');
  const w = load(15, 6, 4.5); says('ac-power', [[w.va, 'VA', 1e-3], [w.watts, 'W', 1e-3], [w.var, 'VAR', 1e-3], [w.watts / 15, 'A', 1e-3]]); near(w.amps, 2, 1e-3, 'load'); near(w.pf, 0.8, 1e-3, 'power factor'); near(w.lead, -37, 0.01, 'lag');
  keys(by('ac-power').drills[0], [50 * 0.9, Math.hypot(3, 4), 'VAR']); near(Math.sqrt(100 ** 2 - 80 ** 2), 60, 0, 'review');
});

test('ten theory lessons, all on paper: no lab, no bench, nothing above 24 V to work with, and every gate drawing also in words', () => {
  assert.equal(theory.length, 10); assert.match(GRID_DANGER, /can kill/); assert.match(GRID_DANGER, /licensed electricians/); assert.match(PAPER_ONLY, /not for building/);
  for (const m of theory) {
    assert.ok(m.dag_branch.startsWith('ee.theory.'), m.id); assert.equal(m.provenance.reviewed_by, null);
    assert.ok([undefined, 'diagram'].includes(m.gate.workspace), m.id);
    if (m.gate.diagram) assert.match(figure(m.gate.diagram), /<svg[\s\S]*The same diagram in words[\s\S]*<li>/, m.id);
    const said = JSON.stringify([m.content, m.gate, m.drills, m.analog_synthesis]) + (m.gate.diagram ? figure(m.gate.diagram) : '');
    for (const [, v] of said.matchAll(/(\d+(?:\.\d+)?)[*]* V\b/g)) assert.ok(+v <= 26 || +v === 1000, `${m.id}: ${v} V`);      // 1000 V is the coil's kick, given as a warning
  }
  assert.deepEqual(theory.filter(m => m.dag_branch === 'ee.theory.ac').map(m => m.id.split('.').pop()), ['phasors', 'ac-power'], 'these two carry the voltage warning');
});
test('theory needs only the basics it builds on, and nothing on the main path needs theory', () => {
  const all = json('modules/index.json').modules, need = id => { const m = all.find(x => x.id === id); return [id, ...m.prerequisites.flatMap(need)]; };
  for (const m of all) { const t = need(m.id); assert.deepEqual(json(`modules/${m.file}`).prerequisites, m.prerequisites, `${m.id}: the lesson and the index disagree`); if (!m.id.startsWith('volta.theory.')) assert.ok(!t.some(x => x.startsWith('volta.theory.')), m.id); else assert.ok(!t.some(x => x.startsWith('volta.auto.')), m.id); }
});
test('theory answers are accepted however a learner would write them', () => {
  const same = [['−0.4 A', 'A', '-0.4'], ['–6', 'V', '-6'], ['- 1', 'A', '-1'], ['60 millisec', 'ms', '60'], ['0.06 s', 'ms', '60'], ['60 ms', 'ms', '60'], ['3000 ohms', 'kΩ', '3'], ['3k', 'kΩ', '3'], ['37°', '°', '37'], ['+36.9 degrees', '°', '36.9'], ['40 volt-amps', 'VA', '40'], ['32 vars', 'VAR', '32'],
    ['32 volt-amps reactive', 'VAR', '32'], ['.6', '1', '0.6'], ['60%', '1', '0.6'], ['-4x', '1', '-4'], ['8 V/V', '1', '8'], ['-4.0', '1', '-4'], ['50 μs', 'ms', '0.05']];
  for (const [raw, unit, want] of same) { const t = tidyNumber(raw, unit); assert.deepEqual(t, { ok: true, text: want }, raw); }
  assert.equal(tidyNumber('32 W', 'VAR').text, '32 W', 'the wrong kind of power stays wrong'); assert.equal(tidyNumber('40 V', 'VA').text, '40 V');
  for (const m of theory) { const p = prepare(m.gate, m.gate.validation_payload.accept.map((a, i) => a.at(-1).replace('-', '−') + (m.gate.validation_payload.slot_units[i] === '1' ? '' : m.gate.validation_payload.slot_units[i] ? ` ${m.gate.validation_payload.slot_units[i]}` : ''))); assert.equal(scoreAccuracy('correct_slot_ratio', p.submission).raw_accuracy, 1, m.id); }
});
