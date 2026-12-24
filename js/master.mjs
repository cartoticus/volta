/* Four models for the master electrician theory labs. Study only: they show what a system does, never how
   to work on one. Everything is plain resistance in RMS values, so the DC solver gives exact answers. No DOM. */
import { solve } from './circuit.mjs';

const SOURCE = 0.01, WIRE = 0.02;      // ohms: the transformer winding, and each service wire

/* ---- a 120/240 V service whose neutral can fail ---- */
export const LEG = 120;
export const LOADS = { toaster: { name: 'Toaster', leg: 'A', ohms: 12 }, lamp: { name: 'Lamp', leg: 'B', ohms: 240 }, heater: { name: 'Heater', leg: 'B', ohms: 12 } };
export const makeSplit = (over = {}) => ({ neutral: true, toaster: false, lamp: false, heater: false, ask: false, ...over });
/** Volts across each side of the service, and amps in each wire. Node 0 is the middle of the transformer winding. */
export function splitFlows(s) {
  const A = 1, B = 2, HA = 3, HB = 4, N = 5, parts = [{ a: A, b: 0, ohms: SOURCE }, { a: 0, b: A, amps: LEG / SOURCE }, { a: 0, b: B, ohms: SOURCE }, { a: B, b: 0, amps: LEG / SOURCE },
    { a: A, b: HA, ohms: WIRE }, { a: HB, b: B, ohms: WIRE }];
  if (s.neutral) parts.push({ a: N, b: 0, ohms: WIRE });
  for (const [id, l] of Object.entries(LOADS)) if (s[id]) parts.push(l.leg === 'A' ? { a: HA, b: N, ohms: l.ohms } : { a: N, b: HB, ohms: l.ohms });
  const v = solve(6, parts), alone = leg => !s.neutral && !Object.keys(LOADS).some(id => s[id] && LOADS[id].leg !== leg);      // one side on its own has no way back
  const volts = { A: alone('A') ? 0 : Math.abs(v[HA] - v[N]), B: alone('B') ? 0 : Math.abs(v[N] - v[HB]) }, amps = Object.fromEntries(Object.entries(LOADS).map(([id, l]) => [id, s[id] ? volts[l.leg] / l.ohms : 0]));
  const a = amps.toaster, b = amps.lamp + amps.heater;
  return { volts, amps, a, b, neutral: s.neutral ? Math.abs(a - b) : 0 };
}

/* ---- the path a fault takes back to the transformer ---- */
export const FAULT = { volts: 120, breaker: 20, supply: 0.25, ground: 0.2, neutral: 0.05, far: 5, contact: 0.01 };
export const makePath = (over = {}) => ({ touch: false, ground: true, jumper: true, rod: false, rodOhms: 25, tripped: false, ...over });
/** Node 0 is the transformer's neutral point. The utility has its own connection to the earth there. */
export function pathFlows(p, closed = !p.tripped) {
  const HOT = 1, CASE = 2, BAR = 3, NEUTRAL = 4, EARTH = 5, F = FAULT, parts = [{ a: EARTH, b: 0, ohms: F.far }, { a: NEUTRAL, b: 0, ohms: F.neutral }], add = (a, b, ohms) => { const x = { a, b, ohms }; parts.push(x); return x; };
  if (closed) parts.push({ a: HOT, b: 0, ohms: F.supply }, { a: 0, b: HOT, amps: F.volts / F.supply });
  const fault = p.touch && add(HOT, CASE, F.contact), wire = p.ground && add(CASE, BAR, F.ground), rod = p.rod && add(CASE, EARTH, p.rodOhms);
  if (p.jumper) add(BAR, NEUTRAL, 0.001);
  const v = solve(6, parts), amps = x => { const i = x ? Math.abs(v[x.a] - v[x.b]) / x.ohms : 0; return i < 1e-6 ? 0 : i; };
  const near = n => { const u = Math.abs(v[n] - v[EARTH]); return u < 1e-6 ? 0 : u; };
  return { fault: amps(fault), wire: amps(wire), rod: amps(rod), caseVolts: near(CASE), barVolts: near(BAR) };
}
/** The breaker's magnet opens it at once at eight times its rating or more. */
export function settlePath(p) { if (p.tripped || pathFlows(p).fault < FAULT.breaker * 8) return false; p.tripped = true; return true; }

