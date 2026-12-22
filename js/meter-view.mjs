/* How to use a multimeter: the guide screen, and the dial symbols the labs share with it.
   The text is in data/meter.json. */
import { $, $$, esc, DANGER } from './ui.mjs';

/* Each symbol as printed on a dial, drawn in a 40 by 24 box. */
const t = (x, s, size = 15) => `<text x="${x}" y="17" text-anchor="middle" font-size="${size}">${s}</text>`;
const dc = '<path d="M23 9H37M23 14H26.5M28.3 14H31.7M33.5 14H37"/>', ac = '<path d="M23 12C25.5 6 28 6 30 12S34.5 18 37 12"/>';
const ICON = {
  off: t(20, 'OFF', 12), dcv: t(13, 'V') + dc, mv: t(11, 'mV') + dc, acv: t(13, 'V') + ac, ohms: t(20, 'Ω', 18),
  cont: '<circle cx="11" cy="12" r="2" class="f"/><path d="M16 7.5Q19 12 16 16.5M21 5Q25.5 12 21 19M26 2.5Q32 12 26 21.5"/>',
  diode: '<path d="M4 12H14M26 12H36M26 5V19"/><path class="f" d="M14 5L26 12L14 19Z"/>',
  cap: '<path d="M6 12H17M23 12H34M17 4V20M23 4V20"/>', temp: t(20, '°C'), ua: t(11, 'µA') + dc, ma: t(11, 'mA') + dc, a10: t(11, '10A', 12) + dc,
  hz: t(20, 'Hz'), ncv: t(20, 'NCV', 13), clamp: t(13, 'A') + ac,
};
export const dialIcon = id => `<svg class="dial-icon" viewBox="0 0 40 24" aria-hidden="true">${ICON[id]}</svg>`;

/** The meter itself. Positions run clockwise from Off. */
function meterPicture() {
  const ring = ['off', 'dcv', 'mv', 'acv', 'ohms', 'cont', 'diode', 'cap', 'temp', 'ua', 'ma', 'a10'];
  const spots = ring.map((id, i) => {
    const a = (i / ring.length) * 2 * Math.PI - Math.PI / 2, x = 150 + Math.cos(a) * 84, y = 212 + Math.sin(a) * 84;
    return `<g transform="translate(${(x - 18).toFixed(1)} ${(y - 11).toFixed(1)}) scale(.9)">${ICON[id]}</g>`;
  }).join('');
  const jack = (x, name, cls = '') => `<circle class="jack ${cls}" cx="${x}" cy="352" r="11"/><text x="${x}" y="384" text-anchor="middle" font-size="12">${name}</text>`;
  return `<figure class="fig meter-pic"><svg viewBox="0 0 300 410" role="img" aria-label="A multimeter. A display at the top, a round dial in the middle with twelve positions, and four jacks along the bottom: 10 A, mA µA, COM and V ohms. The black lead is in COM and the red lead is in V ohms.">
    <rect class="case" x="20" y="8" width="260" height="394" rx="26"/><rect class="screen" x="46" y="28" width="208" height="62" rx="8"/><text class="digits" x="240" y="72" text-anchor="end">9.00 V</text>
    ${spots}<circle class="knob" cx="150" cy="212" r="48"/><path class="pointer" d="M150 212L171 176"/>
    ${jack(62, '10 A')}${jack(120, 'mA µA')}${jack(180, 'COM', 'black')}${jack(240, 'VΩ', 'red')}</svg>
    <figcaption>A typical layout, set to DC volts. Yours may place things differently or leave some out.</figcaption></figure>`;
}

/** opts: {data, at (setting id to scroll to), onLab(route), onBack} */
export function mountMeter(root, { data, at, onLab, onBack }) {
  const link = s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.t)}</a>`;
  const groups = [['Battery-level settings', data.settings.filter(s => !s.theory)], ['AC settings: read about these, do not try them', data.settings.filter(s => s.theory)]];
  const defs = list => list.map(x => `<article class="gl"><h3>${esc(x.t)}</h3><p>${esc(x.p)}</p></article>`).join('');
  root.innerHTML = `<div class="meter-guide"><button class="btn quiet" id="meterBack">Back to the bench</button>
    <div class="view-head"><h1>How to use a multimeter</h1><p>Every setting on the dial: what it measures, what people use it for, and how to connect it.</p></div>
    <div class="note ai-notice"><b>Reviewed by AI only.</b> No qualified person has checked this guide, so it may contain mistakes. Your meter's own manual wins wherever the two differ. Each part links to its source.</div>
    <nav class="meter-jump" aria-label="Settings">${data.settings.map(s => `<button class="btn quiet" data-jump="${esc(s.id)}">${dialIcon(s.id)}<span>${esc(s.name)}</span></button>`).join('')}</nav>
    <section class="section"><h2>The meter</h2>${meterPicture()}<p>The <b>dial</b> chooses what to measure. The <b>jacks</b> choose which way the current goes through the meter. The two have to agree, and a red lead left in the wrong jack is the most common way to blow a meter's fuse.</p>${defs(data.jacks)}</section>
    <section class="section read"><h2>Every time you measure</h2><ol>${data.before.map(x => `<li>${esc(x)}</li>`).join('')}</ol></section>
    ${groups.map(([h, list]) => `<section class="section"><h2>${h}</h2>${list[0].theory ? DANGER : ''}${list.map(s => `<article class="setting" id="set-${esc(s.id)}" tabindex="-1"><h3>${dialIcon(s.id)} ${esc(s.name)}</h3><p>${esc(s.what)}</p>
      <p class="how"><b>Connect:</b> ${esc(s.place)}. <b>Red lead:</b> ${esc(s.jack)}.</p>
      <p><b>Commonly used for</b></p><ul>${s.uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul>
      <p><b>Watch out:</b> ${esc(s.watch)}</p>
      <p class="small sources">${s.src.map(link).join(' and ')}</p>
      <button class="btn quiet" data-go="${esc(`${s.lab}/${s.id}`)}">${s.theory ? 'Try it on screen' : 'Practice this setting'}<span class="sr">: ${esc(s.name)}</span></button></article>`).join('')}</section>`).join('')}
    <section class="section"><h2>Buttons and other markings</h2>${defs(data.more)}<p class="small sources">${link(data.moreSrc)}</p></section>
    <section class="section"><h2>CAT ratings</h2><p>${esc(data.cat.p)}</p><table class="log"><tbody>${data.cat.rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p>${esc(data.cat.after)}</p><p class="small sources">${link(data.cat.src)} and ${link(data.cat.leads)}</p></section>
    <p class="small muted">Sources checked ${esc(data.checked)}.</p></div>`;
  const jump = id => { const el = $(`#set-${id}`, root); if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); } };
  $('#meterBack', root).onclick = onBack;
  $$('[data-jump]', root).forEach(b => { b.onclick = () => jump(b.dataset.jump); });
  $$('[data-go]', root).forEach(b => { b.onclick = () => onLab(b.dataset.go); });
  if (at && data.settings.some(s => s.id === at)) setTimeout(() => jump(at));      // after the screen has scrolled to its top
}
