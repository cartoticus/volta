/* Drawings for the security camera lessons and benches. The shop, the cable run and the system are drawn from the models
   in cctv.mjs, so a picture always agrees with the numbers. figures.mjs passes its helpers in. */
import { PLACES, SHOP, SUPPLY_V, TARGETS, dropOf, siteView } from './cctv.mjs';

const text = (x, y, s, cls = 'small', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
const box = (x, y, w, h, cls = 'hs-block') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`;
export const line = (d, on) => `<path class="${on ? 'hs-hot' : 'w faint'}" d="${d}"/>`;

/* ---- the shop from above: 40 ft wide and 30 ft deep ---- */
const S = 7.6, OX = 18, OY = 36, X = x => +(OX + x * S).toFixed(1), Y = y => +(OY + y * S).toFixed(1);
/** What the camera covers, out to the walls. */
function cone(x, y, aim, half) {
  const far = a => { const c = Math.cos(a), s = Math.sin(a), t = [c > 1e-6 ? (SHOP.w - x) / c : c < -1e-6 ? -x / c : 1e9, s > 1e-6 ? (SHOP.d - y) / s : s < -1e-6 ? -y / s : 1e9].filter(v => v >= 0); const k = Math.min(...t); return `${X(x + c * k)} ${Y(y + s * k)}`; };
  return `M${X(x)} ${Y(y)}L${Array.from({ length: 41 }, (_, i) => far(aim - half + 2 * half * i / 40)).join('L')}Z`;
}
/** flip turns the shop left to right, for the gate. */
const room = flip => {
  const at = x => (flip ? SHOP.w - x : x), [x1, y1, x2, y2] = SHOP.fitting, left = Math.min(at(x1), at(x2));
  return `<rect x="${OX}" y="${OY}" width="${SHOP.w * S}" height="${SHOP.d * S}" fill="none" class="w"/><path class="cc-glass" d="M${X(0)} ${OY}H${X(17.5)}M${X(22.5)} ${OY}H${X(SHOP.w)}"/>` + text(X(at(33)), 14, 'bright street', 'small') + text(X(20), OY - 8, 'door', 'lbl')
    + `<rect class="cc-private" x="${X(left)}" y="${Y(y1)}" width="${(x2 - x1) * S}" height="${(y2 - y1) * S}"/>` + text(X(left + 4.5), Y(4.2), 'fitting') + text(X(left + 4.5), Y(6.1), 'rooms');
};
const person = (x, y) => `<g class="hs-person"><circle cx="${X(x)}" cy="${Y(y)}" r="5"/></g>`;
const camera = (x, y) => `<circle class="cc-cam" cx="${X(x)}" cy="${Y(y)}" r="6"/>`;
export function siteArt(s) {
  const v = siteView(s), [, x, y] = PLACES[s.place], [, tx, ty] = TARGETS[s.target];
  return `<path class="cc-view${v.prying ? ' bad' : ''}" d="${cone(x, y, v.aim, v.half)}"/>` + room() + box(X(32), Y(16), 22, 62) + text(X(33.5) - 1, Y(27), 'counter') + `<path class="w faint" stroke-dasharray="4 4" d="M${X(x)} ${Y(y)}L${X(tx)} ${Y(ty)}"/>` + person(tx, ty + (s.target === 'door' ? 0.9 : 0)) + camera(x, y);
}

/* ---- a camera, its supply box and its recorder ---- */
const cam = (x, y) => `<rect class="hs-block" x="${x}" y="${y}" width="44" height="24" rx="6"/><circle class="cc-cam" cx="${x + 8}" cy="${y + 12}" r="6"/>`;
/** marks: which of box and camera has the meter. lit: is there a picture? */
export function systemArt({ at = '', lit = null, spare = false, lead = false, other = false, letters = true } = {}) {
  const spot = (k, x, y) => `<circle class="hs-load${at === k ? ' on' : ''}" cx="${x}" cy="${y}" r="7"/>`;
  return cam(270, 58) + text(292, 50, spare ? 'good camera' : 'camera', 'lbl') + box(14, 134, 78, 56) + text(53, 126, 'supply box', 'lbl') + `<rect class="hs-load" x="38" y="144" width="30" height="12" rx="3"/>` + text(53, 176, 'fuse, 12 V')
    + '<path class="hs-hot" d="M92 150H290V84"/><path class="hs-neutral" d="M92 172H306V84"/>' + text(180, 143, 'power cable') + spot('box', 108, 161) + spot('camera', 298, 104) + (letters ? text(122, 190, 'box end') + text(284, 108, 'camera end', 'small', 'end') : '')
    + box(14, 32, 78, 56) + text(53, 24, 'recorder', 'lbl') + `<circle class="hs-load${other ? '' : ' on'}" cx="80" cy="50" r="5"/><circle class="hs-load${other ? ' on' : ''}" cx="80" cy="72" r="5"/>` + text(48, 54, 'input 1') + text(48, 76, 'input 2')
    + `<path class="${lead ? 'cc-lead' : 'cc-coax'}" d="M85 ${other ? 72 : 50}H130V70H270"/>` + text(196, 62, lead ? 'test cable' : 'coax')
    + (lit === null ? '' : `<rect class="sc-screen" x="120" y="204" width="100" height="58" rx="5"/>` + (lit ? '<path class="cc-pic" d="M124 252L150 226L168 244L186 230L216 254Z"/><circle class="hs-spark" cx="202" cy="220" r="5"/>' : text(170, 238, 'NO VIDEO', 'sc-text')) + text(170, 278, 'monitor'));
}

/* ---- a 12 V run ---- */
export function runArt({ feet, awg, drop, volts, works, dark, ask }) {
  const v = n => `${n.toFixed(2)} V`;
  return (dark ? '<path class="cc-moon" d="M300 14a11 11 0 1 0 10 16a9 9 0 0 1 -10 -16"/>' : '<circle class="hs-spark" cx="300" cy="24" r="8"/>') + box(12, 60, 74, 74) + text(49, 92, '12 V', 'hs-num') + text(49, 110, 'supply')
    + '<path class="hs-hot" d="M86 78H262"/><path class="hs-neutral" d="M86 116H262"/>' + text(174, 68, `${feet} ft of ${awg} AWG, there`) + text(174, 136, 'and back again') + (ask ? '' : text(174, 102, `lost: ${v(drop)}`, 'hs-num')) + cam(262, 85) + text(284, 74, ask ? '? V' : v(volts), 'hs-num big') + text(284, 130, works ? 'picture' : 'restarting', works ? 'small' : 'hs-num big');
}

/* ---- one cable ---- */
export function linkArt(l, ok) {
  const net = l.camera === 'net', twist = /cat|clad/.test(l.cable), path = !l.cable ? '' : twist ? '<path class="cc-pair" d="M66 60q9 -9 18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0H270"/><path class="cc-pair two" d="M66 60q9 9 18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0t18 0"/>' : '<path class="cc-coax" d="M66 56H274"/><path class="hs-hot" d="M66 66H274"/>';
  return path + cam(20, 48) + text(42, 40, net ? 'network camera' : 'coax camera', 'small') + box(274, 38, 56, 44) + text(302, 57, net ? 'switch' : 'recorder') + text(302, 71, net ? 'RJ45' : 'BNC') + (l.middle ? box(148, 44, 48, 32) + text(172, 64, 'switch') : '') + text(172, 98, `${l.feet} ft`, 'hs-num')
    + `<rect class="sc-screen" x="122" y="112" width="100" height="58" rx="5"/>` + (ok ? '<path class="cc-pic" d="M126 160L152 134L170 152L188 138L218 162Z"/><circle class="hs-spark" cx="204" cy="128" r="5"/>' : text(172, 146, 'NO VIDEO', 'sc-text'));
}

/** Which place each letter of the gate stands for. Its shop is turned left to right. */
export const GATE_PLACES = { A: 'frontRight', B: 'back', C: 'frontLeft', D: 'left' };
const WALLS = { A: 'In the front corner on the left, about 18 ft from the door. Its view runs along the glass, past the door, to the fitting rooms.', B: 'On the back wall, 30 ft straight in from the door. The bright street is behind the door.', C: 'On the front wall, 10 ft to the right of the door, with the fitting rooms behind it. It looks along the glass.', D: 'On the right wall, 28 ft from the door. It looks across the front of the fitting rooms and out to the street.' };

export function cctvFigures({ svg }) {
  const view = (x, f, name) => { const half = 4.8 * 100 / f / 2 * 1.0; return `<path class="cc-view" d="M${x} 196L${x - half} 70H${x + half}Z"/><circle class="cc-cam" cx="${x}" cy="196" r="6"/><path class="w" d="M${x - half} 52V64M${x - half} 58H${x + half}M${x + half} 52V64"/>` + text(x, 44, `${4.8 * 20 / f} ft wide`, 'hs-num') + text(x, 222, name, 'lbl') + `<circle class="hs-spark" cx="${x}" cy="78" r="4"/>`; };
  const FIG = {
    'lens-width': { cap: 'Two lenses at the same distance, 20 ft from a face. The short lens sees more. The long lens puts more pixels on the face.', list: ['With the 4 mm lens, the view is 24 ft wide at the face. 1,920 pixels over 24 ft make 80 pixels per foot.', 'With the 12 mm lens, the view is 8 ft wide at the face. 1,920 pixels over 8 ft make 240 pixels per foot.'],
      body: () => [340, 250, view(105, 4, '4 mm') + view(260, 12, '12 mm') + text(105, 240, '80 pixels per foot') + text(260, 240, '240 pixels per foot')] },
    'camera-cables': { cap: 'The two usual camera cables, and what goes on their ends.', list: ['Top: RG-59 coax with a power pair. The coax has a copper center, a plastic layer and a braided shield, and ends in a BNC plug. The red and black power wires end in a round barrel plug.', 'Bottom: a network cable. It has four twisted pairs, and ends in an RJ45 plug with eight contacts.'],
      body: () => [340, 236, '<path d="M14 62H150" stroke="#46544d" stroke-width="26" stroke-linecap="round"/><path class="cc-coax" style="stroke-width:12" d="M150 54H236"/><path class="hs-hot" d="M150 70C176 74 190 92 236 92"/><path d="M150 72C172 80 186 104 236 100" stroke="#0a0f0d" stroke-width="5" fill="none"/>' + box(236, 42, 34, 24) + '<path class="w" d="M270 54H288M246 38V70M258 38V70"/>' + box(236, 84, 34, 22) + '<path class="w" style="stroke-width:7" d="M270 95H288"/>' + text(80, 32, 'coax with a power pair', 'lbl') + text(262, 32, 'BNC plug, video') + text(262, 124, 'barrel plug, 12 V DC')
        + '<path d="M14 182H150" stroke="#2c5d86" stroke-width="22" stroke-linecap="round"/>' + ['#e8935a', '#6fd3a4', '#7fb2ff', '#b98b62'].map((c, i) => { const y = 164 + i * 12, w = `M150 182L166 ${y}q6 -5 12 0t12 0t12 0t12 0H236`; return `<path d="${w}" fill="none" stroke="${c}" stroke-width="2.4"/><path d="${w.replace('q6 -5', 'q6 5')}" fill="none" stroke="#e9eeec" stroke-width="1.6"/>`; }).join('') + box(236, 158, 40, 48) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => `<path class="w" d="M264 ${163 + i * 5.4}H276"/>`).join('') + text(80, 160, 'network cable', 'lbl') + text(256, 224, 'RJ45 plug')] },
    'cable-run': { cap: 'A 12 V camera at the end of 150 ft of 20 AWG wire, at night. The current goes out and comes back, so 300 ft of wire takes its share.', list: ['The supply gives 12 V.', 'The camera draws 0.5 A.', 'The two wires together lose 1.53 V.', 'The camera gets 10.47 V, which is less than the 10.8 V it needs, so it restarts.'],
      body: () => { const drop = dropOf(150, 20, 0.5); return [340, 150, runArt({ feet: 150, awg: 20, drop, volts: SUPPLY_V - drop, works: false, dark: true })]; } },
    'picture-chain': { cap: 'Everything that one coax camera needs. A picture appears only if every part of both paths is good.', list: ['Power path: supply box with a fuse for each camera, power cable, camera.', 'Picture path: camera, coax, one input of the recorder, monitor.', 'The two places for the meter are the box end and the camera end of the power cable.'], body: () => [340, 288, systemArt({ lit: true })] },
    'gate-site': { cap: 'The shop from above. The letters are four places for a camera that looks at the door.', list: Object.entries(WALLS).map(([k, w]) => `${k}: ${w}`),
      body: () => [340, 278, room(true) + Object.entries(GATE_PLACES).map(([k, p]) => { const [, x, y] = PLACES[p], fx = SHOP.w - x, a = Math.atan2(-y, 20 - fx), cx = Math.min(39, Math.max(1.4, fx)), cy = Math.min(29, Math.max(1.8, y)); return `<path class="w faint" stroke-dasharray="4 4" d="M${X(cx)} ${Y(cy)}L${X(20 - 1.6 * Math.cos(a))} ${Y(0.9 - 1.2 * Math.sin(a))}"/><circle class="hs-block" cx="${X(cx)}" cy="${Y(cy)}" r="11"/>` + text(X(cx), Y(cy) + 5, k, 'lbl'); }).join('') + person(20, 0.9)] },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => { const alt = `${f.cap} The words under the drawing describe it in full.`; return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }]; }));
}
