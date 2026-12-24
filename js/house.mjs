/* One 120 V household circuit, as a model: a breaker panel, a hot, a neutral and a ground wire, and one
   appliance with a metal case. Study only: it shows what each wire carries, not how to work on one.
   Everything is plain resistance in RMS values, so the DC solver gives exact answers. No DOM. */
import { solve } from './circuit.mjs';

export const SUPPLY = 120, BREAKER = 15, GFCI = 0.005;
const WIRE = 0.15, SOURCE = 0.1, CONTACT = 0.05, BODY = 2000;      // ohms. BODY: about what OSHA's figures imply for damp skin
const INSTANT = 8;                                                   // times the breaker's rating, where its magnet acts at once

/** load: ohms, or 0 for none. person: '' | 'case' (touching the case and the earth) | 'hot' (hot and earth) | 'across' (hot and neutral). arc: a sparking connection. */
export const makeHouse = (over = {}) => ({ volts: SUPPLY, load: 24, on: false, neutral: true, ground: true, touch: false, person: '', solid: false, leak: 0, arc: false, gfci: false, afci: false, tripped: null, ...over });

/** Amps in each wire, and volts from each place to earth, with the breaker closed or open. Node 0 is the bar in the
    panel where neutral and ground meet earth. */
export function flows(h, closed = !h.tripped) {
  const HOT = 1, APP = 2, RET = 3, CASE = 4, parts = [], add = (a, b, ohms) => { const p = { a, b, ohms }; parts.push(p); return p; };
  if (closed) parts.push({ a: HOT, b: 0, ohms: SOURCE }, { a: 0, b: HOT, amps: h.volts / SOURCE });
  const hot = add(HOT, APP, WIRE), neutral = h.neutral && add(RET, 0, WIRE), ground = h.ground && add(CASE, 0, WIRE);
  if (h.on && h.load) add(APP, RET, h.load);
  if (h.touch) add(APP, CASE, CONTACT);
  if (h.solid) add(APP, RET, CONTACT);
  if (h.leak) add(APP, 0, h.leak);
  const person = h.person && add(h.person === 'case' ? CASE : APP, h.person === 'across' ? RET : 0, BODY);
  const v = solve(5, parts), amps = p => (p ? Math.abs(v[p.a] - v[p.b]) / p.ohms : 0), tidy = x => (x < 1e-6 ? 0 : x);
  return { hot: tidy(amps(hot)), neutral: tidy(amps(neutral)), ground: tidy(amps(ground)), person: tidy(amps(person)), caseVolts: tidy(Math.abs(v[CASE])), hotVolts: tidy(Math.abs(v[APP])), returnVolts: tidy(Math.abs(v[RET])) };
}
/** Which protection acts, and how soon. Only what is fitted can act, and the breaker always is. */
export function trips(h, f = flows(h, true)) {
  const by = [];
  if (f.hot >= BREAKER * INSTANT) by.push({ what: 'breaker', when: 'at once' });
  if (h.gfci && Math.abs(f.hot - f.neutral) >= GFCI) by.push({ what: 'GFCI', when: 'at once' });
  if (h.afci && h.arc) by.push({ what: 'AFCI', when: 'at once' });
  if (!by.length && f.hot > BREAKER * 1.1) by.push({ what: 'breaker', when: 'after a while' });
  return by;
}
/** Lets the protection do its job. Returns the trip that just happened, or null. What flowed at that moment is kept. */
export function settle(h) {
  if (h.tripped) return null;
  const f = flows(h), by = trips(h, f);
  if (!by.length) return null;
  h.tripped = { by, flows: f };
  return h.tripped;
}
export const sayAmps = a => (a === 0 ? '0 A' : a < 1 ? `${a < 0.01 ? (a * 1000).toFixed(1) : Math.round(a * 1000)} mA` : a < 100 ? `${a.toFixed(1)} A` : `about ${Math.round(a / 10) * 10} A`);

/** What happens on a circuit with chosen protection. Each is a change to a healthy circuit. */
export const EVENTS = {
  normal: ['A heater, working normally', { on: true, load: 12 }],
  overload: ['Two heaters at once', { on: true, load: 5.4 }],
  solid: ['Hot touches neutral, metal to metal', { solid: true }],
  leak: ['Damp tool leaks to earth', { on: true, load: 24, leak: 6000 }],
  earth: ['Someone touches hot and earth', { on: true, load: 24, person: 'hot' }],
  across: ['Someone touches hot and neutral', { on: true, load: 24, person: 'across' }],
  arc: ['Loose connection sparks', { on: true, load: 24, arc: true }],
};
/** Runs one event on a healthy circuit with the protection h has. */
export function runEvent(h, id) {
  const { gfci, afci } = h;
  Object.assign(h, makeHouse(), { gfci, afci, event: id }, EVENTS[id][1]);
  return settle(h);
}

