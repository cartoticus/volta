/* Realistic drawings for the automotive service walkthroughs, in the manner of the multimeter: shaded parts, not symbols.
   scene(name, s) draws one scene in the state s that service.mjs works out, so the picture always agrees with the step.
   Every drawing gets its own ids, because a page can show many of them at once. */
import { ENGINE_TOOL, engineScenes } from './engine-art.mjs';
import { CHASSIS_TOOL, chassisScenes } from './chassis-art.mjs';
import { POWER_TOOL, powerScenes } from './power-art.mjs';
let count = 0;
const DEFS = id => `<defs>
  <linearGradient id="${id}steel" x2="0" y2="1"><stop stop-color="#eef2f4"/><stop offset=".45" stop-color="#a3adb3"/><stop offset="1" stop-color="#59646b"/></linearGradient>
  <linearGradient id="${id}bar" x2="1"><stop stop-color="#5d686e"/><stop offset=".35" stop-color="#e4eaed"/><stop offset="1" stop-color="#4d575d"/></linearGradient>
  <linearGradient id="${id}iron" x2=".3" y2="1"><stop stop-color="#858b8d"/><stop offset=".5" stop-color="#565c5f"/><stop offset="1" stop-color="#2c3133"/></linearGradient>
  <linearGradient id="${id}paint" x2="0" y2="1"><stop stop-color="#7fb0d8"/><stop offset=".35" stop-color="#3d78ab"/><stop offset="1" stop-color="#17395a"/></linearGradient>
  <linearGradient id="${id}glass" x2=".4" y2="1"><stop stop-color="#cfe0e8"/><stop offset="1" stop-color="#4d6573"/></linearGradient>
  <linearGradient id="${id}red" x2="0" y2="1"><stop stop-color="#f2796a"/><stop offset=".4" stop-color="#c63d30"/><stop offset="1" stop-color="#6e1a13"/></linearGradient>
  <linearGradient id="${id}oil" x2="0" y2="1"><stop stop-color="#6b4413"/><stop offset="1" stop-color="#23160a"/></linearGradient>
  <linearGradient id="${id}fluid" x2="0" y2="1"><stop stop-color="#f3d98a"/><stop offset="1" stop-color="#c99a35"/></linearGradient>
  <linearGradient id="${id}floor" x2="0" y2="1"><stop stop-color="#59615d"/><stop offset="1" stop-color="#333a37"/></linearGradient>
  <linearGradient id="${id}wall" x2="0" y2="1"><stop stop-color="#1b2a25"/><stop offset="1" stop-color="#2b3d36"/></linearGradient>
  <radialGradient id="${id}rubber"><stop offset=".62" stop-color="#3a3f41"/><stop offset=".8" stop-color="#1d2022"/><stop offset="1" stop-color="#0c0e0f"/></radialGradient>
  <radialGradient id="${id}alloy" cx=".38" cy=".3" r=".85"><stop stop-color="#f7fafb"/><stop offset=".5" stop-color="#b3bcc1"/><stop offset="1" stop-color="#616b71"/></radialGradient>
  <radialGradient id="${id}disc" cx=".4" cy=".35" r=".8"><stop stop-color="#e2e6e8"/><stop offset=".6" stop-color="#a5adb1"/><stop offset="1" stop-color="#6f787d"/></radialGradient>
  <radialGradient id="${id}shade"><stop offset=".5" stop-color="#000" stop-opacity=".55"/><stop offset="1" stop-color="#000" stop-opacity="0"/></radialGradient></defs>`;
