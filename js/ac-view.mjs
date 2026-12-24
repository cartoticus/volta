/* The three benches for the AC lessons: an oscilloscope, one household circuit and a power supply.
   Each has the same shape as the soldering bench: mount(root, {board, onChange, say}) returns {paint}. */
import { $, $$, esc } from './ui.mjs';
import { figure } from './figures.mjs';
import { heatAC, heatDC, scopeArt, sine, turnKnob } from './scope.mjs';
import { EVENTS, houseArt, houseWords, makeHouse, runEvent, settle } from './house.mjs';
import { POINTS, rippleOf, run, waveOf } from './supply.mjs';

const knob = (name, id) => `<div class="ac-knob" role="group" aria-label="${name}"><span>${name}</span><button type="button" class="btn quiet" data-knob="${id}" data-by="-1" aria-label="${name}: less">−</button><b data-shows="${id}"></b><button type="button" class="btn quiet" data-knob="${id}" data-by="1" aria-label="${name}: more">+</button></div>`;
const screen = '<svg class="sc-svg" viewBox="0 0 300 262" role="img"></svg>';

export function mountScope(root, { board, onChange, say }) {
  root.innerHTML = `${screen}<div class="ac-knobs">${knob('Volts per square', 'volts')}${knob('Time per square', 'ms')}</div>
    <div class="ac-match"><p class="small">Two equal 10 Ω resistors. One is on the wave above, the other on a DC supply.</p>${knob('DC supply', 'dc')}<div class="ac-heat" role="img"></div><p class="small" data-heat></p></div>`;
  $$('[data-knob]', root).forEach(b => { b.onclick = () => {
    const s = board().scope, by = +b.dataset.by;
    if (b.dataset.knob === 'dc') { s.dc = Math.max(0, Math.min(20, s.dc + by * 0.5)); say(''); } else say(turnKnob(s, b.dataset.knob, by));
    onChange();
  }; });
  return { paint() {
    const s = board().scope, svg = $('.sc-svg', root); svg.innerHTML = scopeArt({ f: sine(s.peak, s.period), volts: s.volts, ms: s.ms });
    svg.setAttribute('aria-label', `A sine wave. It rises ${s.peak / s.volts > 4 ? 'off the top of the screen' : `${(s.peak / s.volts).toFixed(1)} squares above the middle`}, and one full cycle is ${(s.period / s.ms).toFixed(1)} squares wide.`);
    $('[data-shows=volts]', root).textContent = `${s.volts} V`; $('[data-shows=ms]', root).textContent = `${s.ms} ms`; $('[data-shows=dc]', root).textContent = `${s.dc.toFixed(1)} V`;
    const a = heatAC(s), d = heatDC(s), close = Math.abs(d - a) <= a * 0.12, most = Math.max(a, d);
    $('.ac-heat', root).innerHTML = [['AC', a], ['DC', d]].map(([n, w]) => `<span>${n}</span><i style="width:${(w / most * 80).toFixed(1)}%"></i>`).join('');
    $('.ac-heat', root).setAttribute('aria-label', 'Bars for the heat in each resistor'); $('[data-heat]', root).textContent = close ? 'Both resistors are about equally hot.' : d < a ? 'The resistor on the wave is hotter.' : 'The resistor on DC is hotter.';
  } };
}

