/* Car circuits for the meter bench. Pure functions, no DOM, so the tests can check every fault
   against hand calculation. Each circuit is parts between numbered test points; the highest
   point is the reference (battery negative, or the computer's ground pin).
   Faults: open, short, or high (more resistance than it should have, given as ohms). */
import { solve, meterReading } from './circuit.mjs';

const PULL_IN = 0.06;                 // amps in the coil that close the relay's contacts
const WIRE = 1e-5;                    // ohms; car loads draw amps, so good wiring must be close to nothing
const CIRCUITS = {
  lamp: {
    name: 'Tail lamp', volts: 12.6, end: 7, load: 'L1',
    parts: [
      { id: 'F1', name: 'fuse', a: 1, b: 2 }, { id: 'S1', name: 'lamp switch', a: 2, b: 3 }, { id: 'C1', name: 'connector', a: 3, b: 4 },
      { id: 'L1', name: 'lamp', a: 4, b: 5, ohms: 6 }, { id: 'G1', name: 'ground bolt', a: 5, b: 6 }, { id: 'W1', name: 'battery ground cable', a: 6, b: 7 },
    ],
    good: 'With the switch on, a healthy lamp gets the full 12.6 V. It measures 6 Ω here, cold or lit. A real bulb measures far less cold.',
    faults: [['F1', 'open'], ['S1', 'open'], ['S1', 'high', 2], ['C1', 'open'], ['C1', 'high', 3], ['L1', 'open'], ['G1', 'open'], ['G1', 'high', 4], ['W1', 'open']],
  },
  fan: {
    name: 'Radiator fan with a relay', volts: 12.6, end: 10, load: 'M1',
    parts: [
      { id: 'F1', name: 'motor fuse', a: 1, b: 2 }, { id: 'K1', name: 'relay', kind: 'contacts', a: 2, b: 3, coil: 'coil' }, { id: 'C1', name: 'connector', a: 3, b: 4 },
      { id: 'M1', name: 'motor', a: 4, b: 5, ohms: 3 }, { id: 'G1', name: 'motor ground', a: 5, b: 9 },
      { id: 'F2', name: 'coil fuse', a: 1, b: 6 }, { id: 'coil', of: 'K1', name: 'relay coil', a: 6, b: 7, ohms: 90 }, { id: 'S1', name: 'fan switch', a: 7, b: 8 }, { id: 'G2', name: 'coil ground', a: 8, b: 9 },
      { id: 'W1', name: 'battery ground cable', a: 9, b: 10 },
    ],
    good: 'With the switch on, a healthy motor gets the full 12.6 V. It measures 3 Ω here, and a healthy relay coil 90 Ω. With the power off, the relay rests with its contacts open. Ohms from TP2 to TP3 then finds a way around, through the coil and the motor.',
    faults: [['F1', 'open'], ['F2', 'open'], ['K1', 'coil open'], ['K1', 'contacts open'], ['C1', 'open'], ['C1', 'high', 2], ['M1', 'open'], ['G1', 'open'], ['G1', 'high', 3], ['S1', 'open'], ['G2', 'open']],
  },
  sensor: {
    name: 'Coolant temperature sensor', volts: 5, pullup: 2500, end: 4, load: 'RT1',
    parts: [{ id: 'W1', name: 'signal wire', a: 1, b: 2 }, { id: 'RT1', name: 'sensor', a: 2, b: 3, ohms: 2500 }, { id: 'W2', name: 'sensor ground wire', a: 3, b: 4 }],
    good: 'The computer feeds 5 V to TP1 through its own 2.5 kΩ resistor. At today\'s mild temperature a healthy sensor measures 2.5 kΩ, so TP1 should read 2.5 V. Power off also unplugs the computer. With the sensor unplugged, the test points show the wiring alone.',
    faults: [['W1', 'open'], ['W1', 'grounded'], ['RT1', 'open'], ['RT1', 'short'], ['W2', 'open']],
  },
};
export const CAR_IDS = Object.keys(CIRCUITS);
export const HOW = { open: 'open', short: 'shorted', high: 'high resistance', grounded: 'shorted to ground', 'coil open': 'coil open', 'contacts open': 'contacts not closing' };

