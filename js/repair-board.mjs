/* The dead board in the repair gate: a small battery light with test points along the path.
   It runs on the lab board's solver, so its transistor is the same one the labs use. No DOM.
   TP1 --F1-- TP2 --T1-- TP3 --L1-- TP4 --J1-- TP5 --Q1 (collector to emitter)-- TP6 --T2-- TP7, and TP3 --R1-- TP8, the base. */
import { glow, look, makeBoard, partOf } from './board.mjs';

export const REPAIR = { volts: 6, r1: 2200, lamp: 120 };
export const PATH = { F1: [1, 2], T1: [2, 3], L1: [3, 4], J1: [4, 5], Q1: [5, 6], T2: [6, 7], R1: [3, 8] };
export const REPAIR_GATE = { ...REPAIR, fault: { part: 'J1', how: 'open' } };
const AT = { 1: 'F1.a', 2: 'F1.b', 3: 'T1.b', 4: 'L1.b', 5: 'J1.b', 6: 'Q1.emitter', 7: 'T2.b', 8: 'Q1.base' };

function build(c, power) {
  const track = id => ({ id, type: 'joint' });           // a copper track is as good as a wire until it cracks, like a joint
  const b = makeBoard({
    parts: [...(power ? [{ id: 'BAT1', type: 'battery', volts: c.volts }] : []), { id: 'F1', type: 'fuse' }, track('T1'), { id: 'L1', type: 'lamp', ohms: c.lamp, watts: c.volts ** 2 / c.lamp }, track('J1'), { id: 'Q1', type: 'transistor' }, track('T2'), { id: 'R1', type: 'resistor', ohms: c.r1 }],
    wires: [...(power ? ['BAT1.a F1.a', 'T2.b BAT1.b'] : []), 'F1.b T1.a', 'T1.b L1.a', 'L1.b J1.a', 'J1.b Q1.collector', 'Q1.emitter T2.a', 'T1.b R1.a', 'R1.b Q1.base'],
  });
  if (c.fault) partOf(b, c.fault.part).fault = c.fault.how;
  return b;
}
/** What the meter shows: {kind, value}. s: {mode: 'volts' | 'ohms', red, black, power}. */
export function repairMeasure(c, { mode, red, black, power }) {
  if (!red || !black) return { kind: 'none' };
  if (mode === 'ohms' && power) return { kind: 'live' };
  const b = build(c, power); Object.assign(b.meter, { mode, red: AT[red], black: AT[black] });
  return look(b).meter;
}
/** The lamp's light: 1 is normal. */
export const repairGlow = (c, power) => { const b = build(c, power); return glow(b, look(b), 'L1'); };
