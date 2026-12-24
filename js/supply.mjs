/* A plug-in power supply, as a model: transformer, bridge of four diodes, smoothing capacitor, regulator. No DOM.
   It is stepped through time, so the waves, the ripple and the symptoms of a failed part are worked out, not drawn by hand.
   A: from the wall. B: after the transformer. C: after the diodes, across the capacitor. D: after the regulator. */
import { sine } from './scope.mjs';

export const DROP = 0.7, HEADROOM = 2;             // volts lost in one diode; volts a regulator needs above its output
export const FAULTS = { winding: 'Transformer: a winding is open', diode: 'Bridge: one diode is open', cap: 'Capacitor: open', regulator: 'Regulator: no output' };
export const makeSupply = (over = {}) => ({ volts: 120, hz: 60, ratio: 10, farads: 1000e-6, amps: 0.5, out: 9, fault: '', at: 'A', seen: [], ...over });

const STEPS = 400, SETTLE = 12, KEEP = 6;
/** Six settled cycles at each point: {A, B, C, D}, each a list of volts, STEPS to a cycle. */
export function run(s) {
  const dt = 1 / s.hz / STEPS, wall = sine(s.volts * Math.SQRT2, STEPS), out = { A: [], B: [], C: [], D: [] };
  let vc = 0;
  for (let i = 0; i < STEPS * (SETTLE + KEEP); i++) {
    const a = wall(i), b = s.fault === 'winding' ? 0 : a / s.ratio;
    const pushed = Math.max(0, (s.fault === 'diode' ? b : Math.abs(b)) - 2 * DROP);         // one open diode loses one of the two half cycles
    vc = s.fault === 'cap' ? pushed : Math.max(pushed, vc - s.amps * dt / s.farads, 0);
    const d = s.fault === 'regulator' ? 0 : Math.max(0, Math.min(s.out, vc - HEADROOM));
    if (i >= STEPS * SETTLE) { out.A.push(a); out.B.push(b); out.C.push(vc); out.D.push(d); }
  }
  return out;
}
/** A list from run() as f(milliseconds), repeating. */
export const waveOf = (list, hz) => t => list[Math.floor(t / 1000 * hz * STEPS) % list.length];
export const peakOf = list => Math.max(...list);
export const rippleOf = list => Math.max(...list) - Math.min(...list);
/** How many times a second the ripple repeats: upward crossings of the middle. */
export function rippleHz(list, hz) {
  const mid = (Math.max(...list) + Math.min(...list)) / 2;
  return list.filter((v, i) => v > mid && list[(i || list.length) - 1] <= mid).length / KEEP * hz;
}
export const POINTS = { A: ['A: from the wall', 50], B: ['B: after the transformer', 5], C: ['C: after the diodes, across the capacitor', 5], D: ['D: the output', 5] };