/* ---- which three-phase system is this? ---- */
const at = (size, deg) => [size * Math.cos(deg * Math.PI / 180), size * Math.sin(deg * Math.PI / 180)];
const wye = line => ({ A: at(line / Math.sqrt(3), 0), B: at(line / Math.sqrt(3), -120), C: at(line / Math.sqrt(3), 120), N: [0, 0] });
export const SYSTEMS = {
  wye208: { name: '208Y/120 V', points: wye(208) },
  wye480: { name: '480Y/277 V', points: wye(480) },
  high240: { name: '240 V delta with a high leg', points: { A: [-120, 0], B: [0, 120 * Math.sqrt(3)], C: [120, 0], N: [0, 0] } },
  delta480: { name: '480 V delta, no neutral', points: { A: at(480 / Math.sqrt(3), 0), B: at(480 / Math.sqrt(3), -120), C: at(480 / Math.sqrt(3), 120) } },
};
export const makeThree = (system, high = 'B') => ({ system, high, one: '', two: '', seen: [] });
/** The point of the drawing that a terminal is joined to. In the high-leg system any line can be the high one, because the marks have been lost. */
const pointOf = (t, id) => (t.system !== 'high240' || id === 'N' || t.high === 'B' ? id : id === t.high ? 'B' : id === 'B' ? t.high : id);
export function voltsBetween(t, one = t.one, two = t.two) {
  const p = SYSTEMS[t.system].points, a = p[pointOf(t, one)], b = p[pointOf(t, two)];
  return a && b ? Math.hypot(a[0] - b[0], a[1] - b[1]) : NaN;
}

/* ---- does the breaker suit the load and the wire? ---- */
export const WIRES = [['10 AWG', 35], ['8 AWG', 50], ['6 AWG', 65], ['4 AWG', 85], ['3 AWG', 100]];
export const BREAKERS = [20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100, 110];
export const makeMatch = (cont, other, over = {}) => ({ cont, other, wire: 0, breaker: 20, ran: false, ...over });
export const needOf = m => m.cont * 1.25 + m.other;
/** The largest breaker allowed on a wire: the next standard size up, with the fixed cap for 10 AWG. */
export const mostFor = i => (WIRES[i][0] === '10 AWG' ? 30 : BREAKERS.find(b => b >= WIRES[i][1]));
export const smallest = m => { const need = needOf(m), breaker = BREAKERS.find(b => b >= need); return { breaker, wire: WIRES.findIndex(([, a], i) => a >= need && mostFor(i) >= breaker) }; };
/** What a day at this load does: 'trips', 'warm' (trips after hours), 'hot' (the wire overheats), 'open' (works, but the wire is not protected) or 'good'. */
export function dayOf(m) {
  const load = m.cont + m.other, amps = Math.min(WIRES[m.wire][1], WIRES[m.wire][0] === '10 AWG' ? 30 : Infinity);
  if (load > m.breaker) return 'trips';
  if (load > amps) return 'hot';
  if (needOf(m) > m.breaker) return 'warm';
  return m.breaker > mostFor(m.wire) || needOf(m) > WIRES[m.wire][1] ? 'open' : 'good';
}
export const DAYS = {
  trips: 'The breaker trips. The load is larger than its rating. The wire is safe.',
  warm: 'The breaker holds for hours, then trips. It got warm from a load that never stops.',
  hot: 'The breaker never trips, and the wire inside the wall gets hotter than its insulation can stand. This is how fires start.',
  open: 'Nothing happens today. But the wire is too small for this load and breaker by the rules, so it has no proper margin.',
  good: 'All is well. The breaker carries the load, and it protects the wire.',
};
