/* How to use a multimeter: the guide screen, and the dial symbols the labs share with it.
   The text is in data/meter.json. */
import { $, $$, esc, DANGER } from './ui.mjs';

/* Each symbol as printed on a dial, drawn in a 40 by 24 box. */
const t = (x, s, size = 15) => `<text x="${x}" y="17" text-anchor="middle" style="font-size:${size}px">${s}</text>`;
const dc = '<path d="M23 9H37M23 14H26.5M28.3 14H31.7M33.5 14H37"/>', ac = '<path d="M23 12C25.5 6 28 6 30 12S34.5 18 37 12"/>';
const ICON = {
  off: t(20, 'OFF', 12), dcv: t(13, 'V') + dc, mv: t(10, 'mV', 13) + dc, acv: t(13, 'V') + ac, ohms: t(20, 'Ω', 18),
  cont: '<circle cx="11" cy="12" r="2" class="f"/><path d="M16 7.5Q19 12 16 16.5M21 5Q25.5 12 21 19M26 2.5Q32 12 26 21.5"/>',
  diode: '<path d="M4 12H14M26 12H36M26 5V19"/><path class="f" d="M14 5L26 12L14 19Z"/>',
  cap: '<path d="M6 12H17M23 12H34M17 4V20M23 4V20"/>', temp: t(20, '°C'), ua: t(10, 'µA', 13) + dc, ma: t(10, 'mA', 13) + dc, a10: t(10, '10A', 11) + dc,
  hz: t(20, 'Hz'), ncv: t(20, 'NCV', 13), clamp: t(13, 'A') + ac,
};
export const dialIcon = id => `<svg class="dial-icon" viewBox="0 0 40 24" aria-hidden="true">${ICON[id]}</svg>`;

