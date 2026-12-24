/* Waves and an oscilloscope screen, as pure functions: no DOM. The lessons, the gate and the labs all draw
   their waves here, so a picture and its numbers cannot drift apart. Time is in milliseconds. */
export const COLS = 10, ROWS = 8;
const CELL = 30, W = COLS * CELL, H = ROWS * CELL;
export const sine = (peak, period) => t => peak * Math.sin(2 * Math.PI * t / period);
export const rmsOf = peak => peak / Math.SQRT2;
export const VOLTS = [0.5, 1, 2, 5, 10], TIMES = [0.5, 1, 2, 5, 10];

/** The screen: ten squares across and eight up. f(t) in volts. zero: squares from the middle down to 0 V. */
export function scopeArt({ f, volts, ms, zero = 0, label = '', x = 0, y = 0 }) {
  const mid = H / 2 + zero * CELL, at = v => Math.max(-3, Math.min(H + 3, mid - v / volts * CELL)), pts = [];
  for (let i = 0; i <= 600; i++) pts.push(`${(i / 600 * W).toFixed(1)} ${at(f(i / 600 * COLS * ms)).toFixed(1)}`);
  const grid = Array.from({ length: COLS - 1 }, (_, i) => `M${(i + 1) * CELL} 0V${H}`).join('') + Array.from({ length: ROWS - 1 }, (_, i) => `M0 ${(i + 1) * CELL}H${W}`).join('');
  const ticks = Array.from({ length: COLS * 5 - 1 }, (_, i) => `M${(i + 1) * CELL / 5} ${mid - 3}v6`).join('') + Array.from({ length: ROWS * 5 - 1 }, (_, i) => `M${W / 2 - 3} ${(i + 1) * CELL / 5}h6`).join('');
  return `<g transform="translate(${x} ${y})"><rect class="sc-screen" width="${W}" height="${H}" rx="4"/><path class="sc-grid" d="${grid}"/><path class="sc-axis" d="M0 ${mid}H${W}M${W / 2} 0V${H}${ticks}"/><path class="sc-trace" d="M${pts.join('L')}"/>
    <text class="sc-text" x="6" y="${H + 17}">${volts} V per square</text><text class="sc-text" x="${W - 6}" y="${H + 17}" text-anchor="end">${ms} ms per square</text>${label ? `<text class="sc-text" x="6" y="15">${label}</text>` : ''}</g>`;
}

/** The scope lab: a signal from a generator, the two scale knobs, and a DC supply to match it against. */
export const makeScope = (peak, period) => ({ peak, period, volts: 10, ms: 10, dc: 0 });
/** Can the wave be read? It has to stay on the screen, use a good part of it, and show one to four cycles. */
export function readable(s) {
  const up = s.peak / s.volts, cycles = COLS * s.ms / s.period;
  return up <= 4 && up >= 1.5 && cycles >= 1 && cycles <= 4;
}
export const LOAD = 10;                         // ohms, in both of the resistors that are compared
export const heatAC = s => rmsOf(s.peak) ** 2 / LOAD, heatDC = s => s.dc ** 2 / LOAD;
/** Is the DC supply at the half volt nearest the RMS voltage of the wave? */
export const matched = s => Math.abs(s.dc - rmsOf(s.peak)) <= 0.25;
export function turnKnob(s, knob, by) {
  const list = knob === 'volts' ? VOLTS : TIMES, i = list.indexOf(s[knob]) + by;
  if (i < 0 || i >= list.length) return 'That knob is at its end.';
  s[knob] = list[i];
  const over = s.peak / s.volts > 4;
  return `${s[knob]} ${knob === 'volts' ? 'V' : 'ms'} per square.${over ? ' The wave runs off the screen, so its peak cannot be read.' : ''}`;
}
