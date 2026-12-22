/* The lab board: parts with terminals, wires the learner adds, and a meter whose probes go
   on any terminal. Pure functions, no DOM, so the tests can check labs against hand
   calculation. Terminals are named "R1.a" (left) and "R1.b" (right). For a battery, LED or
   capacitor, a is the positive side. */
import { solve } from './circuit.mjs';

const VOLT_METER = 10e6, AMP_METER = 1, BATTERY_R = 0.05, CAP_R = 0.5, LED_V = 1.8, LED_R = 10;
export const LIMIT = { meterFuse: 0.4, supply: 1, led: 0.03, fuse: 0.25, resistorWatts: 0.25 };
const LIVE = 0.5;                     // volts between the probes that spoil an ohms reading

export const NAME = { battery: 'battery', switch: 'switch', resistor: 'resistor', lamp: 'lamp', led: 'LED', fuse: 'fuse', capacitor: 'capacitor' };
const SIDES = { battery: ['plus', 'minus'], led: ['anode', 'cathode'], capacitor: ['plus', 'minus'] };
export const terminals = part => [`${part.id}.a`, `${part.id}.b`];
export function terminalName(board, t) {
  const [id, side] = t.split('.'), p = partOf(board, id);
  return `${id} ${(SIDES[p.type] || ['left', 'right'])[side === 'a' ? 0 : 1]}`;
}
export const partOf = (board, id) => board.parts.find(p => p.id === id);

/** parts: [{id, type, ohms?, actual?, volts?, farads?, watts?, fault?}]; wires: ["A.a B.b"]. */
export function makeBoard({ parts, wires = [], closed = false, charge = {} }) {
  return {
    parts: parts.map(p => ({ ...p })), closed, tripped: false, charge: { ...charge },
    wires: wires.map(w => { const [a, b] = w.split(' '); return { a, b }; }),
    meter: { mode: 'volts', red: null, black: null, blown: false },
  };
}
export const findWire = (board, a, b) => board.wires.findIndex(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));

/** Which terminals are joined by wire. Returns terminal -> a shared name. */
export function nets(board) {
  const up = {};
  for (const p of board.parts) for (const t of terminals(p)) up[t] = t;
  const root = t => (up[t] === t ? t : (up[t] = root(up[t])));
  for (const w of board.wires) if (!w.broken) up[root(w.a)] = root(w.b);
  return Object.fromEntries(Object.keys(up).map(t => [t, root(t)]));
}

const ohmsOf = (board, p) => {
  if (p.fault === 'open') return Infinity;
  if (p.fault === 'short') return 0.01;
  return { switch: board.closed ? 0.01 : Infinity, fuse: 0.1 }[p.type] ?? p.actual ?? p.ohms;
};

/* caps: 'held' keeps each capacitor at its charge now, 'open' is the settled circuit,
   a number is a time step in seconds. test: amps the ohmmeter pushes, with sources at zero. */
function run(board, { caps = 'held', test = 0 } = {}) {
  const net = nets(board), ids = {}; let n = 1;
  const battery = board.parts.find(p => p.type === 'battery');
  if (battery) ids[net[`${battery.id}.b`]] = 0;
  const node = t => (ids[net[t]] ??= n++);
  const fixed = [], leds = [], branch = {};
  const source = (list, a, b, volts, ohms) => list.push({ a, b, ohms }, { a: b, b: a, amps: volts / ohms });
  for (const p of board.parts) {
    const a = node(`${p.id}.a`), b = node(`${p.id}.b`);
    branch[p.id] = { a, b, ohms: Infinity, volts: 0 };
    if (p.type === 'battery') {
      if (board.tripped) continue;
      branch[p.id] = { a, b, ohms: BATTERY_R, volts: test ? 0 : p.volts };
    } else if (p.type === 'capacitor') {
      if (p.fault || test || caps === 'open') continue;
      branch[p.id] = { a, b, ohms: CAP_R + (caps === 'held' ? 0 : caps / p.farads), volts: board.charge[p.id] || 0 };
    } else if (p.type === 'led') {
      if (!p.fault && !test) leds.push({ id: p.id, a, b, on: false });
      continue;
    } else branch[p.id] = { a, b, ohms: ohmsOf(board, p), volts: 0 };
    const x = branch[p.id];
    if (x.ohms !== Infinity) source(fixed, a, b, x.volts, x.ohms);
  }
  const m = board.meter, probes = m.red && m.black ? [node(m.red), node(m.black)] : null;
  if (probes && !test) {
    if (m.mode === 'volts') fixed.push({ a: probes[0], b: probes[1], ohms: VOLT_METER });
    if (m.mode === 'amps' && !m.blown) fixed.push({ a: probes[0], b: probes[1], ohms: AMP_METER });
  }
  if (probes && test) fixed.push({ a: probes[1], b: probes[0], amps: test });
  let v;
  for (let pass = 0; pass < 20; pass++) {
    const list = fixed.slice();
    for (const d of leds) if (d.on) source(list, d.a, d.b, LED_V, LED_R);
    v = solve(Math.max(n, 2), list);
    let changed = false;
    for (const d of leds) {
      const on = v[d.a] - v[d.b] > LED_V;
      if (on !== d.on) { d.on = on; changed = true; }
    }
    if (!changed) break;
  }
  for (const d of leds) branch[d.id] = { a: d.a, b: d.b, ohms: d.on ? LED_R : Infinity, volts: d.on ? LED_V : 0 };
  const part = {};
  for (const [id, x] of Object.entries(branch)) {
    const volts = v[x.a] - v[x.b];
    part[id] = { volts, amps: x.ohms === Infinity ? 0 : (volts - x.volts) / x.ohms };
  }
  return { net, part, probe: probes ? v[probes[0]] - v[probes[1]] : 0, placed: !!probes };
}