const at = (x, y, body, turn = 0) => `<g transform="translate(${x} ${y})${turn ? ` rotate(${turn})` : ''}">${body}</g>`;
const ring = (n, r, f, start = -90) => Array.from({ length: n }, (_, i) => { const a = (start + i * 360 / n) * Math.PI / 180; return f(Math.cos(a) * r, Math.sin(a) * r, i, start + i * 360 / n); }).join('');
const label = (x, y, s, anchor = 'middle', cls = 'sv-t') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="${anchor}">${s}</text>`;
const plate = (x, y, w, s, tone = '') => `<rect class="sv-plate ${tone}" x="${x}" y="${y}" width="${w}" height="20" rx="5"/>${label(x + w / 2, y + 14, s, 'middle', 'sv-pt')}`;
/** A six-sided nut or bolt head, r to its corners. */
const nut = (r, u, more = '') => `<polygon points="${Array.from({ length: 6 }, (_, i) => { const a = i * Math.PI / 3; return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`; }).join(' ')}" fill="${u('steel')}" stroke="#2c3438" stroke-width="1"/><circle r="${(r * 0.5).toFixed(1)}" fill="#39434a"/>${more}`;
/** A road wheel seen from the side. */
const wheel = (r, u, { spokes = 5, nuts = true } = {}) => `<circle r="${r}" fill="${u('rubber')}"/><circle r="${r * 0.97}" fill="none" stroke="#000" stroke-width="${r * 0.05}" stroke-dasharray="${r * 0.09} ${r * 0.05}"/><circle r="${r * 0.66}" fill="#15191b"/><circle r="${r * 0.66}" fill="none" stroke="${u('alloy')}" stroke-width="${r * 0.08}"/>
  ${ring(spokes, 0, (x, y, i, a) => `<path transform="rotate(${a + 90})" d="M${-r * 0.13} ${-r * 0.16}L${-r * 0.09} ${-r * 0.64}H${r * 0.09}L${r * 0.13} ${-r * 0.16}Z" fill="${u('alloy')}" stroke="#4f595f" stroke-width=".6"/>`)}<circle r="${r * 0.22}" fill="${u('alloy')}" stroke="#4f595f" stroke-width=".6"/>${nuts ? ring(5, r * 0.13, (x, y) => `<circle cx="${x}" cy="${y}" r="${r * 0.03}" fill="#2b3337"/>`, -54) : ''}`;
const floor = (u, y, h) => `<rect width="360" height="${h}" fill="${u('wall')}"/><rect y="${y}" width="360" height="${h - y}" fill="${u('floor')}"/><path d="M0 ${y}H360" stroke="#798480" stroke-width="1"/>`;
const drop = (x, y, w = 50) => `<ellipse cx="${x}" cy="${y}" rx="${w}" ry="6" fill="#000" opacity=".4"/>`;
/* tools that also show up in a scene */
const jackArt = (u, up) => `<path d="M-30 0H52V-8H-30Z" fill="${u('red')}" stroke="#4a120d"/><circle cx="-24" cy="1" r="6" fill="#22282b"/><circle cx="46" cy="1" r="5" fill="#22282b"/><path d="M40 -8L-18 ${-12 - up}" stroke="${'#8d2a20'}" stroke-width="8" stroke-linecap="round"/><path d="M40 -8L-18 ${-12 - up}" stroke="#e06a5b" stroke-width="2"/><rect x="-29" y="${-20 - up}" width="22" height="7" rx="2" fill="#23292c" stroke="#7a868c"/><path d="M48 -6L92 -44" stroke="#c8d0d4" stroke-width="4" stroke-linecap="round"/>`;
const standArt = (u, h) => `<path d="M-15 0L-5 ${-h + 9}H5L15 0H9L0 ${-h * 0.45}L-9 0Z" fill="${u('red')}" stroke="#4a120d"/><rect x="-3.5" y="${-h}" width="7" height="${h * 0.6}" fill="${u('bar')}"/><path d="M-9 ${-h - 3}Q0 ${-h + 5} 9 ${-h - 3}V${-h + 4}H-9Z" fill="${u('steel')}" stroke="#333"/>`;
const chock = flip => `<path transform="scale(${flip ? -1 : 1} 1)" d="M0 0H26L20 -15Q8 -12 0 0Z" fill="#f0b429" stroke="#6b4d0c"/>`;

const SCENES = {
  /* a car from the side, and the same car from below */
  lift(s, u) {
    const tilt = s.up ? 5.5 : 0;
    const car = `<g transform="rotate(${tilt} 276 168)">
      <path d="M22 146Q20 128 36 121Q70 109 108 106Q132 84 160 77Q205 70 246 79Q276 92 292 106Q324 108 334 118Q340 130 338 146L330 152H26Z" fill="${u('paint')}" stroke="#0f2438" stroke-width="1.5"/>
      <path d="M124 105Q143 88 164 83L188 81V105Z" fill="${u('glass')}"/><path d="M195 81Q224 79 243 86Q260 95 270 105H195Z" fill="${u('glass')}"/>
      <path d="M191 80V149M118 108V148M276 107Q270 128 262 148" fill="none" stroke="#102a42" stroke-width="1.2"/><path d="M196 117H212M272 117" stroke="#dbe6ee" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M24 129L46 123L44 133L23 137Z" fill="#f4f1da"/><path d="M337 121L324 120V132L338 133Z" fill="#c8372b"/><path d="M40 118Q180 104 330 116" fill="none" stroke="#a9cbe6" stroke-width="1" opacity=".7"/>
      <path d="M52 152A34 34 0 0 1 118 152ZM243 152A34 34 0 0 1 309 152Z" fill="#0b1013"/>${at(85, 146, wheel(27, u))}${at(276, 146, wheel(27, u))}
      <path d="M124 153H238" stroke="#0d1a26" stroke-width="4"/></g>`;
    const under = `<rect x="14" y="204" width="332" height="88" rx="20" fill="#1d2529" stroke="#50606a"/><path d="M40 211H320M40 285H320" stroke="#3d4a52" stroke-width="7"/>
      ${[[74, 206], [74, 278], [274, 206], [274, 278]].map(([x, y]) => `<rect x="${x - 21}" y="${y}" width="42" height="13" rx="4" fill="#0b0d0e" stroke="#4a5357"/>`).join('')}
      <path d="M150 248H330" stroke="${'#8b7a68'}" stroke-width="7"/><rect x="232" y="238" width="48" height="20" rx="9" fill="#a08e7a"/>
      <rect x="28" y="228" width="34" height="40" rx="6" fill="${u('oil')}" stroke="#a88552"/><circle cx="50" cy="248" r="3.5" fill="${u('steel')}"/>
      <rect x="82" y="219" width="16" height="58" rx="4" fill="${u('iron')}" stroke="#9aa5ab"/><circle cx="90" cy="248" r="7" fill="${u('steel')}"/>
      ${[[128, 211], [128, 285]].map(([x, y]) => `<rect x="${x - 13}" y="${y - 5}" width="26" height="10" rx="2" fill="${u('steel')}"/>`).join('')}
      ${s.jack ? `<circle cx="90" cy="248" r="12" fill="${u('red')}" stroke="#fff" stroke-width="1.2"/><path d="M99 252L150 268" stroke="#c63d30" stroke-width="7"/>` : ''}${s.stands ? [[128, 211], [128, 285]].map(([x, y]) => `<rect x="${x - 10}" y="${y - 10}" width="20" height="20" rx="3" fill="${u('red')}" stroke="#fff" stroke-width="1.2"/>`).join('') : ''}`;
    return `${floor(u, 160, 300)}${drop(85, 175, 60)}${drop(276, 175, 40)}${s.jack ? at(116, 175, jackArt(u, s.up ? 8 : 0)) : ''}${car}${s.stands ? at(150, 177, standArt(u, s.held ? 33 : 30)) : ''}${s.chocks ? at(304, 175, chock(false)) + at(248, 175, chock(true)) : ''}
      <rect y="186" width="360" height="114" fill="#101816"/>${label(16, 199, 'The same car from below', 'start', 'sv-s')}${under}${s.brake ? plate(196, 26, 150, 'Parking brake: on') : plate(196, 26, 150, 'Parking brake: off', 'warn')}${s.pushed ? '<path d="M348 96H330M338 89L330 96L338 103" fill="none" stroke="#ffd34d" stroke-width="3"/>' : ''}`;
  },
  /* the bottom end of an engine, on a car that already stands on stands */
  oil(s, u) {
    const level = { low: 0, full: 1 }[s.level] ?? 0;
    return `${floor(u, 262, 300)}<path d="M66 56H258V170H66Z" fill="${u('iron')}" stroke="#20262a"/><path d="M80 24H246L258 56H66Z" fill="#2d3438" stroke="#59656c"/>${[96, 134, 172, 210].map(x => `<rect x="${x}" y="70" width="24" height="60" rx="5" fill="#4a5256" stroke="#2a3033"/>`).join('')}
      <path d="M72 170H252L238 226H104L72 196Z" fill="${u('steel')}" stroke="#39434a" stroke-width="1.5"/>${[84, 116, 148, 180, 212, 240].map(x => at(x, 176, nut(4.5, u))).join('')}
      ${s.drained ? '' : `<path d="M88 204H244L238 222H106Z" fill="${s.fresh ? '#d99c35' : u('oil')}" opacity=".75"/>`}
      ${at(150, 25, s.cap ? `<ellipse rx="17" ry="6" fill="#0b0e10" stroke="#78848a"/>` : `<rect x="-19" y="-12" width="38" height="15" rx="4" fill="#1a1f22" stroke="#78848a"/><path d="M-12 -12V3M-4 -12V3M4 -12V3M12 -12V3" stroke="#4a555b"/>`)}
      ${s.stick ? at(306, 84, `<circle r="10" fill="none" stroke="#f0b429" stroke-width="5"/><path d="M0 10V120" stroke="#cfd6d9" stroke-width="5"/><path d="M0 ${88 - level * 18}V120" stroke="${s.fresh ? '#c98a22' : '#2b1a08'}" stroke-width="5"/><path d="M-7 68H7M-7 96H7" stroke="#fff" stroke-width="2"/>${label(14, 72, 'MAX', 'start', 'sv-s')}${label(14, 100, 'MIN', 'start', 'sv-s')}`) : `<path d="M246 96Q272 90 272 62" fill="none" stroke="#6d787e" stroke-width="6"/>${at(272, 52, '<circle r="9" fill="none" stroke="#f0b429" stroke-width="5"/>')}`}
      ${s.filter === 'off' ? at(286, 178, `<circle r="20" fill="${u('disc')}" stroke="#39434a"/><circle r="6" fill="#2b3337"/>${s.seat ? '' : '<circle r="15" fill="none" stroke="#15181a" stroke-width="3" stroke-dasharray="60 40"/>'}`) + '<path d="M252 160H270V196H252Z" fill="#4a5256"/>' : `<path d="M252 160H266V196H252Z" fill="#4a5256"/><rect x="265" y="156" width="54" height="44" rx="8" fill="${s.filter === 'new' ? '#e8edf0' : '#c6582a'}" stroke="#2a2f32"/><path d="M308 158V198M314 160V196" stroke="#0004" stroke-width="2"/>${label(287, 182, s.filter === 'new' ? 'NEW' : 'OLD', 'middle', 'sv-dark')}<rect x="262" y="154" width="5" height="48" fill="#15181a"/>`}
      ${s.plug === 'out' ? '<circle cx="120" cy="228" r="6" fill="#0b0e10" stroke="#59656c"/>' : at(120, 228, nut(10, u))}
      ${s.flow ? `<path d="M117 232Q112 250 114 268H124Q124 248 123 232Z" fill="${u('oil')}"/>` : ''}
      ${s.pan ? at(s.pan === 'filter' ? 284 : 122, 268, `<path d="M-52 0H52L42 24H-42Z" fill="#15191b" stroke="#78848a"/>${s.old ? `<path d="M-48 6H48L42 21H-42Z" fill="${u('oil')}"/>` : ''}`) : ''}
      ${s.run ? plate(12, 12, 116, 'Engine running', 'go') : plate(12, 12, 100, 'Engine off')}`;
  },
  /* the front of an engine with one long belt */
  belt(s, u) {
    const P = { crank: [150, 224, 40], ac: [262, 232, 28], alt: [282, 78, 23], pump: [166, 89, 32], ps: [62, 86, 27], ten: [222, 152, 17] };
    const path = off => (off ? 'M150 264Q110 262 111 220L36 92Q38 58 66 59L278 56Q308 60 304 86L240 140Q214 128 206 156Q214 176 236 164Q300 196 290 236Q282 262 258 260Z' : 'M150 264A40 40 0 0 1 114 207L37 96A27 27 0 0 1 62 59L282 55A23 23 0 0 1 298 95L236 142A17 17 0 1 0 214 167L240 172Q288 198 289 226A28 28 0 0 1 262 260Z');
    const pulley = ([x, y, r], name, spin) => at(x, y, `<circle cx="3" cy="5" r="${r + 4}" fill="${u('shade')}"/><circle r="${r}" fill="${u('iron')}" stroke="#15191b"/><circle r="${r * 0.86}" fill="${u('disc')}"/>${ring(6, r * 0.5, (a, b) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="${r * 0.14}" fill="#2b3337"/>`)}${nut(r * 0.24, u)}${spin && !s.clean && s.belt === 'off' ? `<path d="M${-r * 0.7} ${-r * 0.2}Q0 ${-r * 0.7} ${r * 0.6} ${-r * 0.4}" stroke="#2a1c0c" stroke-width="5" opacity=".55" fill="none"/>` : ''}`);
    const belt = s.belt === 'off' ? '' : `<path d="${path(s.belt === 'slack')}" fill="none" stroke="${s.fresh ? '#0c0e0f' : '#24211d'}" stroke-width="11" stroke-linejoin="round"/><path d="${path(s.belt === 'slack')}" fill="none" stroke="${s.fresh ? '#5b666c' : '#6d5f4c'}" stroke-width="1.2" stroke-dasharray="${s.fresh ? '0' : '9 3'}"/>`;
    return `<rect width="360" height="300" fill="${u('wall')}"/><path d="M30 34H326V282H30Z" fill="${u('iron')}" opacity=".55"/><path d="M96 150H200V280H96ZM118 40H240V140H118Z" fill="#454d51"/>
      ${pulley(P.crank, 'crank', true)}${pulley(P.ac, 'ac', true)}${pulley(P.alt, 'alt', true)}${pulley(P.pump, 'pump', false)}${pulley(P.ps, 'ps', true)}
      <g transform="rotate(${s.turned ? 24 : 0} 186 190)"><path d="M186 190L222 152" stroke="#8f9aa0" stroke-width="15" stroke-linecap="round"/><path d="M186 190L222 152" stroke="#c7d0d5" stroke-width="4"/><circle cx="186" cy="190" r="15" fill="${u('steel')}" stroke="#2c3438"/>${at(186, 190, '<rect x="-5" y="-5" width="10" height="10" fill="#15191b"/>')}${pulley(P.ten, 'ten', false)}</g>${belt}
      ${s.turned ? '<g><path d="M186 190L104 178" stroke="#dfe6e9" stroke-width="7" stroke-linecap="round"/><path d="M140 183L104 178" stroke="#c63d30" stroke-width="11" stroke-linecap="round"/></g>' : ''}
      ${s.photo ? at(8, 236, `<rect width="58" height="56" rx="7" fill="#0b0e10" stroke="#9aa5ab"/><rect x="4" y="5" width="50" height="46" fill="#24302c"/><path transform="translate(4 4) scale(.135)" d="${path(false)}" fill="none" stroke="#ffd34d" stroke-width="13"/>`) : ''}
      ${s.run ? plate(12, 8, 116, 'Engine running', 'go') : plate(12, 8, 100, 'Engine off')}`;
  },
  /* one corner of a car, close up */
  wheel(s, u) {
    const y = s.up ? 150 : 172, order = s.torqued || [];
    const hub = `<circle r="70" fill="${u('disc')}" stroke="#59656c" stroke-width="2"/>${ring(24, 60, (a, b) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="1.6" fill="#59656c"/>`)}<path d="M28 -70Q72 -44 76 4L52 8Q46 -26 18 -44Z" fill="${u('iron')}" stroke="#20262a" stroke-width="1.5"/><circle r="34" fill="${s.clean ? u('alloy') : '#8a5a35'}" stroke="#59656c"/><circle r="12" fill="#39434a"/>${ring(5, 23, (a, b) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4.6" fill="${u('bar')}" stroke="#2c3438"/>`)}`;
    const nuts = s.nuts === 'off' ? '' : ring(5, 27, (a, b, i) => at(a.toFixed(1), b.toFixed(1), `${nut(9, u)}${s.nuts === 'loose' ? '<path d="M-12 -7A13 13 0 0 1 4 -13" fill="none" stroke="#ffd34d" stroke-width="2"/>' : ''}${order.includes(i + 1) ? `<circle r="10" fill="none" stroke="#6fd3a4" stroke-width="2.5"/>` : ''}`));
    return `${floor(u, 258, 300)}${drop(150, 266, 90)}<path d="M34 206Q42 66 150 66Q258 66 266 206Z" fill="#0a0e10"/><path d="M0 0H360V206H266Q258 66 150 66Q42 66 34 206H0Z" fill="${u('paint')}" stroke="#0d2134"/><path d="M262 206Q254 71 150 71Q46 71 38 206" fill="none" stroke="#a9cbe6" stroke-width="1.5" opacity=".5"/><path d="M0 40Q150 22 360 44" fill="none" stroke="#a9cbe6" stroke-width="1.5" opacity=".6"/><path d="M296 0V188" stroke="#102a42" stroke-width="1.5"/><path d="M266 188H360V206H266Z" fill="#17395a"/>
      ${s.off ? at(150, y, hub) : at(150, y, `${hub}${wheel(92, u, { nuts: false })}${nuts}<path d="M0 -58L6 -68" stroke="#0c0e0f" stroke-width="5"/>`)}
      ${s.off ? at(318, 226, `<g transform="scale(.42)">${wheel(92, u, { nuts: false })}</g>`) : ''}
      ${s.jack ? at(300, 266, `<g transform="scale(.9)">${jackArt(u, s.up ? 30 : 14)}</g>`) : ''}${s.stand ? at(254, 266, standArt(u, 56)) : ''}
      ${s.chocks ? at(28, 266, `<g transform="scale(.9)">${chock(false)}</g>`) + label(66, 291, 'far wheel chocked', 'start', 'sv-s') : ''}${plate(232, 12, 120, s.up ? 'Wheel in the air' : 'Wheel on the ground', s.up ? 'warn' : '')}`;
  },
  /* the car from above, with the label in the door and the lamp on the dash */
  pressure(s, u) {
    const T = { lf: [92, 216], rf: [92, 64], lr: [232, 216], rr: [232, 64] }, psi = s.psi || {};
    return `<rect width="360" height="300" fill="${u('floor')}"/><path d="M38 96Q40 78 70 76H262Q296 80 300 100V180Q296 200 262 204H70Q40 202 38 184Z" fill="${u('paint')}" stroke="#0f2438" stroke-width="2"/><path d="M106 92Q94 140 106 188L134 178V102Z" fill="${u('glass')}"/><path d="M252 96Q264 140 252 184L230 176V104Z" fill="${u('glass')}"/><rect x="136" y="96" width="92" height="88" rx="10" fill="#2c628f"/><path d="M142 90H222L214 98H150ZM142 190H222L214 182H150Z" fill="${u('glass')}"/>
      ${Object.entries(T).map(([k, [x, y]]) => `<rect x="${x - 27}" y="${y - 11}" width="54" height="22" rx="7" fill="#101315" stroke="#50595d"/><path d="M${x - 22} ${y - 4}H${x + 22}M${x - 22} ${y + 4}H${x + 22}" stroke="#2f3639" stroke-width="2"/>${psi[k] ? plate(x - 30, y < 140 ? y - 38 : y + 17, 60, `${psi[k]} psi`, psi[k] < 30 ? 'warn' : 'go') : ''}`).join('')}
      ${s.bubbles ? ring(9, 9, (a, b, i) => `<circle cx="${(214 + a).toFixed(1)}" cy="${(70 + b * 0.7).toFixed(1)}" r="${2 + i % 3}" fill="#e9f6ff" opacity=".85"/>`) : ''}
      <g><rect x="306" y="66" width="48" height="54" rx="8" fill="#0b0e10" stroke="#59656c"/><path d="M318 106Q312 84 322 78M342 106Q348 84 338 78M318 106H342" fill="none" stroke="${s.lamp ? '#ffb020' : '#39434a'}" stroke-width="3"/><path d="M330 82V94M330 99V101" stroke="${s.lamp ? '#ffb020' : '#39434a'}" stroke-width="3.4" stroke-linecap="round"/></g>
      ${s.label ? `<g><rect x="132" y="104" width="104" height="70" rx="4" fill="#f7f4e6" stroke="#8a8266"/>${label(184, 118, 'TIRE LABEL', 'middle', 'sv-dark')}${label(184, 136, 'FRONT 33 psi', 'middle', 'sv-dark')}${label(184, 151, 'REAR 33 psi', 'middle', 'sv-dark')}${label(184, 166, 'COLD', 'middle', 'sv-dark')}</g>` : `<rect x="172" y="178" width="16" height="10" rx="1" fill="#f7f4e6"/>`}`;
  },
  /* pedal and master cylinder on the left, one brake on the right */
  bleed(s, u) {
    const depth = s.pedal === 'down' ? 26 : s.pedal === 'low' ? 38 : 0;
    return `<rect width="360" height="300" fill="${u('wall')}"/><path d="M168 0V300" stroke="#50605a" stroke-dasharray="5 5"/>${label(84, 292, 'In the car', 'middle', 'sv-s')}${label(262, 292, 'At the wheel', 'middle', 'sv-s')}
      <path d="M56 40H136L130 84H62Z" fill="#e9eee9" fill-opacity=".3" stroke="#cfd8d2" stroke-width="2"/><path d="M${s.fluid === 'full' ? '58 52H134' : '61 72H131'}L130 82H62Z" fill="${u('fluid')}"/><path d="M52 52H58M52 74H58" stroke="#fff" stroke-width="2"/>${label(48, 56, 'MAX', 'end', 'sv-s')}${label(48, 78, 'MIN', 'end', 'sv-s')}${s.cap === 'off' ? `<path d="M100 14L136 24L133 36L97 26Z" fill="#1a1f22" stroke="#78848a"/>` : `<rect x="72" y="26" width="48" height="15" rx="4" fill="#1a1f22" stroke="#78848a"/>${s.wiped ? '' : '<path d="M76 30Q90 24 100 32T118 30" stroke="#8a6f4a" stroke-width="4" fill="none" opacity=".8"/>'}`}
      <rect x="44" y="84" width="102" height="28" rx="6" fill="${u('steel')}" stroke="#39434a"/><path d="M146 98H168M120 112V126H168" fill="none" stroke="#b9c3c8" stroke-width="4"/>
      <g transform="rotate(${-depth * 0.7} 40 150)"><path d="M40 150Q44 200 72 232" fill="none" stroke="${u('bar')}" stroke-width="9"/><rect x="52" y="226" width="50" height="14" rx="4" transform="rotate(24 76 232)" fill="#1a1f22" stroke="#78848a"/>${s.pedal ? `<path d="M88 222L142 196Q160 190 160 210L112 246Q96 250 88 236Z" fill="#6b4d33" stroke="#2f2013"/>` : ''}</g>
      <circle cx="244" cy="170" r="74" fill="${u('disc')}" stroke="#59656c" stroke-width="2"/><circle cx="244" cy="170" r="30" fill="${u('iron')}"/><path d="M262 84Q334 100 334 172L330 214H286Q300 128 250 122Z" fill="${u('red')}" stroke="#4a120d" stroke-width="2"/><path d="M168 126Q214 40 286 96" fill="none" stroke="#15191b" stroke-width="8"/>
      <g transform="translate(316 112) rotate(${s.open ? 40 : 0})">${nut(9, u)}</g><rect x="312" y="86" width="8" height="19" rx="2" fill="${u('bar')}"/>
      ${s.hose ? `<path d="M316 86Q314 34 340 40Q352 48 346 200" fill="none" stroke="#e7f2ef" stroke-opacity=".55" stroke-width="8"/>${s.wet ? `<path d="M316 86Q314 34 340 40Q352 48 346 200" fill="none" stroke="#e2bb55" stroke-width="4.5"/>` : ''}${s.air ? [[317, 66], [322, 47], [337, 40], [347, 62], [349, 92], [348, 128], [347, 160]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.2" fill="#fff" stroke="#50605a" stroke-width=".7"/>`).join('') : ''}<path d="M318 204H356V268H318Z" fill="#dfeeea" fill-opacity=".25" stroke="#cfd8d2" stroke-width="2"/><path d="M320 226H354V266H320Z" fill="${u('fluid')}" opacity=".9"/>` : ''}
      ${s.pedal === 'firm' ? plate(10, 8, 88, 'Firm pedal', 'go') : ''}${plate(182, 8, 110, s.open ? 'Bleeder: open' : 'Bleeder: closed', s.open ? 'warn' : '')}`;
  },
  /* a disc brake with the wheel off, and a cut through its pads */
  pads(s, u) {
    const up = s.caliper === 'up', lining = s.pads === 'new' ? 15 : 3, gap = s.pads === 'none';
    return `<rect width="360" height="300" fill="${u('wall')}"/><circle cx="130" cy="156" r="104" fill="${u('disc')}" stroke="#59656c" stroke-width="2"/>${[92, 80, 68].map(r => `<circle cx="130" cy="156" r="${r}" fill="none" stroke="#8d979c" stroke-width=".8"/>`).join('')}<circle cx="130" cy="156" r="46" fill="${u('iron')}"/><circle cx="130" cy="156" r="15" fill="#39434a"/>${at(130, 156, ring(5, 30, (a, b) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="5.5" fill="${u('bar')}" stroke="#2c3438"/>`))}
      <path d="M166 40L214 72Q246 106 246 156Q246 206 214 240L166 272L156 256L192 226Q214 196 214 156Q214 116 192 86L156 56Z" fill="${u('iron')}" stroke="#20262a" stroke-width="1.5"/>
      ${gap ? '' : `<path d="M176 92Q206 122 206 156Q206 190 176 220L160 206Q182 184 182 156Q182 128 160 106Z" fill="${s.pads === 'new' ? '#3b3f40' : '#6b5748'}" stroke="#15191b" stroke-width="1.5"/>`}
      <g transform="rotate(${up ? 64 : 0} 206 62)"><path d="M160 76L206 50Q262 92 262 156Q262 220 206 262L160 236L176 212Q204 190 204 156Q204 122 176 100Z" fill="${u('red')}" stroke="#4a120d" stroke-width="2" ${up ? '' : 'opacity=".96"'}/><path d="M214 96Q238 124 238 156Q238 188 214 216" fill="none" stroke="#f7a79b" stroke-width="2" opacity=".7"/>${up ? `<circle cx="186" cy="156" r="${s.piston === 'in' ? 13 : 20}" fill="${u('alloy')}" stroke="#2c3438" stroke-width="2"/>` : ''}${at(206, 62, nut(9, u))}${s.bolt === 'out' ? '<circle cx="206" cy="250" r="6" fill="#15191b"/>' : at(206, 250, nut(9, u))}<path d="M250 130Q292 118 300 60" fill="none" stroke="#15191b" stroke-width="9"/>${at(250, 130, nut(7, u))}</g>
      ${s.wet ? ring(14, 88, (a, b) => `<path d="M${(130 + a).toFixed(1)} ${(156 + b).toFixed(1)}q3 6 0 8q-3 -2 0 -8" fill="#bfe4ff" opacity=".85"/>`) : ''}
      <g transform="translate(276 176)"><rect x="-8" y="-6" width="90" height="118" rx="8" fill="#0e1614" stroke="#50605a"/>${label(37, 8, 'Cut view', 'middle', 'sv-s')}<rect x="31" y="16" width="12" height="78" fill="${u('disc')}"/>${gap ? '' : `<rect x="${43 + (up ? 6 : 0)}" y="30" width="${lining}" height="50" fill="#5a4334"/><rect x="${43 + lining + (up ? 6 : 0)}" y="28" width="5" height="54" fill="${u('steel')}"/><rect x="${31 - lining - (up ? 6 : 0)}" y="30" width="${lining}" height="50" fill="#5a4334"/><rect x="${26 - lining - (up ? 6 : 0)}" y="28" width="5" height="54" fill="${u('steel')}"/>`}${label(37, 107, gap ? 'no pads' : s.measured || s.pads === 'new' ? `lining ${s.pads === 'new' ? 11 : 2} mm` : 'lining ? mm', 'middle', 'sv-s')}</g>
      ${s.pedal ? plate(10, 8, 130, s.pedal === 'firm' ? 'Pedal: firm' : 'Pedal: sinks', s.pedal === 'firm' ? 'go' : 'warn') : ''}${s.piston === 'in' && !s.pedal ? plate(10, 8, 150, 'Reservoir: fluid rose', 'warn') : ''}`;
  },
  /* pedal, booster and master cylinder, with the parking brake lever and the start button */
  booster(s, u) {
    const press = { up: 0, hard: 8, assist: 26, drop: 20 }[s.pedal || 'up'];
    return `<rect width="360" height="300" fill="${u('wall')}"/><path d="M150 20V214" stroke="#6b7a73" stroke-width="7"/>
      <ellipse cx="198" cy="112" rx="42" ry="66" fill="${u('iron')}" stroke="#15191b" stroke-width="2"/><ellipse cx="190" cy="106" rx="26" ry="52" fill="#fff" opacity=".12"/><path d="M198 46V178" stroke="#23292c" stroke-width="3"/>
      <rect x="238" y="98" width="82" height="28" rx="6" fill="${u('steel')}" stroke="#39434a"/><path d="M250 58H308L304 98H254Z" fill="#e9eee9" fill-opacity=".3" stroke="#cfd8d2" stroke-width="2"/><path d="M252 74H306L304 96H254Z" fill="${u('fluid')}"/><rect x="262" y="46" width="34" height="13" rx="4" fill="#1a1f22" stroke="#78848a"/>
      <path d="M204 48Q210 18 250 20H352" fill="none" stroke="#15191b" stroke-width="10"/><rect x="198" y="36" width="14" height="16" rx="3" fill="${s.vac ? '#6fd3a4' : '#59656c'}"/>${label(300, 40, s.vac ? 'vacuum from the engine' : 'vacuum hose', 'middle', 'sv-s')}
      <path d="M${60 + press * 0.7} 112H158" stroke="${u('bar')}" stroke-width="7"/><g transform="rotate(${-press} 60 52)"><path d="M60 52Q58 130 74 196" fill="none" stroke="#aeb8bd" stroke-width="9"/><rect x="50" y="190" width="54" height="15" rx="4" transform="rotate(14 76 198)" fill="#1a1f22" stroke="#78848a"/>${s.foot ? '<path d="M92 184L40 214Q18 214 16 198Q24 186 60 182Z" transform="translate(2 -4)" fill="#6b4d33" stroke="#2f2013" stroke-width="1.5"/>' : ''}</g>
      <circle cx="312" cy="196" r="31" fill="#15191b" stroke="${s.run ? '#6fd3a4' : '#78848a'}" stroke-width="4"/>${label(312, 193, 'ENGINE', 'middle', 'sv-pt')}${label(312, 206, s.run ? 'RUNNING' : 'START', 'middle', 'sv-pt')}
      <path d="M152 282H270" stroke="#59656c" stroke-width="12" stroke-linecap="round"/><g transform="rotate(${s.lever ? 24 : 0} 250 278)"><path d="M250 278L166 262" stroke="#aeb8bd" stroke-width="9" stroke-linecap="round"/><path d="M204 269L166 262" stroke="#15191b" stroke-width="14" stroke-linecap="round"/></g>
      ${s.feel ? plate(6, 8, 138, s.feel, /hard|High/.test(s.feel) ? 'warn' : 'go') : ''}${s.clicks ? plate(262, 240, 92, s.clicks) : ''}`;
  },
  /* a hub with its toothed ring and sensor, and a scan tool */
  sensor(s, u) {
    const bars = s.scan === 'bad' ? [20, 0, 20, 20] : s.scan === 'good' ? [20, 20, 20, 20] : null;
    return `<rect width="360" height="300" fill="${u('wall')}"/><circle cx="112" cy="160" r="98" fill="${u('disc')}" stroke="#59656c" stroke-width="2"/><circle cx="112" cy="160" r="62" fill="${u('iron')}"/>${at(112, 160, ring(36, 56, (a, b, i, d) => `<rect x="-3" y="-6" width="6" height="11" transform="translate(${a.toFixed(1)} ${b.toFixed(1)}) rotate(${d + 90})" fill="#cfd6d9" stroke="#39434a" stroke-width=".6"/>`))}<circle cx="112" cy="160" r="30" fill="${u('alloy')}" stroke="#59656c"/>${at(112, 160, ring(5, 20, (a, b) => `<circle cx="${a.toFixed(1)}" cy="${b.toFixed(1)}" r="4" fill="${u('bar')}" stroke="#2c3438"/>`))}
      <path d="M150 74L190 62L202 96L164 110Z" fill="${s.clean ? u('steel') : '#8a5a35'}" stroke="#2c3438"/>
      ${s.sensor === 'out' ? '<ellipse cx="172" cy="90" rx="8" ry="7" fill="#0b0e10"/>' : `<g transform="translate(172 88) rotate(-40)"><rect x="-32" y="-7" width="26" height="14" rx="2" fill="#23292c"/><rect x="-10" y="-11" width="26" height="22" rx="4" fill="${s.sensor === 'new' ? '#2f3a40' : '#23292c'}" stroke="#78848a"/>${at(6, 0, nut(6, u))}</g>`}
      <path d="M188 76Q212 42 236 50" fill="none" stroke="#15191b" stroke-width="6"/>
      ${s.plug === 'out' ? '<rect x="222" y="40" width="22" height="20" rx="3" fill="#23292c" stroke="#9aa5ab"/><rect x="266" y="44" width="24" height="20" rx="3" fill="#39434a" stroke="#9aa5ab"/><path d="M272 50V58M280 50V58" stroke="#ffd34d" stroke-width="2.5"/>' : '<rect x="232" y="42" width="44" height="21" rx="4" fill="#23292c" stroke="#9aa5ab"/><path d="M254 42V63" stroke="#78848a"/>'}
      <path d="M${s.plug === 'out' ? 290 : 276} 54Q330 56 344 20" fill="none" stroke="#15191b" stroke-width="6"/>
      ${s.volts ? plate(222, 72, 128, s.volts, 'go') : ''}
      <g transform="translate(224 116)"><rect width="126" height="170" rx="12" fill="#1a1f22" stroke="#78848a" stroke-width="2"/><rect x="9" y="10" width="108" height="116" rx="4" fill="#0c1a22"/>${label(63, 25, 'WHEEL SPEED, mph', 'middle', 'sv-s')}${bars ? ['LF', 'RF', 'LR', 'RR'].map((n, i) => `<rect x="${17 + i * 25}" y="${106 - bars[i] * 2.8}" width="17" height="${bars[i] * 2.8 + 1}" fill="${bars[i] ? '#6fd3a4' : '#ff8a7a'}"/>${label(25.5 + i * 25, 101 - bars[i] * 2.8, bars[i], 'middle', 'sv-s')}${label(25.5 + i * 25, 120, n, 'middle', 'sv-s')}`).join('') : label(63, 72, 'not connected', 'middle', 'sv-s')}${[24, 50, 76, 102].map(x => `<circle cx="${x}" cy="147" r="8" fill="#39434a" stroke="#59656c"/>`).join('')}</g>`;
  },
};
const BASE = { at, ring, label, plate, nut, floor };
Object.assign(SCENES, engineScenes(BASE), powerScenes(BASE), chassisScenes({ ...BASE, drop, jackArt, standArt, wheel }));
/** One scene as the inside of an svg, 360 by 300. */
export function sceneArt(name, s) { const id = `sv${++count}`; return DEFS(id) + SCENES[name](s, key => `url(#${id}${key})`); }
export const SCENE_IDS = Object.keys(SCENES);

/* The tools in the tray, drawn in a 64 by 34 box. */
const bar = (x1, x2, y = 17, w = 5) => `<path d="M${x1} ${y}H${x2}" stroke="#c3ccd0" stroke-width="${w}" stroke-linecap="round"/><path d="M${x1} ${y - 1}H${x2}" stroke="#fff" stroke-width="1" opacity=".6"/>`;
const bottle = (fill, cap = '#1a1f22') => `<path d="M22 12H42V31H22Z" fill="${fill}" stroke="#0b0e10"/><path d="M27 12L29 7H35L37 12Z" fill="${fill}"/><rect x="28" y="2" width="8" height="6" fill="${cap}"/><rect x="25" y="17" width="14" height="8" fill="#fff" opacity=".7"/>`;
const TOOL = {
  hand: '<path d="M22 31V20L17 14Q16 10 20 12L25 16V6Q27 3 29 6V14V4Q31 1 33 4V14V6Q35 3 37 6V15V9Q39 7 41 9V22Q41 28 37 31Z" fill="#c98f62" stroke="#5b3a22"/>',
  eyes: '<path d="M8 17Q32 -6 56 17Q32 40 8 17Z" fill="#f4f6f5" stroke="#39434a"/><circle cx="32" cy="17" r="9" fill="#3d78ab"/><circle cx="32" cy="17" r="4" fill="#0b0e10"/>',
  chocks: `<g transform="translate(6 28) scale(.95)">${chock(false)}</g><g transform="translate(58 28) scale(.95)">${chock(true)}</g>`,
  jack: '<path d="M8 26H44V20H8Z" fill="#c63d30" stroke="#4a120d"/><circle cx="12" cy="28" r="4" fill="#22282b"/><circle cx="40" cy="28" r="4" fill="#22282b"/><path d="M38 21L14 11" stroke="#8d2a20" stroke-width="5"/><rect x="8" y="6" width="13" height="5" fill="#9aa5ab"/><path d="M42 21L60 4" stroke="#c8d0d4" stroke-width="3"/>',
  stands: '<path d="M10 31L16 14H20L26 31H22L18 22L14 31ZM38 31L44 14H48L54 31H50L46 22L42 31Z" fill="#c63d30" stroke="#4a120d"/><path d="M13 9H23M41 9H51M18 9V16M46 9V16" stroke="#c3ccd0" stroke-width="4"/>',
  pan: '<path d="M6 12H58L50 29H14Z" fill="#23292c" stroke="#9aa5ab"/>', rag: '<path d="M12 8Q24 12 34 6T54 10Q50 18 54 28Q40 24 30 30T10 26Q15 16 12 8Z" fill="#d8624f" stroke="#6e1a13"/><path d="M20 14Q30 18 44 14M18 22Q30 24 46 20" stroke="#8d2a20" fill="none"/>',
  socket: `${bar(20, 58)}<circle cx="15" cy="17" r="10" fill="#9aa5ab" stroke="#2c3438"/><rect x="11" y="13" width="8" height="8" fill="#15191b"/><path d="M42 17H58" stroke="#c63d30" stroke-width="9" stroke-linecap="round"/>`,
  wrench: `${bar(16, 50)}<circle cx="12" cy="17" r="9" fill="#c3ccd0"/><circle cx="12" cy="17" r="4.5" fill="#15191b"/><path d="M60 9L50 12V22L60 25L56 17Z" fill="#c3ccd0"/>`,
  lug: '<path d="M10 28L54 6M16 4L46 30" stroke="#aeb8bd" stroke-width="5" stroke-linecap="round"/><circle cx="54" cy="6" r="5" fill="#59656c"/><circle cx="16" cy="4" r="4.5" fill="#59656c"/>',
  torque: `${bar(16, 60)}<circle cx="13" cy="17" r="8" fill="#9aa5ab" stroke="#2c3438"/><path d="M42 17H59" stroke="#c63d30" stroke-width="10" stroke-linecap="round"/><rect x="29" y="12" width="9" height="10" fill="#f0b429"/>`,
  filterwrench: '<circle cx="18" cy="17" r="12" fill="none" stroke="#9aa5ab" stroke-width="4"/><path d="M30 17H60" stroke="#c63d30" stroke-width="7" stroke-linecap="round"/>',
  newfilter: '<rect x="18" y="5" width="28" height="26" rx="4" fill="#e8edf0" stroke="#39434a"/><rect x="17" y="3" width="30" height="4" fill="#15181a"/><path d="M24 24V30M30 24V30M36 24V30M42 24V30" stroke="#9aa5ab"/>',
  oil: bottle('#d99c35'), fluid: bottle('#e2bb55', '#f0b429'), spray: bottle('#6aa9d6', '#e9eef0'),
  key: '<circle cx="32" cy="17" r="14" fill="#15191b" stroke="#6fd3a4" stroke-width="3"/><path d="M32 10V18" stroke="#fff" stroke-width="3"/><path d="M26 13A8 8 0 1 0 38 13" stroke="#fff" stroke-width="2.4" fill="none"/>',
  phone: '<rect x="21" y="2" width="22" height="30" rx="4" fill="#0b0e10" stroke="#9aa5ab"/><rect x="24" y="6" width="16" height="21" fill="#3d78ab"/><circle cx="32" cy="16" r="4" fill="none" stroke="#fff"/>',
  longbar: `${bar(10, 60, 17, 6)}<rect x="5" y="11" width="11" height="12" rx="2" fill="#59656c"/><path d="M42 17H60" stroke="#c63d30" stroke-width="9" stroke-linecap="round"/>`,
  newbelt: '<path d="M14 17Q14 4 32 6T52 17T32 28T14 17Z" fill="none" stroke="#0b0e10" stroke-width="6"/><path d="M14 17Q14 4 32 6T52 17T32 28T14 17Z" fill="none" stroke="#7a868c" stroke-width="1"/>',
  brush: '<path d="M8 12H36V20H8Z" fill="#a9763f" stroke="#4d3115"/><path d="M36 9H56V23H36Z" fill="#59656c"/><path d="M38 23V30M42 23V30M46 23V30M50 23V30M54 23V30" stroke="#d9a441" stroke-width="2"/>',
  gauge: '<circle cx="22" cy="17" r="13" fill="#f4f6f5" stroke="#39434a" stroke-width="3"/><path d="M22 17L29 10" stroke="#c63d30" stroke-width="2"/><path d="M35 17H58" stroke="#59656c" stroke-width="5"/><circle cx="58" cy="17" r="4" fill="#d9a441"/>',
  air: '<path d="M4 26Q14 6 26 18T44 14" fill="none" stroke="#c63d30" stroke-width="5"/><path d="M42 9H54V19H42Z" fill="#9aa5ab"/><path d="M54 14H62" stroke="#d9a441" stroke-width="4"/>',
  hose: '<path d="M6 8Q30 -4 34 14T44 14" fill="none" stroke="#e7f2ef" stroke-width="4"/><path d="M38 12H56V31H38Z" fill="#dfeeea" fill-opacity=".4" stroke="#cfd8d2" stroke-width="2"/><path d="M39 21H55V30H39Z" fill="#e2bb55"/>',
  foot: '<path d="M14 6H28V18L50 22Q56 25 54 30H14Z" fill="#6b4d33" stroke="#2f2013"/>', clamp: '<path d="M14 6H48V12H20V24H28V30H14Z" fill="#59656c" stroke="#23292c"/><path d="M42 12V30M34 30H50" stroke="#c3ccd0" stroke-width="4"/>',
  ruler: '<rect x="4" y="11" width="56" height="13" fill="#e8c35a" stroke="#6b4d0c"/><path d="M10 11V18M16 11V16M22 11V18M28 11V16M34 11V18M40 11V16M46 11V18M52 11V16" stroke="#3b2b07"/>',
  newpads: '<path d="M6 24Q18 4 30 24L26 29Q18 18 10 29ZM34 24Q46 4 58 24L54 29Q46 18 38 29Z" fill="#3b3f40" stroke="#9aa5ab" stroke-width="1.5"/>',
  scan: '<rect x="14" y="3" width="36" height="28" rx="5" fill="#1a1f22" stroke="#9aa5ab"/><rect x="18" y="7" width="28" height="14" fill="#0c1a22"/><path d="M20 18L26 12L32 16L44 9" stroke="#6fd3a4" fill="none" stroke-width="2"/>',
  light: '<path d="M6 12H34L42 7V27L34 22H6Z" fill="#23292c" stroke="#9aa5ab"/><path d="M44 8L62 2V32L44 26Z" fill="#ffe89a" opacity=".85"/>',
  meter: '<rect x="20" y="1" width="24" height="32" rx="5" fill="#dd8246" stroke="#743a17"/><rect x="23" y="4" width="18" height="9" fill="#cbd9b9"/><circle cx="32" cy="22" r="6" fill="#23292c"/>',
  newsensor: '<rect x="8" y="12" width="16" height="10" fill="#23292c" stroke="#9aa5ab"/><rect x="22" y="8" width="16" height="18" rx="3" fill="#39434a" stroke="#9aa5ab"/><path d="M38 17Q50 17 60 8" fill="none" stroke="#7a868c" stroke-width="4"/>',
};
Object.assign(TOOL, ENGINE_TOOL, CHASSIS_TOOL, POWER_TOOL);
export const toolArt = id => `<svg class="sv-tool" viewBox="0 0 64 34" aria-hidden="true">${TOOL[id]}</svg>`;
export const TOOL_IDS = Object.keys(TOOL);
