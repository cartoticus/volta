/* The breadboard as a drawing, for the labs, a gate and the lesson pictures. Strings only, no DOM. */
import { HOLES, ROWS, COLS, loose, isPlaced } from './breadboard.mjs';
import { terminals } from './board.mjs';
import { BAND, encodeOhms } from './circuit.mjs';

const PITCH = 24, TOP = 42;
export const JUMPER = ['#1f9d63', '#2f6fe0', '#c23fae', '#d9631e', '#7a5af0', '#0f8f9c'];
export const WIDTH = 340, HEIGHT = TOP + (ROWS - 1) * PITCH + 24;
/** Where a hole is: [x, y]. */
export function spot(hole) {
  const c = hole[0], y = TOP + (Number(hole.slice(1)) - 1) * PITCH, i = COLS.indexOf(c);
  return [c === '+' ? 20 : c === '-' ? 44 : i < 5 ? 94 + i * PITCH : 224 + (i - 5) * PITCH, y];
}
const label = (x, y, t, cls = 'bb-tag') => `<text class="${cls}" x="${x}" y="${y}" text-anchor="middle">${t}</text>`;

/** The bare board. strips: shade the metal strips under the holes. */
export function boardArt({ strips = false } = {}) {
  const end = TOP + (ROWS - 1) * PITCH, bar = (x, y, w, h) => `<rect class="bb-strip" x="${x}" y="${y}" width="${w}" height="${h}" rx="7"/>`;
  return `<rect class="bb-board" x="2" y="2" width="${WIDTH - 4}" height="${HEIGHT - 4}" rx="9"/><rect class="bb-gap" x="199" y="28" width="16" height="${HEIGHT - 40}" rx="3"/>
    <path class="bb-plus" d="M8 34V${end + 8}"/><path class="bb-minus" d="M56 34V${end + 8}"/>
    ${strips ? bar(12, TOP - 8, 16, end - TOP + 16) + bar(36, TOP - 8, 16, end - TOP + 16) + Array.from({ length: ROWS }, (_, i) => bar(86, TOP - 8 + i * PITCH, 112, 16) + bar(216, TOP - 8 + i * PITCH, 112, 16)).join('') : ''}
    ${HOLES.map(h => { const [x, y] = spot(h); return `<rect class="bb-hole" x="${x - 3.5}" y="${y - 3.5}" width="7" height="7" rx="1.5"/>`; }).join('')}
    ${label(20, 25, '+', 'bb-mark plus')}${label(44, 25, '−', 'bb-mark minus')}${[...COLS].map(c => label(spot(c + 1)[0], 24, c, 'bb-mark')).join('')}
    ${Array.from({ length: ROWS }, (_, i) => label(70, TOP + 4 + i * PITCH, i + 1, 'bb-mark')).join('')}`;
}

const mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
/** One part, once all its legs are in. glow: 0 to 1.4, for an LED or a lamp. */
function partArt(p, holes, { glow = 0 } = {}) {
  const pts = holes.map(spot);
  if (p.type === 'transistor') {
    const cx = pts.reduce((s, q) => s + q[0], 0) / 3 + 20, cy = pts.reduce((s, q) => s + q[1], 0) / 3;
    return `<g class="bb-part">${pts.map(q => `<path class="bb-leg" d="M${q.join(' ')}L${cx} ${cy}"/>`).join('')}<path class="bb-black" d="M${cx - 9} ${cy - 14}V${cy + 14}A15 15 0 0 0 ${cx - 9} ${cy - 14}Z"/>
      ${pts.map((q, i) => label(q[0] - 9, q[1] + 4, 'BCE'[i], 'bb-pin')).join('')}${label(cx + 20, cy + 4, p.id)}</g>`;
  }
  const [a, b] = pts, [x, y] = mid(a, b), deg = Math.atan2(b[1] - a[1], b[0] - a[0]) * 180 / Math.PI, len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const legs = `<path class="bb-leg" d="M${a.join(' ')}L${b.join(' ')}"/>`, at = body => `<g transform="translate(${x} ${y}) rotate(${deg})">${body}</g>`;
  const steep = Math.abs(Math.sin(deg * Math.PI / 180)) > 0.7, tag = label(x + (steep ? 23 : 0), y + (steep ? 4 : -13), p.id);
  if (p.type === 'resistor') {
    const w = Math.min(40, Math.max(22, len - 12)), k = w / 40;
    return `<g class="bb-part">${legs}${at(`<rect class="bb-res" x="${-w / 2}" y="-6.5" width="${w}" height="13" rx="6"/>${encodeOhms(p.ohms).map((c, i) => `<rect x="${[-14, -7, 0, 11][i] * k - 1.7}" y="-6.5" width="3.6" height="13" fill="${BAND[c]}"/>`).join('')}`)}${tag}</g>`;
  }
  if (p.type === 'led') return `<g class="bb-part">${legs}<circle class="lamp-glow" data-glow="${p.id}" cx="${x}" cy="${y}" r="22" opacity="${Math.min(0.85, glow * 0.6)}"/>${at('<path class="bb-led" d="M8 -7A10.5 10.5 0 1 0 8 7Z"/>')}${label(a[0] - (steep ? 11 : 0), a[1] + (steep ? 4 : -8), '+', 'bb-pin')}${tag}</g>`;
  if (p.type === 'capacitor') return `<g class="bb-part">${legs}${at('<circle class="bb-cap" r="11"/><path class="bb-stripe" d="M6 -9.2A11 11 0 0 1 6 9.2Z"/>')}${label(a[0] - (steep ? 11 : 0), a[1] + (steep ? 4 : -8), '+', 'bb-pin')}${tag}</g>`;
  if (p.type === 'button') return `<g class="bb-part">${legs}${at(`<rect class="bb-black" x="-11" y="-11" width="22" height="22" rx="3"/><circle class="bb-cap-top${p.pressed ? ' in' : ''}" r="6.5"/>`)}${tag}</g>`;
  if (p.type === 'diode') return `<g class="bb-part">${legs}${at('<rect class="bb-black" x="-14" y="-5.5" width="28" height="11" rx="2"/><rect x="7" y="-5.5" width="4" height="11" fill="#c3c8cc"/>')}${tag}</g>`;
  return `<g class="bb-part">${legs}${tag}</g>`;
}
function jumperArt([p, q], i, hot) {
  const [x1, y1] = spot(p), [x2, y2] = spot(q), d = Math.hypot(x2 - x1, y2 - y1), bow = Math.min(26, 7 + d * 0.1), nx = d ? (y1 - y2) / d : 0, ny = d ? (x2 - x1) / d : 0;
  const path = `M${x1} ${y1}Q${(x1 + x2) / 2 + nx * bow} ${(y1 + y2) / 2 - Math.abs(ny) * bow} ${x2} ${y2}`;
  return `<g class="bb-jumper${hot ? ' short' : ''}" data-j="${i}"><path class="under" d="${path}"/><path d="${path}" stroke="${JUMPER[i % JUMPER.length]}"/><circle cx="${x1}" cy="${y1}" r="3.6"/><circle cx="${x2}" cy="${y2}" r="3.6"/></g>`;
}
/** Everything in the holes. glow(id), hot: the jumpers in a short circuit, names: also label the jumpers. */
export function contentsArt(board, { glow = () => 0, hot = [], names = false } = {}) {
  const { legs, jumpers } = board.bread;
  return jumpers.map((j, i) => jumperArt(j, i, hot.includes(j))).join('')
    + loose(board).filter(p => isPlaced(board, p)).map(p => partArt(p, terminals(p).map(t => legs[t]), { glow: glow(p.id) })).join('')
    + (names ? jumpers.map(([p, q], i) => { const [x, y] = mid(spot(p), spot(q)); return label(x + (names[i]?.[0] || 0), y + (names[i]?.[1] ?? -14), `J${i + 1}`); }).join('') : '');
}
export const pin = (hole, cls) => `<circle class="${cls}" cx="${spot(hole)[0]}" cy="${spot(hole)[1]}" r="7"/>`;