/** Everything the screen and the lab steps need to know about the board right now. */
export function look(board) {
  const s = run(board), m = board.meter, round = (x, d) => Math.round(x * 10 ** d) / 10 ** d + 0;
  let meter;
  if (!s.placed) meter = { kind: 'none' };
  else if (m.mode === 'volts') meter = { kind: 'value', value: round(s.probe, 2) };
  else if (m.mode === 'amps') meter = m.blown ? { kind: 'blown' } : { kind: 'value', value: round(s.probe / AMP_METER * 1000, 2) };   // mA
  else if (Math.abs(s.probe) > LIVE) meter = { kind: 'live' };
  else {
    const ohms = Math.abs(run(board, { test: 1e-6 }).probe / 1e-6);
    meter = ohms > 20e6 ? { kind: 'open' } : { kind: 'value', value: round(ohms, 1) };
  }
  return { ...s, meter };
}

/** Lamp or LED brightness: 1 is normal. */
export function glow(board, view, id) {
  const p = partOf(board, id), x = view.part[id];
  if (p.type === 'led') return p.fault ? 0 : Math.max(0, Math.min(1.4, x.amps / 0.015));
  return Math.min(1.6, Math.abs(x.volts * x.amps) / p.watts);
}

/** Moves time on by dt seconds. Only capacitors care. */
export function advance(board, dt) {
  const s = run(board, { caps: dt });
  for (const p of board.parts) if (p.type === 'capacitor' && !p.fault) board.charge[p.id] = (board.charge[p.id] || 0) + s.part[p.id].amps * dt / p.farads;
}

/** Applies what too much current does, and returns a message for each thing that happened. */
export function stress(board) {
  const said = [];
  for (let i = 0; i < 6; i++) {
    const s = run(board, { caps: 'open' }), m = board.meter;
    if (m.mode === 'amps' && s.placed && !m.blown && Math.abs(s.probe / AMP_METER) > LIMIT.meterFuse) {
      m.blown = true;
      said.push('The fuse inside the meter blew. On amps the meter is almost a plain wire, so it must go in the path, never across a supply. Move a probe, then replace the meter fuse.');
      continue;
    }
    const worn = board.parts.find(p => !p.fault && ((p.type === 'fuse' && Math.abs(s.part[p.id].amps) > LIMIT.fuse) || (p.type === 'led' && s.part[p.id].amps > LIMIT.led)));
    if (worn) {
      const mA = Math.round(Math.abs(s.part[worn.id].amps) * 1000);
      worn.fault = 'open'; worn.damaged = true;
      said.push(worn.type === 'led' ? `${worn.id} burned out: ${mA} mA is far more than an LED can take. It needs more resistance in its path. Fix that, then replace it.` : `Fuse ${worn.id} blew at ${mA} mA. Find out why before you replace it.`);
      continue;
    }
    const battery = board.parts.find(p => p.type === 'battery');
    if (battery && !board.tripped && Math.abs(s.part[battery.id].amps) > LIMIT.supply) {
      board.tripped = true;
      said.push('Short circuit. There is a path from plus to minus with almost no resistance, so the battery pack shut itself off. A real battery would get dangerously hot. Fix the wiring, then reset the pack.');
      continue;
    }
    break;
  }
  for (const p of board.parts) if (p.type === 'capacitor' && !p.fault && (board.charge[p.id] || 0) < -1) {
    p.fault = 'open'; p.damaged = true; board.charge[p.id] = 0;
    said.push(`${p.id} is in backward and failed. A real one can burst. Turn it around, then replace it.`);
  }
  return said;
}
/** Resistors running above the quarter watt a common part can take. */
export const hot = (board, view) => board.parts.filter(p => p.type === 'resistor' && view.part[p.id].volts * view.part[p.id].amps > LIMIT.resistorWatts)
  .map(p => ({ id: p.id, watts: view.part[p.id].volts * view.part[p.id].amps }));

/** A new part of the same kind in the same place. */
export function replacePart(board, id) {
  const p = partOf(board, id);
  delete p.fault; delete p.damaged; delete p.actual;
  if (p.type === 'capacitor') board.charge[id] = 0;
}
