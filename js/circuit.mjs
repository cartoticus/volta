/* A small DC solver and the simulated bench circuit used by the meter bench.
   Pure functions, no DOM, so the tests can check every fault against hand calculation. */

const METER_OHMS = 10e6;   // input resistance of a typical digital meter on volts
const LEAK = 1e-12;        // ties floating nodes to the reference so the matrix is solvable

/** Nodal analysis. parts: {a, b, ohms} | {a, b, amps} | {a, b, gm, c, d}, which passes gm times the voltage from c to d; node 0 is the reference. floor: the least resistance a part can have. */
export function solve(nodeCount, parts, floor = 1e-3) {
  const n = nodeCount - 1;
  const G = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let i = 0; i < n; i++) G[i][i] += LEAK;
  for (const p of parts) {
    const a = p.a - 1, b = p.b - 1;
    if (p.ohms !== undefined) {
      if (p.ohms === Infinity) continue;
      const g = 1 / Math.max(p.ohms, floor);
      if (a >= 0) G[a][a] += g;
      if (b >= 0) G[b][b] += g;
      if (a >= 0 && b >= 0) { G[a][b] -= g; G[b][a] -= g; }
    } else if (p.gm !== undefined) {
      for (const [row, sign] of [[a, 1], [b, -1]]) for (const [col, way] of [[p.c - 1, 1], [p.d - 1, -1]]) if (row >= 0 && col >= 0) G[row][col] += sign * way * p.gm;
    } else {                                   // current flows a -> b inside the source
      if (a >= 0) G[a][n] -= p.amps;
      if (b >= 0) G[b][n] += p.amps;
    }
  }
  for (let c = 0; c < n; c++) {
    let piv = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(G[r][c]) > Math.abs(G[piv][c])) piv = r;
    [G[c], G[piv]] = [G[piv], G[c]];
    for (let r = 0; r < n; r++) {
      if (r === c || !G[r][c]) continue;
      const f = G[r][c] / G[c][c];
      for (let k = c; k <= n; k++) G[r][k] -= f * G[c][k];
    }
  }
  return [0, ...G.map((row, i) => row[n] / row[i])];
}

/* One loop with six test points:
   TP1 --F1-- TP2 --S1-- TP3 --R1-- TP4 --L1-- TP5 --W1-- TP6, supply + at TP1, - at TP6. */
export const LOOP = [
  { id: 'F1', name: 'fuse', a: 1, b: 2 },
  { id: 'S1', name: 'switch', a: 2, b: 3 },
  { id: 'R1', name: 'resistor', a: 3, b: 4 },
  { id: 'L1', name: 'lamp', a: 4, b: 5 },
  { id: 'W1', name: 'return wire', a: 5, b: 6 },
];

/** circuit: {volts, r1, l1, fault: null | {part, how: 'open'|'short'|'value', ohms?}} */
export function partOhms(circuit, id, switchClosed = true) {
  const f = circuit.fault;
  if (id === 'S1' && !switchClosed) return Infinity;
  if (f && f.part === id) return f.how === 'open' ? Infinity : f.how === 'short' ? 0 : f.ohms;
  return { F1: 0, S1: 0, W1: 0, R1: circuit.r1, L1: circuit.l1 }[id];
}

const node = tp => (tp === 6 ? 0 : tp);
const loopParts = (circuit, closed) =>
  LOOP.map(p => ({ a: node(p.a), b: node(p.b), ohms: partOhms(circuit, p.id, closed) }));

/**
 * What the meter shows. mode: 'volts' | 'ohms'. red/black: test point 1-6.
 * Returns {kind: 'value', value} | {kind: 'open'} (OL) | {kind: 'live'} | {kind: 'none'}.
 */
export const measure = (circuit, s) => meterReading(s, {
  nodes: 6, node, dead: () => loopParts(circuit, s.switchClosed ?? true),
  live: extra => solve(6, [...loopParts(circuit, s.switchClosed ?? true), { a: 0, b: 1, amps: circuit.volts / 0.01 }, { a: 1, b: 0, ohms: 0.01 }, ...extra]),
});
/** The meter itself, for any circuit. dead() lists the parts with the supply disconnected;
    live(extra) gives the voltages with the supply on and the meter connected. */
