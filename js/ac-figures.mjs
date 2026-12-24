/* Drawings for the AC basics lessons. The waves come from scope.mjs and supply.mjs and the house circuit from
   house.mjs, so the lessons, the gates and the labs all show the same thing. figures.mjs passes its helpers in. */
import { rmsOf, scopeArt, sine } from './scope.mjs';
import { houseArt, houseWords, makeHouse, settle } from './house.mjs';
import { makeSupply, run, waveOf } from './supply.mjs';

/** What each scope picture shows. The tests work the lesson's and the gate's numbers out from these. */
export const EXAMPLE_WAVE = { peak: 30, period: 10, volts: 10, ms: 2 };
export const GATE_WAVE = { peak: 6, period: 8, volts: 2, ms: 2, load: 9 };
/** The two adapters: the lesson's, and the one in the gate. */
export const LESSON_SUPPLY = { volts: 120, hz: 60, ratio: 10, out: 9 };
export const GATE_SUPPLY = { volts: 240, hz: 50, turns: [1200, 50], ratio: 24, out: 5, second: 0.6 };

export function acFigures({ wire, text, svg }) {
  const scope = w => () => [320, 268, scopeArt({ f: sine(w.peak, w.period), volts: w.volts, ms: w.ms, x: 10, y: 4 })];
  const house = (over, more) => () => { const h = makeHouse(over); settle(h); return [340, 262, houseArt(h) + (more || '')]; };
  const words = over => { const h = makeHouse(over); settle(h); return houseWords(h); };
  /** Four little screens under four blocks. */
  const chain = (names, waves) => { const X = [10, 92, 174, 256], s = makeSupply({ ...LESSON_SUPPLY, farads: 1000e-6 }), r = run(s);
    return X.map((x, i) => {
      const p = 'ABCD'[i], list = r[p], top = { A: 170, B: 17, C: 17, D: 17 }[p], f = waveOf(list, s.hz), pts = Array.from({ length: 121 }, (_, k) => `${(x + k / 120 * 74).toFixed(1)} ${(126 - f(k / 120 * 33.3) / top * 27).toFixed(1)}`).join('L');
      return (waves ? `<rect class="sc-screen" x="${x}" y="94" width="74" height="64" rx="4"/><path class="sc-axis" d="M${x} 126h74"/><path class="sc-trace" d="M${pts}"/>` : '') + text(x + 37, 84, p, 'tag') + `<circle class="dot" cx="${x + 37}" cy="44" r="4"/>` + wire(`M${x + 37} 44V70`);
    }).join('') + wire('M10 44H57M107 44H139M189 44H221M271 44H330') + names.map((n, i) => { const x = [82, 164, 246][i]; return `<rect class="hs-block" x="${x - 29}" y="22" width="58" height="44" rx="6"/>` + n.map((l, k) => text(x, 41 + k * 14, l, 'small')).join(''); }).join(''); };
  const FIG = {
    'wave-parts': { cap: 'Two cycles of household AC. The dashed line is its RMS value, 120 V.',
      list: ['The wave starts at 0 V, climbs to 170 V, falls through 0 V to −170 V and comes back to 0 V. That is one cycle.', 'Peak: from the middle line to the top, 170 V.', 'Peak-to-peak: from the bottom to the top, 340 V.', 'Period: the time for one cycle, about 16.7 ms.', 'RMS: 120 V, about seven tenths of the way up to the peak.'],
      body: () => { const x = 62, w = 250, mid = 128, h = 74, pts = Array.from({ length: 121 }, (_, i) => `${(x + w * i / 120).toFixed(1)} ${(mid - h * Math.sin(4 * Math.PI * i / 120)).toFixed(1)}`).join('L'), y = mid - h * rmsOf(1);
        return [340, 260, `<path class="w faint" d="M${x} 40V216M${x} ${mid}H324"/><path class="w faint" stroke-dasharray="4 5" d="M${x} ${mid - h}H${x + 36}M${x} ${mid + h}H${x + 98}"/><path class="flow" d="M${pts}"/><path class="w" stroke-dasharray="7 5" d="M${x} ${y}H324"/>`
          + text(56, mid - h + 4, '170 V', 'small', 'end') + text(56, y + 5, '120 V', 'small', 'end') + text(56, mid + 4, '0 V', 'small', 'end') + text(56, mid + h + 4, '−170 V', 'small', 'end') + text(250, y - 8, 'RMS', 'lbl', 'start')
          + `<path class="w" d="M${x} 226V238M${x} 232H${x + w / 2}M${x + w / 2} 226V238"/>` + text(x + w / 4, 253, 'one period, 16.7 ms', 'small') + `<path class="w" d="M${x + 31} ${mid}V${mid - h}M${x + 26} ${mid - h}h10"/>` + text(x + 40, mid - h - 6, 'peak', 'lbl', 'start') + text(200, 24, 'VOLTAGE OVER TIME', 'tag')]; } },
    'scope-example': { cap: 'A wave on an oscilloscope. Each square is 10 V high and 2 ms wide.', list: ['The top of the wave is 3 squares above the middle line, and the bottom is 3 squares below it.', 'One full cycle is 5 squares wide.', 'The scales are 10 V per square and 2 ms per square.'], body: scope(EXAMPLE_WAVE) },
    'gate-wave': { cap: 'A signal on an oscilloscope. Each square is 2 V high and 2 ms wide.', list: ['The top of the wave is 3 squares above the middle line, and the bottom is 3 squares below it.', 'One full cycle is 4 squares wide.', 'The scales are 2 V per square and 2 ms per square.'], body: scope(GATE_WAVE) },
    'three-wires': { cap: 'A 120 V circuit working normally. The ground wire carries nothing.', list: ['The hot wire runs from the breaker in the panel to the appliance.', 'The neutral wire runs back from the appliance to a bar in the panel.', 'The ground wire joins the metal case of the appliance to the same bar. The bar is also joined to the earth.', words({ on: true })], body: house({ on: true }) },
    'case-grounded': { cap: 'The hot wire has come loose and touches the case. The ground wire carries so much current that the breaker trips.', list: ['The loose hot wire touches the metal case.', words({ touch: true })], body: house({ touch: true }) },
    'case-ungrounded': { cap: 'The same fault with a broken ground wire. The breaker stays on, and the whole case is live.', list: ['The loose hot wire touches the metal case, and the ground wire is broken.', words({ on: true, touch: true, ground: false })], body: house({ on: true, touch: true, ground: false }) },
    'gfci-count': { cap: 'A GFCI compares the current going out with the current coming back.', list: ['Going out on the hot wire: 5.00 A.', 'Coming back on the neutral wire: 4.97 A.', 'The missing 0.03 A, or 30 mA, went to earth some other way, perhaps through a person. That is more than 5 mA, so the GFCI switches off.'],
      body: () => [340, 190, `<path class="hs-hot" style="stroke-width:4" d="M14 60H326"/><path class="hs-neutral" style="stroke-width:4" d="M14 116H326"/><rect class="hs-block" x="84" y="36" width="84" height="104" rx="8"/>` + text(126, 84, 'GFCI', 'tag') + text(126, 102, 'compares', 'small') + text(250, 50, 'out: 5.00 A', 'lbl') + text(250, 106, 'back: 4.97 A', 'lbl') + text(26, 50, 'hot', 'small', 'start') + text(26, 134, 'neutral', 'small', 'start')
        + '<path class="hs-leak" d="M306 60V160"/><path class="w" d="M294 160H318M298 166H314M302 172H310"/>' + text(290, 172, 'missing: 30 mA', 'lbl', 'end')] },
    'supply-chain': { cap: 'The voltage at each stage of a simple adapter. Screen A is on a much smaller scale than the others.', list: ['A, from the wall: a sine wave, 120 V RMS.', 'B, after the transformer: a sine wave, 12 V RMS, with a peak of 17 V.', 'C, after the diodes and across the capacitor: always positive, between about 12 and 16 V, with 120 small dips a second.', 'D, after the regulator: a flat 9 V.'],
      body: () => [340, 168, chain([['trans-', 'former'], ['diodes +', 'capacitor'], ['regu-', 'lator']], true)] },
    'supply-blocks': { cap: 'Points A to D are where the scope can look.', list: ['A is the wall side of the transformer.', 'B is between the transformer and the diodes.', 'C is after the diodes, across the capacitor.', 'D is the output, after the regulator.'],
      body: () => [340, 92, chain([['trans-', 'former'], ['diodes +', 'capacitor'], ['regu-', 'lator']], false)] },
    'gate-supply': { cap: 'An adapter made for a country with a 240 V, 50 Hz supply.', list: ['The wall supply is 240 V RMS at 50 Hz.', 'The transformer has 1,200 turns on the wall side and 50 turns on the other side.', 'A bridge of four silicon diodes feeds a capacitor.', 'A regulator holds the output at 5 V.'],
      body: () => [340, 118, wire('M10 44H40M112 44H132M192 44H206M262 44H276') + [[76, 72, '1,200 : 50', 'turns'], [162, 60, 'bridge', '4 diodes'], [234, 56, 'capa-', 'citor'], [304, 62, 'regulator', '5 V']].map(([x, w, a, b]) => `<rect class="hs-block" x="${x - w / 2}" y="20" width="${w}" height="50" rx="6"/>` + text(x, 41, a, 'small') + text(x, 57, b, 'small')).join('') + text(10, 94, '240 V, 50 Hz', 'lbl', 'start') + text(330, 94, 'output', 'lbl', 'end')] },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => {
    const alt = `${f.cap} The words under the drawing describe it in full.`;
    return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }];
  }));
}