/* The meter itself, drawn in a 320 by 588 box. The dial turns about (160, 300). */
const PORTS = { '10A': 64, mA: 128, COM: 192, V: 256 };
const lead = x => `<circle cx="${x}" cy="478" r="14"/><rect x="${x - 8}" y="474" width="16" height="52" rx="7"/><path class="mm-shine" d="M${x - 3} 482V518"/><path class="mm-cable" d="M${x} 524V588"/>`;
/** The point r from the middle of the dial, deg clockwise from the top. */
const polar = (r, deg) => { const a = (deg - 90) * Math.PI / 180; return `${(160 + Math.cos(a) * r).toFixed(1)} ${(300 + Math.sin(a) * r).toFixed(1)}`; };
const link = s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.t)}</a>`;
/** A handheld meter. ring: setting ids clockwise from the top. on: the one selected. jack: where the red lead is. */
export function meterArt({ ring, on, jack = 'V', display = '', label }) {
  const step = 360 / ring.length;
  return `<svg class="mm" viewBox="0 0 320 588" role="img" aria-label="${esc(label)}">
    <defs>
      <linearGradient id="mmBoot" x2="1"><stop stop-color="#8f4a1f"/><stop offset=".09" stop-color="#f0a36c"/><stop offset=".5" stop-color="#dd8246"/><stop offset=".92" stop-color="#b9622c"/><stop offset="1" stop-color="#743a17"/></linearGradient>
      <linearGradient id="mmFace" x2=".25" y2="1"><stop stop-color="#434b4f"/><stop offset=".45" stop-color="#2a3033"/><stop offset="1" stop-color="#1a1f21"/></linearGradient>
      <linearGradient id="mmGlass" x2="0" y2="1"><stop stop-color="#b3c29f"/><stop offset=".2" stop-color="#cbd9b9"/><stop offset="1" stop-color="#bccba8"/></linearGradient>
      <radialGradient id="mmKnob" cx=".36" cy=".28" r=".85"><stop stop-color="#6a7377"/><stop offset=".45" stop-color="#363d40"/><stop offset="1" stop-color="#101314"/></radialGradient>
      <linearGradient id="mmGrip" x2="1"><stop stop-color="#1b2022"/><stop offset=".25" stop-color="#7b868b"/><stop offset=".6" stop-color="#4a5357"/><stop offset="1" stop-color="#14181a"/></linearGradient>
      <radialGradient id="mmDrop"><stop offset=".72" stop-color="#000" stop-opacity=".6"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient>
    </defs>
    <rect x="6" y="4" width="308" height="546" rx="40" fill="url(#mmBoot)"/><rect x="8" y="6" width="304" height="542" rx="38" class="mm-edge"/>
    <path class="mm-ribs" d="${[0, 1, 2, 3, 4, 5, 6].map(n => `M11 ${246 + n * 18}h8M301 ${246 + n * 18}h8`).join('')}"/>
    <rect x="24" y="20" width="272" height="514" rx="27" fill="#0b0d0e"/><rect x="26" y="22" width="268" height="510" rx="25" fill="url(#mmFace)"/><path class="mm-rim" d="M28 60V47A23 23 0 0 1 51 24H269A23 23 0 0 1 292 47V60"/>
    <rect x="40" y="36" width="240" height="98" rx="13" fill="#0a0c0d"/><rect x="52" y="48" width="216" height="74" rx="5" fill="url(#mmGlass)"/>
    <path class="mm-gloss" d="M52 53Q52 48 57 48H178L128 122H57Q52 122 52 117Z"/><text class="mm-digits" x="257" y="99" text-anchor="end">${esc(display)}</text>
    <text class="mm-brand" x="160" y="158" text-anchor="middle">VOLTA</text>
    <path class="mm-cue" d="M${polar(143, -39)}A143 143 0 0 0 ${polar(143, -57)}M${polar(152, -50)}L${polar(143, -58)}L${polar(132, -53)}M${polar(143, 39)}A143 143 0 0 1 ${polar(143, 57)}M${polar(152, 50)}L${polar(143, 58)}L${polar(132, 53)}"/>
    <path class="mm-ticks" d="${ring.map((_, n) => `M${polar(69, n * step)}L${polar(76, n * step)}`).join('')}"/>
    ${ring.map((id, n) => { const [x, y] = polar(102, n * step).split(' '); return `<g class="mm-mark" data-mark="${id}"${id === on ? ' data-on' : ''} transform="translate(${x - 19} ${y - 11.4}) scale(.95)">${ICON[id]}</g>`; }).join('')}
    <circle cx="162" cy="308" r="76" fill="url(#mmDrop)"/><circle cx="160" cy="300" r="63" fill="url(#mmKnob)"/>
    <g class="mm-dial" style="transform:rotate(${ring.indexOf(on) * step}deg)"><circle class="mm-knurl" cx="160" cy="300" r="60"/><rect x="145" y="243" width="30" height="114" rx="13" fill="url(#mmGrip)"/><path class="mm-pointer" d="M160 249V276"/></g>
    ${Object.entries({ '10A': '10 A', mA: 'mA µA', COM: 'COM', V: 'VΩ' }).map(([id, name]) => `<text class="mm-port-name" x="${PORTS[id]}" y="450" text-anchor="middle">${name}</text><circle class="mm-port${id === 'COM' ? '' : ' red'}" cx="${PORTS[id]}" cy="478" r="13"/><circle cx="${PORTS[id]}" cy="478" r="6"/>`).join('')}
    <g class="mm-leads"><g class="mm-lead">${lead(PORTS.COM)}</g><g class="mm-lead red" style="transform:translateX(${PORTS[jack]}px)">${lead(0)}</g></g></svg>`;
}

/** Puts a button over each symbol on a drawn meter. Pressing one opens a small window that says what
    the setting is, when to use it and why. data: data/meter.json, or null if it did not load, or a function that returns it.
    action: {label, run(id)} adds a button at the end; label(id) returns '' to leave it out.
    note(id): a line for the top, or ''. */
function symbolHelp(box, { ring, data, names, action, note }) {
  const step = 360 / ring.length, words = () => (typeof data === 'function' ? data() : data);
  const about = id => (id === 'off' ? words()?.off : words()?.settings.find(s => s.id === id));
  box.insertAdjacentHTML('beforeend', `${ring.map((id, n) => {
    const [x, y] = polar(102, n * step).split(' ');
    return `<button type="button" class="mm-help" style="left:${(x / 3.2).toFixed(2)}%;top:${(y / 5.88).toFixed(2)}%" data-help="${id}" aria-haspopup="dialog" aria-label="What is ${esc(about(id)?.name || names?.[id] || id)}?"></button>`;
  }).join('')}<dialog class="mm-pop" aria-labelledby="mmPopTitle"></dialog>`);
  const pop = $('.mm-pop', box);
  $$('[data-help]', box).forEach(b => { b.onclick = () => {
    const id = b.dataset.help, s = about(id), extra = action?.label(id);
    pop.innerHTML = `<div class="mm-pop-in"><h2 id="mmPopTitle" tabindex="-1">${dialIcon(id)} ${esc(s?.name || names?.[id] || id)}</h2>${note?.(id) ? `<p class="muted">${esc(note(id))}</p>` : ''}${s ? `${s.theory ? DANGER : ''}
      <h3>What it is</h3><p>${esc(s.what)}</p>
      <h3>${s.theory ? 'When electricians use it' : 'When to use it'}</h3><ul>${s.uses.map(u => `<li>${esc(u)}</li>`).join('')}</ul>
      <h3>Why this setting</h3><p>${esc(s.why)}</p>
      ${s.place ? `<h3>${s.theory ? 'How electricians connect it' : 'How to connect it'}</h3><p>${esc(s.place)}. Red lead: ${esc(s.jack)}.</p>` : ''}
      <h3>Watch out</h3><p>${esc(s.watch)}</p>
      ${s.src ? `<p class="small sources">${s.src.map(link).join(' and ')}</p>` : ''}` : '<p>This could not be loaded. Reload the page when you are online.</p>'}
      <div class="row mm-pop-row"><button type="button" class="btn" data-pop-close>Close</button>${extra ? `<button type="button" class="btn quiet" data-pop-do>${esc(extra)}</button>` : ''}</div></div>`;
    $('[data-pop-close]', pop).onclick = () => pop.close();
    if (extra) $('[data-pop-do]', pop).onclick = () => { pop.close(); action.run(id); };
    pop.showModal(); pop.scrollTop = 0; $('#mmPopTitle', pop).focus({ preventScroll: true });
  }; });
  pop.onclick = e => { if (e.target === pop) pop.close(); };       // a press outside the window
}

/** The same meter with a dial that turns and, when jacks is true, a red lead that moves.
    Pressing left of the dial turns it one setting left, and right of it one setting right.
    live: the settings this dial stops at; it skips the others, which are drawn dim. names: setting id to
    name. data: what the symbols' windows say, or false for a dial without them. place: what a skipped setting's window calls this screen. onSet(id), onJack(jack). Returns {set({on, display, jack, leads})}. */
export function mountDial(box, { ring, live = ring, names, data, place = 'lab', jacks, onSet, onJack }) {
  const step = 360 / ring.length, first = ring[0];
  let angle = 0, now = first, way = 0;
  const beside = by => { let i = ring.indexOf(now); do i = (i + by + ring.length) % ring.length; while (!live.includes(ring[i])); return ring[i]; };
  const turn = by => { way = by; onSet(beside(by)); way = 0; };
  box.innerHTML = `${meterArt({ ring, on: first, label: 'Multimeter' })}
    <button type="button" class="mm-turn left" data-turn="-1"></button><button type="button" class="mm-turn right" data-turn="1"></button>
    ${jacks ? Object.entries({ '10A': '10 A', mA: 'mA µA', V: 'VΩ' }).map(([id, name]) => `<button type="button" class="mm-jack" style="left:${(PORTS[id] - 31) / 3.2}%" data-jack="${id}" aria-label="Put the red lead in the ${name} jack"></button>`).join('') : ''}`;
  if (data !== false) symbolHelp(box, { ring, data, names, action: { label: id => (box.dataset.on === id || !live.includes(id) ? '' : 'Turn the dial to this'), run: onSet }, note: id => (live.includes(id) ? '' : `This ${place} does not use this setting, so the dial skips it.`) });
  $$('[data-mark]', box).forEach(g => g.toggleAttribute('data-dim', !live.includes(g.dataset.mark)));
  $$('[data-turn]', box).forEach(b => { b.onclick = () => turn(+b.dataset.turn); });
  $$('[data-jack]', box).forEach(b => { b.onclick = () => onJack(b.dataset.jack); });
  box.onkeydown = e => { const by = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (by && e.target.dataset.turn) { e.preventDefault(); turn(by); } };
  return { set({ on, display, jack, leads }) {
    let move = ((ring.indexOf(on) * step - angle) % 360 + 540) % 360 - 180;       // the short way round, unless a side was pressed
    if (way && on !== now && Math.sign(move) !== way) move += way * 360;
    angle += move; now = on; box.dataset.on = on;
    $('.mm-dial', box).style.transform = `rotate(${angle}deg)`;
    $$('[data-mark]', box).forEach(g => g.toggleAttribute('data-on', g.dataset.mark === on));
    const digits = $('.mm-digits', box);
    if (digits.textContent !== display) { digits.textContent = display; digits.style.fontSize = `${Math.min(44, 204 / (display.length * 0.61)).toFixed(1)}px`; }
    $('.mm-leads', box).toggleAttribute('hidden', !leads); $('.mm-lead.red', box).style.transform = `translateX(${PORTS[jack]}px)`;
    $$('[data-jack]', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.jack === jack)));
    $$('[data-turn]', box).forEach(b => b.setAttribute('aria-label', `Turn the dial ${b.dataset.turn < 0 ? 'left' : 'right'}, to ${names[beside(+b.dataset.turn)]}`));
    $('.mm', box).setAttribute('aria-label', `Multimeter. The dial is on ${names[on]}.${display.trim() ? ` The display shows ${display}.` : ' The display is blank.'}`);
  } };
}

/** The picture in the guide. Positions run clockwise from Off. */
const GUIDE_RING = ['off', 'dcv', 'mv', 'acv', 'ohms', 'cont', 'diode', 'cap', 'temp', 'ua', 'ma', 'a10'];
const meterPicture = () => `<figure class="fig meter-pic"><div class="meter-box">${meterArt({ ring: GUIDE_RING, on: 'dcv', display: '9.00 V',
  label: 'A multimeter. A display at the top, a round dial in the middle with twelve positions, and four jacks along the bottom: 10 A, mA µA, COM and V ohms. The black lead is in COM and the red lead is in V ohms.' })}</div>
    <figcaption>Tap a symbol to see what it is for. This is a drawing of a typical meter, set to DC volts. Yours may place things differently or leave some out.</figcaption></figure>`;

/** opts: {data, at (setting id to scroll to), onLab(route), onBack} */
export function mountMeter(root, { data, at, onLab, onBack }) {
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
      <p><b>Why this setting:</b> ${esc(s.why)}</p>
      <p><b>Watch out:</b> ${esc(s.watch)}</p>
      <p class="small sources">${s.src.map(link).join(' and ')}</p>
      <button class="btn quiet" data-go="${esc(`${s.lab}/${s.id}`)}">${s.theory ? 'Try it on screen' : 'Practice this setting'}<span class="sr">: ${esc(s.name)}</span></button></article>`).join('')}</section>`).join('')}
    <section class="section"><h2>Buttons and other markings</h2>${defs(data.more)}<p class="small sources">${link(data.moreSrc)}</p></section>
    <section class="section"><h2>CAT ratings</h2><p>${esc(data.cat.p)}</p><table class="log"><tbody>${data.cat.rows.map(([a, b]) => `<tr><th scope="row">${esc(a)}</th><td>${esc(b)}</td></tr>`).join('')}</tbody></table><p>${esc(data.cat.after)}</p><p class="small sources">${link(data.cat.src)} and ${link(data.cat.leads)}</p></section>
    <p class="small muted">Sources checked ${esc(data.checked)}.</p></div>`;
  const jump = id => { const el = $(`#set-${id}`, root); if (el) { el.scrollIntoView({ block: 'start' }); el.focus({ preventScroll: true }); } };
  symbolHelp($('.meter-box', root), { ring: GUIDE_RING, data, action: { label: id => (id === 'off' ? '' : 'Go to this setting in the guide'), run: jump } });
  $('#meterBack', root).onclick = onBack;
  $$('[data-jump]', root).forEach(b => { b.onclick = () => jump(b.dataset.jump); });
  $$('[data-go]', root).forEach(b => { b.onclick = () => onLab(b.dataset.go); });
  if (at && data.settings.some(s => s.id === at)) setTimeout(() => jump(at));      // after the screen has scrolled to its top
}
