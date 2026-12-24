/* The lab board: parts with terminals, wires the learner adds, and a meter whose probes go
   on any terminal. Pure functions, no DOM, so the tests can check labs against hand
   calculation. Terminals are named "R1.a" (left) and "R1.b" (right). For a battery, LED or
   capacitor, a is the positive side. A transistor has "Q1.base", "Q1.collector" and "Q1.emitter".
   A board can also have points: places that parts and wires join, such as the rows of a breadboard. */
import { solve } from './circuit.mjs';

const VOLT_METER = 10e6, AMP_METER = 1, TEN_AMP_METER = 0.01, BATTERY_R = 0.05, CAP_R = 0.5, DIODE_R = 10, ROOM = 22;
const FORWARD = { led: 1.8, diode: 0.58 };      // volts before it conducts
export const LIMIT = { meterFuse: 0.4, supply: 1, led: 0.03, fuse: 0.25, resistorWatts: 0.25, collector: 0.2, base: 0.05 };
/* An NPN transistor as two junctions (Ebers-Moll, with a straight line for each junction). Each passes most
   of its current on to the far leg. Off, partly on and fully on all follow from which junctions conduct. */
const NPN = { be: 0.65, bc: 0.55, ohms: 2, forward: 150 / 151, reverse: 0.5 };
const LIVE = 0.5;                     // volts between the probes that spoil an ohms reading

export const NAME = { battery: 'battery', switch: 'switch', resistor: 'resistor', lamp: 'lamp', led: 'LED', fuse: 'fuse', capacitor: 'capacitor', diode: 'diode', motor: 'motor', thermocouple: 'thermocouple', outlet: 'wall outlet', transistor: 'transistor', button: 'push button', joint: 'solder joint' };
const SIDES = { battery: ['plus', 'minus'], led: ['anode', 'cathode'], capacitor: ['plus', 'minus'], diode: ['anode', 'cathode'], thermocouple: ['plus', 'minus'], outlet: ['hot', 'neutral'], joint: ['pad', 'leg'] };
const LEGS = { transistor: ['base', 'collector', 'emitter'] };
export const terminals = part => (LEGS[part.type] || ['a', 'b']).map(side => `${part.id}.${side}`);
export function terminalName(board, t) {
  const [id, side] = t.split('.'), p = partOf(board, id);
  if (!p) return board.pointName(t);
  if (LEGS[p.type]) return `${id} ${side}`;
  return `${id} ${(SIDES[p.type] || ['left', 'right'])[side === 'a' ? 0 : 1]}`;
}
export const partOf = (board, id) => board.parts.find(p => p.id === id);
const sourceOf = board => board.parts.find(p => p.type === 'battery' || p.type === 'outlet');

/* The meter. mode is the dial. jack is where the red lead is: 'V', 'mA' or '10A'. Labs without
   jacks leave it null, and the lead is then always in the right one. */
const JACK = { amps: 'mA', ua: 'mA', a10: '10A' };
export const jackFor = mode => JACK[mode] || 'V';
const jackOf = m => m.jack || jackFor(m.mode);
const ONE_POINT = ['ncv', 'clamp'];            // these need one place, not two, and touch nothing
const UNPOWERED = ['ohms', 'cont', 'diode'];

/** parts: [{id, type, ohms?, actual?, volts?, farads?, temp?, watts?, fault?}]; wires: ["A.a B.b"]. */
export function makeBoard({ parts, wires = [], closed = false, charge = {} }) {
  return {
    parts: parts.map(p => ({ ...p })), closed, tripped: false, charge: { ...charge },
    wires: wires.map(w => { const [a, b] = w.split(' '); return { a, b }; }),
    meter: { mode: 'volts', jack: null, red: null, black: null, blown: false },
  };
}
export const findWire = (board, a, b) => board.wires.findIndex(w => (w.a === a && w.b === b) || (w.a === b && w.b === a));