/** A circuit with one fault, or none. fault: {part, how, ohms?}. */
export const carCircuit = (id, fault = null) => ({ ...CIRCUITS[id], id, fault });
export const carParts = c => c.parts.filter(p => !p.of);
/** The circuit with its sensor unplugged. */
export const unplug = c => ({ ...c, unplugged: true });
/** The drawing as a list, for anyone who cannot use it. */
export const carWords = c => [
  c.pullup ? 'The computer feeds TP1. TP4 is its ground pin.' : `Battery positive is TP1. Battery negative is TP${c.end}.`,
  ...c.parts.map(p => `TP${p.a} to TP${p.b}: ${p.of || p.id}, ${p.kind === 'contacts' ? 'relay contacts, 30 to 87' : p.name}.`),
];
/** Every way a part of this circuit could be said to fail, for the answer list. */
export const carWays = c => Object.keys(HOW).filter(h => c.faults.some(f => f[1] === h) || (h === 'short' && c.id !== 'sensor'));

const node = (c, tp) => (tp === c.end ? 0 : tp);
function ohmsOf(c, p, pulled) {
  const f = c.fault;
  if (c.unplugged && p.id === c.load) return Infinity;
  if (p.kind === 'contacts' && !(pulled && f?.how !== 'contacts open')) return Infinity;
  if (p.of && f?.part === p.of && f.how === 'coil open') return Infinity;
  if (f?.part === p.id && ['open', 'short', 'high'].includes(f.how)) return { open: Infinity, short: 0, high: f.ohms }[f.how];
  return p.ohms ?? 0;
}
function build(c, pulled) {
  const parts = c.parts.map(p => ({ id: p.id, a: node(c, p.a), b: node(c, p.b), ohms: ohmsOf(c, p, pulled) }));
  if (c.fault?.how === 'grounded') parts.push({ a: node(c, c.parts.find(p => p.id === c.fault.part).b), b: 0, ohms: 0 });
  return parts;
}
/** Power on: the node voltages, with the relay settled. extra: anything the meter adds. */
function powered(c, extra = []) {
  const inside = c.pullup || WIRE, source = [{ a: 0, b: 1, amps: c.volts / inside }, { a: 1, b: 0, ohms: inside }];
  let pulled = false, v, parts;
  for (let i = 0; i < 2; i++) {
    parts = build(c, pulled); v = solve(c.end, [...parts, ...source, ...extra], WIRE);
    const coil = parts.find(p => p.id === 'coil');
    if (!coil || pulled || coil.ohms === Infinity || (v[coil.a] - v[coil.b]) / coil.ohms < PULL_IN) break;
    pulled = true;
  }
  return { v, parts, pulled };
}
/** What the meter shows; the same results as the basic bench. */
export const carMeasure = (c, s) => meterReading(s, { nodes: c.end, node: tp => node(c, tp), dead: () => build(c, false), live: extra => powered(c, extra).v });
/** Is the relay pulled in? */
export const relayOn = (c, power) => power && powered(c).pulled;
/** Power in the load, 0 to 1, where 1 is healthy. */
export function loadLevel(c, power) {
  if (!power) return 0;
  const share = x => { const { v, parts } = powered(x), p = parts.find(q => q.id === c.load); return p.ohms === Infinity ? 0 : (v[p.a] - v[p.b]) ** 2; };
  return Math.min(1, share(c) / share({ ...c, fault: null }));
}
/** What the driver notices. */
export function symptom(c) {
  if (c.id === 'sensor') { const v = carMeasure(c, { mode: 'volts', red: 1, black: 4, power: true }).value; return v > 4.5 ? 'The scan tool shows −40° on a mild day.' : v < 0.5 ? 'The scan tool shows boiling hot, but the engine is cold.' : 'The reading is sensible.'; }
  const x = loadLevel(c, true), lamp = c.id === 'lamp';
  return x < 0.02 ? (lamp ? 'The lamp is dark.' : 'The fan does not turn.') : x < 0.9 ? (lamp ? 'The lamp is dim.' : 'The fan turns slowly.') : (lamp ? 'The lamp is lit normally.' : 'The fan runs normally.');
}

/** The fixed circuit in the Finding a Car Fault gate. */
export const CAR_GATE = carCircuit('fan', { part: 'G1', how: 'high', ohms: 1.5 });
export function practiceCar(id, rand = Math.random) {
  const list = CIRCUITS[id].faults, [part, how, ohms] = list[Math.floor(rand() * list.length)];
  return carCircuit(id, { part, how, ...(ohms && { ohms }) });
}