const TOGGLES = [['on', 'Appliance', 'off', 'on'], ['neutral', 'Neutral wire', 'broken', 'whole'], ['ground', 'Ground wire', 'broken', 'whole'], ['touch', 'Loose hot wire', 'clear of the case', 'touching the case'], ['person', 'Person', 'not touching', 'touching the case']];
export function mountHouse(root, { board, onChange, say }) {
  const protect = !!board().house.protect;
  root.innerHTML = `<svg class="hs-svg" viewBox="0 0 340 262" role="img"></svg><p class="small hs-words" role="status"></p><div class="row"><button type="button" class="btn" data-reset>Clear the fault and reset</button></div>
    ${protect ? `<fieldset class="hs-set"><legend>Protection fitted</legend><p class="small">A 15 A breaker, always.</p><div class="hs-tools">${['gfci', 'afci'].map(k => `<button type="button" class="btn quiet" data-fit="${k}"></button>`).join('')}</div></fieldset>
      <fieldset class="hs-set"><legend>What happens</legend><div class="hs-tools">${Object.entries(EVENTS).map(([id, [name]]) => `<button type="button" class="btn quiet" data-event="${id}">${esc(name)}</button>`).join('')}</div></fieldset>`
    : `<div class="hs-tools">${TOGGLES.map(([k]) => `<button type="button" class="btn quiet" data-flip="${k}"></button>`).join('')}</div>`}`;
  const told = trip => say(trip ? trip.by.map(b => `The ${b.what} tripped ${b.when}${b.when === 'at once' ? '' : ', which can be many minutes'}.`).join(' ') : '');
  $$('[data-flip]', root).forEach(b => { b.onclick = () => {
    const h = board().house, k = b.dataset.flip; h[k] = k === 'person' ? (h.person ? '' : 'case') : !h[k];
    told(settle(h)); onChange();
  }; });
  $$('[data-fit]', root).forEach(b => { b.onclick = () => { const h = board().house, was = h.event || 'none'; h[b.dataset.fit] = !h[b.dataset.fit]; Object.assign(h, { ...makeHouse(), gfci: h.gfci, afci: h.afci, event: '' }); say(was === 'none' ? '' : 'Protection changed. Now choose what happens.'); onChange(); }; });
  $$('[data-event]', root).forEach(b => { b.onclick = () => { told(runEvent(board().house, b.dataset.event)); onChange(); }; });
  $('[data-reset]', root).onclick = () => {
    const h = board().house; h.tripped = null;
    if (protect) Object.assign(h, makeHouse(), { gfci: h.gfci, afci: h.afci, event: '' });
    const again = settle(h); say(again ? 'It tripped again, because the fault is still there.' : 'The breaker is back on.'); onChange();
    (again ? $('[data-reset]', root) : $('.hs-tools button', root)).focus({ preventScroll: true });
  };
  return { paint() {
    const h = board().house, words = houseWords(h);
    $('.hs-svg', root).innerHTML = houseArt(h); $('.hs-svg', root).setAttribute('aria-label', words); if ($('.hs-words', root).textContent !== words) $('.hs-words', root).textContent = words;
    const reset = $('[data-reset]', root); reset.hidden = !h.tripped; reset.textContent = protect ? 'Clear the fault and reset' : 'Reset the breaker';
    for (const [k, name, no, yes] of TOGGLES) { const b = $(`[data-flip=${k}]`, root); if (b) b.textContent = `${name}: ${h[k] ? yes : no}`; }
    for (const k of ['gfci', 'afci']) { const b = $(`[data-fit=${k}]`, root); if (b) { b.textContent = `${k.toUpperCase()}: ${h[k] ? 'fitted' : 'none'}`; b.setAttribute('aria-pressed', String(h[k])); } }
    $$('[data-event]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.event === h.event)));
  } };
}

const CAPS = [470, 1000, 2200, 4700];
export function mountSupply(root, { board, onChange, say }) {
  root.innerHTML = `${figure('supply-blocks')}<div class="seg" role="group" aria-label="Where the scope is connected">${Object.keys(POINTS).map(p => `<button type="button" data-point="${p}">${p}</button>`).join('')}</div>
    <p class="small ac-at"></p>${screen}<p class="small ac-ripple"></p><div class="ac-caps"><p class="small">Smoothing capacitor</p><div class="seg" role="group" aria-label="Smoothing capacitor">${CAPS.map(c => `<button type="button" data-cap="${c}">${c} µF</button>`).join('')}</div></div>`;
  $$('[data-point]', root).forEach(b => { b.onclick = () => { const s = board().supply; s.at = b.dataset.point; if (!s.seen.includes(s.at)) s.seen.push(s.at); say(''); onChange(); }; });
  $$('[data-cap]', root).forEach(b => { b.onclick = () => { board().supply.farads = +b.dataset.cap * 1e-6; say(''); onChange(); }; });
  return { paint() {
    const s = board().supply, waves = run(s), list = waves[s.at], [name, volts] = POINTS[s.at], svg = $('.sc-svg', root), low = Math.min(...list), high = Math.max(...list);
    svg.innerHTML = scopeArt({ f: waveOf(list, s.hz), volts, ms: 5 });
    svg.setAttribute('aria-label', high - low < 0.05 ? `${name}. A flat line, ${(high / volts).toFixed(1)} squares above the middle.` : `${name}. The trace moves between ${(low / volts).toFixed(1)} and ${(high / volts).toFixed(1)} squares from the middle.${s.at === 'C' ? ` It has ${waveCount(list, s.hz)} humps across the screen.` : ''}`);
    $('.ac-at', root).textContent = `The scope is at ${name}.`; $('.ac-ripple', root).textContent = s.at === 'C' ? `Ripple here: ${rippleOf(list).toFixed(1)} V from top to bottom.` : '';
    $$('[data-point]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.point === s.at)));
    $$('[data-cap]', root).forEach(b => b.setAttribute('aria-pressed', String(Math.round(s.farads * 1e6) === +b.dataset.cap)));
    $('.ac-caps', root).hidden = !s.swap;
  } };
}
/** Humps on a screen that shows 50 ms. */
function waveCount(list, hz) {
  const mid = (Math.max(...list) + Math.min(...list)) / 2, f = waveOf(list, hz); let n = 0;
  for (let t = 0.1, was = f(0); t <= 50; t += 0.1) { const v = f(t); if (v > mid && was <= mid) n++; was = v; }
  return n;
}