/** Which terminals are joined by wire. Returns terminal -> a shared name. */
export function nets(board) {
  const up = {};
  for (const p of board.parts) for (const t of terminals(p)) up[t] = t;
  for (const t of board.points || []) up[t] = t;
  const root = t => (up[t] === t ? t : (up[t] = root(up[t])));
  for (const w of board.wires) if (!w.broken) up[root(w.a)] = root(w.b);
  return Object.fromEntries(Object.keys(up).map(t => [t, root(t)]));
}

const ohmsOf = (board, p) => {
  if (p.fault === 'open') return Infinity;
  if (p.fault === 'short') return 0.01;
  return { switch: board.closed ? 0.01 : Infinity, button: p.pressed ? 0.01 : Infinity, fuse: 0.1, joint: 0.01 }[p.type] ?? p.actual ?? p.ohms;
};

/* caps: 'held' keeps each capacitor at its charge now, 'open' is the settled circuit,
   a number is a time step in seconds. test: amps the ohmmeter pushes, with sources at zero.
   diodes: whether that test current can switch a diode on. An outlet is solved in RMS values,
   which is exact here because its loads are all plain resistance. */
function run(board, { caps = 'held', test = 0, diodes = false } = {}) {
  const net = nets(board), ids = {}; let n = 1;
  const battery = sourceOf(board);
  if (battery) ids[net[`${battery.id}.b`]] = 0;
  const node = t => (ids[net[t]] ??= n++);
  const fixed = [], leds = [], npns = [], branch = {};
  const source = (list, a, b, volts, ohms) => list.push({ a, b, ohms }, { a: b, b: a, amps: volts / ohms });
  for (const p of board.parts) {
    if (p.type === 'transistor') {
      const [base, collector, emitter] = terminals(p).map(node), q = { id: p.id, base, collector, emitter };
      branch[p.id] = { a: collector, b: emitter, ohms: Infinity, volts: 0 };
      if (p.fault || (test && !diodes)) continue;
      q.be = { a: base, b: emitter, vf: NPN.be, on: false, far: [collector, base, NPN.forward] };
      q.bc = { a: base, b: collector, vf: NPN.bc, on: false, far: [emitter, base, NPN.reverse] };
      npns.push(q); continue;
    }
    const a = node(`${p.id}.a`), b = node(`${p.id}.b`);
    branch[p.id] = { a, b, ohms: Infinity, volts: 0 };
    if (p.type === 'thermocouple') continue;
    if (p === battery) {
      if (board.tripped) continue;
      branch[p.id] = { a, b, ohms: BATTERY_R, volts: test ? 0 : p.volts };
    } else if (p.type === 'capacitor') {
      if (p.fault || test || caps === 'open') continue;
      branch[p.id] = { a, b, ohms: CAP_R + (caps === 'held' ? 0 : caps / p.farads), volts: board.charge[p.id] || 0 };
    } else if (p.type in FORWARD) {
      if (!p.fault && (!test || diodes)) leds.push({ id: p.id, a, b, vf: p.vf ? p.vf - DIODE_R * 0.01 : FORWARD[p.type], on: false });
      continue;
    } else branch[p.id] = { a, b, ohms: ohmsOf(board, p), volts: 0 };
    const x = branch[p.id];
    if (x.ohms !== Infinity) source(fixed, a, b, x.volts, x.ohms);
  }
  const m = board.meter, probes = m.red && m.black ? [node(m.red), node(m.black)] : null;
  if (probes && !test && !ONE_POINT.includes(m.mode)) {      // what the meter does to the circuit depends on the jack
    const jack = jackOf(m), ohms = jack === '10A' ? TEN_AMP_METER : jack === 'mA' ? (m.blown ? 0 : AMP_METER) : UNPOWERED.includes(m.mode) ? 0 : VOLT_METER;
    if (ohms) fixed.push({ a: probes[0], b: probes[1], ohms });
  }
  if (probes && test) fixed.push({ a: probes[1], b: probes[0], amps: test });
  const junctions = npns.flatMap(q => [q.be, q.bc]);
  let v;
  for (let pass = 0; pass < 60; pass++) {
    const list = fixed.slice();
    for (const d of leds) if (d.on) source(list, d.a, d.b, d.vf, DIODE_R);
    for (const j of junctions) if (j.on) {
      const [from, to, share] = j.far;
      source(list, j.a, j.b, j.vf, NPN.ohms);
      list.push({ a: from, b: to, gm: share / NPN.ohms, c: j.a, d: j.b }, { a: from, b: to, amps: -share * j.vf / NPN.ohms });
    }
    v = solve(Math.max(n, 2), list);
    let changed = false;
    for (const d of [...leds, ...junctions]) {
      const on = v[d.a] - v[d.b] > d.vf;
      if (on !== d.on) { d.on = on; changed = true; if (pass > 15) break; }      // one at a time once they start to chase each other
    }
    if (!changed) break;
  }
  for (const d of leds) branch[d.id] = { a: d.a, b: d.b, ohms: d.on ? DIODE_R : Infinity, volts: d.on ? d.vf : 0 };
  const part = {};
  for (const [id, x] of Object.entries(branch)) {
    const volts = v[x.a] - v[x.b];
    part[id] = { volts, amps: x.ohms === Infinity ? 0 : (volts - x.volts) / x.ohms };
  }
  for (const q of npns) {
    const amps = j => (j.on ? (v[j.a] - v[j.b] - j.vf) / NPN.ohms : 0), f = amps(q.be), r = amps(q.bc);
    Object.assign(part[q.id], { amps: NPN.forward * f - r, base: f * (1 - NPN.forward) + r * (1 - NPN.reverse) });
  }
  return { net, part, probe: probes ? v[probes[0]] - v[probes[1]] : 0, placed: !!probes, level: t => v[ids[net[t]]] };
}