export function meterReading({ mode, red, black, power }, { nodes, node: at, dead, live }) {
  if (!red || !black) return { kind: 'none' };
  if (mode === 'ohms') {
    if (power) return { kind: 'live' };                       // never ohms on a live circuit
    if (red === black) return { kind: 'value', value: 0 };
    const amps = 1e-6;                                        // supply off = disconnected
    const v = solve(nodes, [...dead(), { a: at(black), b: at(red), amps }]);
    const ohms = (v[at(red)] - v[at(black)]) / amps;
    return ohms > 20e6 ? { kind: 'open' } : { kind: 'value', value: Math.round(ohms * 10) / 10 };
  }
  if (red === black) return { kind: 'value', value: 0 };
  const probes = { a: at(red), b: at(black), ohms: METER_OHMS };
  const v = power ? live([probes]) : solve(nodes, [...dead(), probes]);
  return { kind: 'value', value: Math.round((v[at(red)] - v[at(black)]) * 100) / 100 + 0 };
}

/** Lamp brightness 0..1.6 relative to a healthy circuit, from real loop current. */
export function lampLevel(circuit, power, switchClosed = true) {
  if (!power) return 0;
  const total = LOOP.reduce((s, p) => s + partOhms(circuit, p.id, switchClosed), 0);
  if (total === Infinity) return 0;
  const watts = (circuit.volts / Math.max(total, 1)) ** 2 * partOhms(circuit, 'L1');
  const healthy = (circuit.volts / (circuit.r1 + circuit.l1)) ** 2 * circuit.l1;
  return Math.min(1.6, watts / healthy);
}

/** The fixed circuit in the fault-finding gate. The voltages look the same as an open
    resistor would give across R1, so the learner has to confirm with a dead-circuit check. */
export const GATE_CIRCUIT = { volts: 12, r1: 470, l1: 730, fault: { part: 'L1', how: 'short' } };

const PRACTICE = [
  { volts: 9, r1: 220, l1: 680 }, { volts: 12, r1: 330, l1: 870 },
  { volts: 24, r1: 1000, l1: 1400 }, { volts: 6, r1: 100, l1: 200 },
];
export function practiceCircuit(rand = Math.random) {
  const pick = list => list[Math.floor(rand() * list.length)];
  const c = { ...pick(PRACTICE) };
  c.fault = pick([
    { part: 'F1', how: 'open' }, { part: 'S1', how: 'open' }, { part: 'R1', how: 'open' },
    { part: 'L1', how: 'open' }, { part: 'W1', how: 'open' }, { part: 'L1', how: 'short' },
    { part: 'R1', how: 'short' }, { part: 'R1', how: 'value', ohms: c.r1 * 10 },
  ]);
  return c;
}

/* ---- resistor color code ---- */
export const COLORS = ['black', 'brown', 'red', 'orange', 'yellow', 'green', 'blue', 'violet', 'gray', 'white'];
/** The band colors as drawn on screen. */
export const BAND = { black: '#1b1b1b', brown: '#7b4a26', red: '#d63a35', orange: '#f0852d', yellow: '#f3cf3a', green: '#3f9d55', blue: '#3b6fd1', violet: '#8c56c9', gray: '#8f9499', white: '#f6f6f2', gold: '#c9a13b', silver: '#c3c8cc' };
export const TOLERANCE = { brown: 1, red: 2, gold: 5, silver: 10 };
const MULT = { ...Object.fromEntries(COLORS.map((c, i) => [c, i])), gold: -1, silver: -2 };
/** 4 bands: digit digit multiplier tolerance. 5 bands: three digits first. */
export function decodeBands(bands) {
  const digits = bands.slice(0, bands.length - 2).map(c => COLORS.indexOf(c));
  const exp = MULT[bands.at(-2)];
  const n = Number(digits.join(''));
  return { ohms: exp < 0 ? n / 10 ** -exp : n * 10 ** exp, tolerance: TOLERANCE[bands.at(-1)] };
}
export function encodeOhms(ohms, tolerance = 'gold') {
  let exp = Math.floor(Math.log10(ohms)) - 1;
  let two = Math.round(ohms / 10 ** exp);
  if (two === 100) { two = 10; exp++; }
  const m = Object.keys(MULT).find(k => MULT[k] === exp);
  return [COLORS[Math.floor(two / 10)], COLORS[two % 10], m, tolerance];
}
export function formatOhms(n) {
  if (n >= 1e6) return Number((n / 1e6).toPrecision(4)) + ' MΩ';
  if (n >= 1e3) return Number((n / 1e3).toPrecision(4)) + ' kΩ';
  return Number(n.toPrecision(4)) + ' Ω';
}
