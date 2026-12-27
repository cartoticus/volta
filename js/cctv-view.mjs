/* The benches for the security camera labs and for the fault gate. Each has the same shape as the others:
   mount(root, {board, onChange, say}) returns {paint}. */
import { $, $$ } from './ui.mjs';
import { linkArt, runArt, siteArt, systemArt } from './cctv-art.mjs';
import { CABLES, CCTV_GATE, ENDS, LENSES, PLACES, TARGETS, WIRES, hasPicture, linkResult, makeSystem, runView, siteView, systemVolts } from './cctv.mjs';

const shell = (h, controls, more = '') => `<svg class="hs-svg" viewBox="0 0 340 ${h}" role="img"></svg>${more}<p class="small hs-words" role="status"></p>${controls}`;
const group = (title, key, list, cls = 'seg') => `<fieldset class="hs-set"><legend>${title}</legend><div class="${cls}">${list.map(([k, name]) => `<button type="button"${cls === 'seg' ? '' : ' class="btn quiet"'} data-set="${key}" data-to="${k}">${name}</button>`).join('')}</div></fieldset>`;
/** Buttons that each set one value of the model. */
function wire(root, model, after) { $$('[data-set]', root).forEach(b => { b.onclick = () => { const m = model(), k = b.dataset.set; m[k] = typeof m[k] === 'number' ? +b.dataset.to : typeof m[k] === 'boolean' ? b.dataset.to === 'true' : b.dataset.to; after(); }; }); }
function put(root, model, art, words) {
  const svg = $('.hs-svg', root), p = $('.hs-words', root); svg.innerHTML = art; svg.setAttribute('aria-label', words); if (p.textContent !== words) p.textContent = words;
  $$('[data-set]', root).forEach(b => b.setAttribute('aria-pressed', String(String(model[b.dataset.set]) === b.dataset.to)));
}
const YESNO = (a, b) => [['false', a], ['true', b]];

/* ---- where the camera goes ---- */
/** The face at the target as the recorder would keep it: as many blocks across as the camera puts pixels on it. */
function drawFace(canvas, px, dark) {
  const n = Math.max(2, Math.round(px * 0.525)), small = document.createElement('canvas'), g = small.getContext('2d'), c = canvas.getContext('2d'), W = canvas.width; small.width = small.height = n; g.scale(n / 40, n / 40);
  g.fillStyle = dark ? '#f4f6ea' : '#6d8f86'; g.fillRect(0, 0, 40, 40);
  const fill = (color, draw) => { g.fillStyle = dark ? '#14110f' : color; g.beginPath(); draw(); g.fill(); };
  fill('#3a2a1e', () => g.ellipse(20, 17, 14, 15, 0, 0, 7)); fill('#c98f6b', () => g.ellipse(20, 21, 11.5, 14, 0, 0, 7));
  for (const x of [15, 25]) { fill('#fff', () => g.ellipse(x, 19, 2.6, 1.6, 0, 0, 7)); fill('#22303a', () => g.ellipse(x, 19, 1.3, 1.5, 0, 0, 7)); fill('#3a2a1e', () => g.rect(x - 3, 15, 6, 1.2)); }
  fill('#a8704f', () => g.ellipse(20, 24, 1.6, 2.6, 0, 0, 7)); fill('#8d3f3a', () => g.ellipse(20, 29.5, 4, 1.4, 0, 0, 7));
  c.imageSmoothingEnabled = false; c.drawImage(small, 0, 0, W, W);
}
export function mountSite(root, { board, onChange, say }) {
  root.innerHTML = shell(272, group('Place of the camera', 'place', Object.entries(PLACES).map(([k, [n]]) => [k, n]), 'hs-tools') + group('Lens', 'lens', LENSES.map(f => [f, `${f} mm`])), '<div class="cc-face"><canvas width="120" height="120" aria-hidden="true"></canvas><p class="small">A face there, as the recorder keeps it.</p></div>');
  wire(root, () => board().site, () => { say(''); onChange(); });
  return { paint() {
    const s = board().site, v = siteView(s), [where] = PLACES[s.place], [what] = TARGETS[s.target];
    put(root, s, siteArt(s), `${where}, ${s.lens} mm lens, ${Math.round(v.feet)} ft from ${what}. ${s.ask ? 'The width of the view is for you to work out.' : `The view is ${v.width.toFixed(1)} ft wide there, with ${Math.round(v.px)} pixels per foot: enough to ${v.level}.`}${v.dark ? ' But the bright street is behind the face, so the face is almost black.' : ''}${v.prying ? ' The view takes in the fitting rooms.' : ''}`);
    drawFace($('canvas', root), v.px, v.dark);
  } };
}