/** Everything the screen and the lab steps need to know about the board right now.
    meter.kind is 'value' (with value, in the unit of the setting), or says why there is none:
    none, off, jack, live, open (OL), blown, beside. */
export function look(board) {
  const s = run(board);
  return { ...s, meter: reading(board, s) };
}
function reading(board, s) {
  const m = board.meter, jack = jackOf(m), isAC = sourceOf(board)?.type === 'outlet';
  const show = (value, digits, more) => ({ kind: 'value', value: Math.round(value * 10 ** digits) / 10 ** digits + 0, ...more });
  if (m.mode === 'off') return { kind: 'off' };
  if (m.mode === 'ncv') return m.red ? { kind: 'value', value: isAC && Math.abs(s.level(m.red)) > 50 ? 1 : 0 } : { kind: 'none' };
  if (m.mode === 'clamp') {                    // around the wire at one terminal, or two together
    const inward = t => { const [id, side] = t.split('.'); return s.part[id].amps * (side === 'a' ? 1 : -1); };
    return m.red ? show(Math.abs(inward(m.red) + (m.black ? inward(m.black) : 0)), 2) : { kind: 'none' };
  }
  if (!s.placed) return { kind: 'none' };
  if (jack !== jackFor(m.mode)) return { kind: 'jack' };
  const spans = p => { const a = s.net[`${p.id}.a`], b = s.net[`${p.id}.b`], r = s.net[m.red], k = s.net[m.black]; return a !== b && ((r === a && k === b) || (r === b && k === a)); };
  const forward = p => s.net[m.red] === s.net[`${p.id}.a`];
  switch (m.mode) {
    case 'volts': return show(isAC ? 0 : s.probe, 2);          // AC averages to nothing on a DC setting
    case 'mv': return Math.abs(s.probe) > 0.6 ? { kind: 'open' } : show(isAC ? 0 : s.probe * 1000, 1);
    case 'acv': return show(isAC ? Math.abs(s.probe) : 0, 1);
    case 'hz': return show(isAC && Math.abs(s.probe) > 1 ? 60 : 0, 1);
    case 'amps': return m.blown ? { kind: 'blown' } : show(s.probe / AMP_METER * 1000, 2);
    case 'ua': return m.blown ? { kind: 'blown' } : Math.abs(s.probe) > 4e-3 ? { kind: 'open' } : show(s.probe / AMP_METER * 1e6, 1);
    case 'a10': return show(s.probe / TEN_AMP_METER, 2);
    case 'temp': { const p = board.parts.find(x => x.type === 'thermocouple' && spans(x)); return p ? show(forward(p) ? p.temp : 2 * ROOM - p.temp, 0) : { kind: 'open' }; }
    case 'cap': {
      const p = board.parts.find(x => x.type === 'capacitor' && spans(x));
      if (Math.abs(s.probe) > 0.2) return { kind: 'live' };
      if (!p || p.fault) return { kind: 'open' };
      return board.parts.some(x => x !== p && spans(x)) ? { kind: 'beside' } : show((p.actual ?? p.farads) * 1e6, 1);
    }
  }
  if (Math.abs(s.probe) > LIVE) return { kind: 'live' };       // ohms, continuity and diode need a dead circuit
  if (m.mode === 'diode') { const v = run(board, { test: 1e-3, diodes: true }).probe; return v > 3 ? { kind: 'open' } : show(v, 2); }
  const ohms = Math.abs(run(board, { test: 1e-6 }).probe / 1e-6);
  return ohms > (m.mode === 'cont' ? 1000 : 20e6) ? { kind: 'open' } : show(ohms, 1, m.mode === 'cont' ? { beep: ohms < 40 } : {});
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

/** The way from one side of the supply to the other with almost nothing in it, as a list of steps:
    {wire}, {part} or {meter: true}. Null when there is none. */
export function shortPath(board) {
  const supply = sourceOf(board), m = board.meter; if (!supply) return null;
  const [start, end] = terminals(supply), links = board.wires.filter(w => !w.broken).map(w => ({ a: w.a, b: w.b, wire: w }));
  for (const p of board.parts) if (p !== supply && ohmsOf(board, p) < 1) links.push({ a: `${p.id}.a`, b: `${p.id}.b`, part: p });
  if (m.red && m.black && jackOf(m) === '10A' && !ONE_POINT.includes(m.mode)) links.push({ a: m.red, b: m.black, meter: true });
  const from = { [start]: null }, queue = [start];
  for (let t; (t = queue.shift());) {
    if (t === end) { const path = []; for (let x = end; from[x]; x = from[x].t) path.unshift(from[x].link); return path; }
    for (const link of links) { const next = link.a === t ? link.b : link.b === t ? link.a : null; if (next && !(next in from)) { from[next] = { t, link }; queue.push(next); } }
  }
  return null;
}
/** Would the pack shut off again, or the meter's new fuse blow again, if it were reset now? */
export function stillShort(board) {
  const supply = sourceOf(board), s = run({ ...board, tripped: false }, { caps: 'open' });
  return !!supply && Math.abs(s.part[supply.id].amps) > LIMIT.supply;
}
export function stillBlows(board) {
  const s = run({ ...board, meter: { ...board.meter, blown: false } }, { caps: 'open' });
  return jackOf(board.meter) === 'mA' && s.placed && Math.abs(s.probe / AMP_METER) > LIMIT.meterFuse;
}
const listed = (list, word) => (list.length < 2 ? list.join('') : `${list.slice(0, -1).join(', ')} ${word} ${list.at(-1)}`);
/** Why the pack is about to shut off, and what to change, in words. */
function explainShort(board) {
  const path = shortPath(board), m = board.meter, supply = sourceOf(board);
  if (!path) return { why: `The parts together drew more than the ${LIMIT.supply} A the pack can give.`, fix: 'Open the switch, or take a part out of the circuit.' };
  const wires = path.filter(x => x.wire && !x.wire.leg).map(x => (x.wire.jumper ? `the jumper from ${x.wire.jumper.join(' to ').replace('-', '−')}` : `the wire from ${terminalName(board, x.wire.a)} to ${terminalName(board, x.wire.b)}`)), parts = path.filter(x => x.part).map(x => x.part);
  if (path.some(x => x.meter)) return { why: `The red lead was in the 10 A jack, which makes the meter almost a plain wire. The probes then joined ${supply.id} plus to ${supply.id} minus${wires.length || parts.length ? ' through the circuit' : ''}, with nothing to limit the current.`,
    fix: m.mode === 'a10' ? 'Take the probes off. To measure current, open the path and put the meter in the gap, never across the battery.' : 'Take the probes off, and move the red lead to the VΩ jack.' };
  const shut = parts.find(p => p.type === 'switch');
  if (board.bread) return { why: `Current could run straight from the + side of the battery pack to its − side through ${listed([...parts.filter(p => p !== shut).map(p => p.id), ...(wires.length > 1 ? ['the jumpers marked in red'] : wires)], 'and') || 'one strip'}. Nothing in that path limits the current, so far too much flowed.`,
    fix: `Turn the battery pack off, then ${wires.length ? `remove ${wires.length > 1 ? 'one of those jumpers' : wires[0]}` : 'move a leg'}. The current has to go through a part such as a resistor.` };
  return { why: `Current could run straight from ${supply.id} plus to ${supply.id} minus through ${listed([...parts.map(p => (p.type === 'switch' ? `${p.id}, which was closed,` : p.id)), ...(wires.length > 1 ? ['the wires marked in red'] : wires)], 'and')}. Nothing in that path limits the current, so far too much flowed.`,
    fix: `${shut ? `Open ${shut.id}, then remove` : 'Remove'} ${wires.length > 1 ? 'one of those wires' : wires[0] || 'a wire'}. The current has to go through a part such as a lamp or a resistor.` };
}

/** Applies what too much current does, and returns a message for each thing that happened. */
export function stress(board) {
  const said = [];
  for (let i = 0; i < 6; i++) {
    const s = run(board, { caps: 'open' }), m = board.meter;
    if (jackOf(m) === 'mA' && s.placed && !m.blown && Math.abs(s.probe / AMP_METER) > LIMIT.meterFuse) {
      m.blown = true;
      m.why = m.jack && jackFor(m.mode) !== 'mA' ? { why: 'The dial was not on a current setting, but the red lead was still in the mA jack. That makes the meter almost a plain wire, and more than 400 mA went through it.', fix: 'Take the probes off, and move the red lead to VΩ.' }
        : { why: 'On this setting the meter is almost a plain wire. It must go in the path, never across a supply, and the current must stay under 400 mA.', fix: 'Take the probes off. To measure current, open the path and put the meter in the gap.' };
      said.push(`The fuse inside the meter blew. ${m.why.why}`);
      continue;
    }
    const worn = board.parts.find(p => !p.fault && ((p.type === 'fuse' && Math.abs(s.part[p.id].amps) > LIMIT.fuse) || (p.type === 'led' && s.part[p.id].amps > LIMIT.led)
      || (p.type === 'transistor' && (s.part[p.id].base > LIMIT.base || s.part[p.id].amps > LIMIT.collector))));
    if (worn) {
      const mA = Math.round(Math.abs(s.part[worn.id].amps) * 1000);
      worn.fault = 'open'; worn.damaged = true;
      if (worn.type === 'transistor') {
        said.push(s.part[worn.id].base > LIMIT.base ? `${worn.id} failed: far too much current went into its base. The base needs a resistor in its path. Fix that, then replace it.` : `${worn.id} failed: ${mA} mA through its collector is more than a small transistor can take. The load needs more resistance. Fix that, then replace it.`);
        continue;
      }
      said.push(worn.type === 'led' ? `${worn.id} burned out: ${mA} mA is far more than an LED can take. It needs more resistance in its path. Fix that, then replace it.` : `Fuse ${worn.id} blew at ${mA} mA. Find out why before you replace it.`);
      continue;
    }
    const battery = sourceOf(board);
    if (battery && !board.tripped && Math.abs(s.part[battery.id].amps) > LIMIT.supply) {
      board.short = explainShort(board); board.tripped = true;
      said.push(`Short circuit. ${board.short.why} The battery pack shut itself off.`);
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