/* ---- the drawing ---- */
const t = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${s}</text>`;
/** 340 by 270. show: false leaves the currents out. */
export function houseArt(h, { show = true } = {}) {
  const f = h.tripped ? h.tripped.flows : flows(h), Y = { hot: 62, neutral: 118, ground: 174 }, open = !!h.tripped, wide = a => (a > 100 ? 7 : a > 0.5 ? 4.5 : a > 0 ? 3 : 2);
  const line = (k, whole) => `<path class="hs-${k}" style="stroke-width:${show ? wide(f[k]) : 3}" d="${whole ? `M92 ${Y[k]}H236` : `M92 ${Y[k]}H152M176 ${Y[k]}H236`}"/>${whole ? '' : `<path class="bad" d="M157 ${Y[k] - 7}l14 14m0 -14l-14 14"/>`}`;
  const amps = k => (show ? t(164, Y[k] - (k !== 'hot' && !h[k] ? 14 : 10), sayAmps(f[k]), f[k] > 100 ? 'hs-num big' : 'hs-num') : '');
  const lit = h.on && f.neutral > 0.5 && !open;
  return `<rect class="hs-box" x="10" y="26" width="82" height="180" rx="8"/>${t(51, 18, 'PANEL', 'tag')}
    <path class="hs-hot" style="stroke-width:3" d="M22 ${Y.hot}H34M${open ? `34 ${Y.hot}L54 ${Y.hot - 16}` : `34 ${Y.hot}H60`}M60 ${Y.hot}H92"/><circle class="dot" cx="34" cy="${Y.hot}" r="3"/><circle class="dot" cx="60" cy="${Y.hot}" r="3"/>${t(51, Y.hot + 20, 'breaker', 'small')}
    <path class="hs-neutral" style="stroke-width:3" d="M46 ${Y.neutral}H92"/><path class="hs-ground" style="stroke-width:3" d="M46 ${Y.ground}H92"/><path class="w thick" d="M46 ${Y.neutral - 8}V${Y.ground + 8}"/><path class="w" d="M46 ${Y.ground + 8}V222M34 222H58M38 228H54M42 234H50"/>${t(64, 232, 'earth', 'small', 'start')}
    ${['hot', 'neutral', 'ground'].map(k => line(k, k === 'hot' || h[k]) + t(98, Y[k] + 17, k, 'lbl', 'start') + amps(k)).join('')}
    <rect class="hs-case${show && f.caseVolts > 50 && !open ? ' live' : ''}" x="236" y="40" width="92" height="152" rx="10"/>${t(282, 22, 'METAL CASE', 'tag')}
    <path class="hs-hot" style="stroke-width:3" d="M236 ${Y.hot}H282V72"/><path class="hs-neutral" style="stroke-width:3" d="M282 108V${Y.neutral}H236"/>
    ${h.on ? '' : `<circle class="dot" cx="258" cy="${Y.hot}" r="3"/>`}<rect class="hs-load${lit ? ' on' : ''}" x="262" y="72" width="40" height="36" rx="4"/>${t(282, 95, h.on ? 'ON' : 'OFF', 'small')}
    <circle class="dot" cx="236" cy="${Y.ground}" r="4"/>
    ${h.touch ? `<path class="hs-hot" style="stroke-width:3" d="M270 ${Y.hot}L292 42"/><path class="bad" d="M286 34l12 12m0 -12l-12 12"/>` : ''}
    ${h.solid ? `<path class="bad" d="M200 ${Y.hot}V${Y.neutral}"/>` : ''}
    ${h.arc ? `<path class="hs-spark" d="M206 ${Y.hot - 14}l-7 12h7l-6 13l14 -16h-7l6 -9z"/>` : ''}
    ${h.leak ? `<path class="hs-leak" d="M222 ${Y.hot}V214"/>${t(222, 228, 'leak', 'small')}` : ''}
    ${h.person ? `<g class="hs-person" transform="translate(${h.person === 'case' ? 310 : 215} ${h.person === 'across' ? 74 : 208})"><circle r="8"/><path d="M0 8V30M-11 16H11M0 30L-8 44M0 30L8 44"/></g>${h.person === 'across' ? '' : `<path class="hs-leak" d="M${h.person === 'case' ? '310 200V192' : `215 200V${Y.hot}`}"/><path class="w faint" d="M190 253H336"/>`}${show ? t(h.person === 'case' ? 292 : h.person === 'across' ? 196 : 232, h.person === 'across' ? 84 : 240, sayAmps(f.person), 'hs-num big', h.person === 'hot' ? 'start' : 'end') : ''}` : ''}`;
}
/** The same picture in words. */
export function houseWords(h) {
  const f = h.tripped ? h.tripped.flows : flows(h), by = h.tripped?.by.map(b => `The ${b.what} tripped ${b.when}`).join('. ');
  return `${by ? `${by}. When it did, the` : 'The'} hot wire carried ${sayAmps(f.hot)}, the neutral ${sayAmps(f.neutral)} and the ground wire ${sayAmps(f.ground)}.${h.person ? ` Through the person: ${sayAmps(f.person)}.` : ''}${h.ground && !f.ground && f.hot - f.neutral > 0.001 ? ` Missing from the neutral: ${sayAmps(f.hot - f.neutral)}.` : ''}`.replace(/carried/, by ? 'carried' : 'carries')
    + (h.tripped ? ' The circuit is off now.' : ` The metal case is at ${Math.round(f.caseVolts)} V to earth.${!h.neutral ? ` The appliance's end of the neutral wire is at ${Math.round(f.returnVolts)} V.` : ''}`);
}