/* ---- one cable ---- */
export function mountLink(root, { board, onChange, say }) {
  root.innerHTML = shell(178, group('Cable', 'cable', Object.entries(CABLES), 'hs-tools') + group('On its ends', 'ends', Object.entries(ENDS), 'hs-tools') + group('Halfway', 'middle', YESNO('Nothing', 'A network switch')));
  wire(root, () => board().link, () => { say(''); onChange(); });
  return { paint() { const l = board().link, r = linkResult(l); put(root, l, linkArt(l, r.ok), `A ${l.camera === 'net' ? 'network camera' : 'coax camera'}, ${l.feet} ft from its ${l.camera === 'net' ? 'switch' : 'recorder'}. ${r.why}`); } };
}

/* ---- a 12 V run ---- */
export function mountRun(root, { board, onChange, say }) {
  root.innerHTML = shell(150, group('Time of day', 'dark', YESNO('Day', 'Night')) + `<div data-wires>${group('Wire', 'awg', Object.keys(WIRES).map(w => [w, `${w} AWG`]))}</div><div data-feet>${group('Distance from supply to camera', 'feet', [50, 100, 150, 200].map(f => [f, `${f} ft`]))}</div>`);
  wire(root, () => board().run, () => { say(''); onChange(); });
  return { paint() {
    const r = board().run, v = runView(r); $('[data-wires]', root).hidden = !!r.fixed; $('[data-feet]', root).hidden = !r.move;
    put(root, r, runArt({ ...r, ...v }), `${r.dark ? `Night. The infrared lights are on, and the camera draws ${r.night} A.` : `Day. The camera draws ${r.day} A.`} ${r.count ? `The supply feeds ${r.count} cameras like this one. ` : ''}It is ${r.feet} ft from the supply, on ${r.awg} AWG wire. ${r.ask ? '' : `${v.volts.toFixed(2)} V reaches the camera. `}${v.works ? 'There is a picture.' : 'That is under 10.8 V, so the camera keeps restarting.'}`);
  } };
}

/* ---- a system with one fault ---- */
export function mountSystem(root, { board, onChange, say }) {
  root.innerHTML = shell(286, group('Meter, on DC volts, with everything connected', 'at', [['box', 'Box end'], ['camera', 'Camera end']]) + group('Time of day', 'dark', YESNO('Day', 'Night')) + group('Camera', 'spare', YESNO('This one', 'A good one')) + group('Cable for the picture', 'lead', YESNO('Its own coax', 'A test cable')) + group('Recorder', 'other', YESNO('Input 1', 'Input 2')));
  wire(root, () => board().system, () => { say(''); onChange(); });
  return { paint() {
    const s = board().system, lit = hasPicture(s);
    put(root, s, systemArt({ ...s, lit }), `${s.dark ? 'Night' : 'Day'}. ${lit ? 'There is a picture.' : 'There is no picture.'} ${s.at ? `At the ${s.at} end, the meter shows ${systemVolts(s, s.at).toFixed(1).replace('-', '−')} V.` : 'The meter is not connected.'}`);
  } };
}
/** The same bench in the gate, with its own fault. */
export function mountGateSystem(root) {
  const board = { system: makeSystem(CCTV_GATE.fault, CCTV_GATE) }, view = mountSystem(root, { board: () => board, say() {}, onChange: () => view.paint() });
  view.paint();
}
