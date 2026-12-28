/* Drawings for the mechanical lessons and benches. The benches are drawn from the models in mech.mjs, so a picture always
   agrees with the numbers. figures.mjs passes its svg helper in. */
import { BAR, JOBS, LEVER, MATERIALS, METALS, SCENES, SIDE, SIZES, barView, boltView, brackets, comma, gearsOut, judge, makeBolt, makeScale, round, scaleReads, tipOf } from './mech.mjs';

const text = (x, y, s, cls = 'small', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
const box = (x, y, w, h, cls = 'hs-block', r = 4) => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}"/>`;
const f = n => +n.toFixed(1), path = (d, cls = 'w') => `<path class="${cls}" d="${d}"/>`;
/** An arrow with its head at the far end. */
export function arrow(x, y, dx, dy, cls = '') {
  const l = Math.hypot(dx, dy), u = dx / l, v = dy / l, tx = x + dx, ty = y + dy;
  return `<g class="me-arrow ${cls}"><path d="M${f(x)} ${f(y)}L${f(tx - u * 7)} ${f(ty - v * 7)}"/><path class="tip" d="M${f(tx)} ${f(ty)}L${f(tx - u * 10 - v * 5)} ${f(ty - v * 10 + u * 5)}L${f(tx - u * 10 + v * 5)} ${f(ty - v * 10 - u * 5)}Z"/></g>`;
}
/** A dimension line with its arrows and its number. */
const size = (x1, y1, x2, y2, s, dx = 0, dy = -6) => { const across = y1 === y2, a = across ? [6, 3] : [3, 6]; const head = (x, y, d) => `M${x} ${y}L${across ? `${x + d * a[0]} ${y - a[1]}` : `${x - a[0]} ${y + d * a[1]}`}M${x} ${y}L${across ? `${x + d * a[0]} ${y + a[1]}` : `${x + a[0]} ${y + d * a[1]}`}`; return path(`M${x1} ${y1}L${x2} ${y2}${head(x1, y1, 1)}${head(x2, y2, -1)}`, 'me-dim') + text((x1 + x2) / 2 + dx, (y1 + y2) / 2 + dy, s, 'hs-num', across ? 'middle' : 'start'); };
const ground = (x, y, w) => path(`M${x} ${y}H${x + w}`) + path(Array.from({ length: Math.floor(w / 12) }, (_, i) => `M${x + 6 + i * 12} ${y}l-6 7`).join(''), 'w faint');
const pivot = (x, y) => `<path class="me-pivot" d="M${x} ${y}L${x - 11} ${y + 20}H${x + 11}Z"/>`;

/* ---- a scale ---- */
export function scaleArt(s, x = 170) {
  const r = scaleReads(s), show = s.ask ? '?' : `${r.value} ${r.unit}`, pull = s.place === 'moon' ? 4 : 24;
  const sky = s.place === 'moon' ? '<path class="cc-moon" d="M300 14a11 11 0 1 0 10 16a9 9 0 0 1 -10 -16"/>' : '<circle class="hs-spark" cx="300" cy="24" r="8"/>';
  const load = (cx, y) => box(cx - 28, y, 56, 36) + text(cx, y + 23, `${s.hide ? '?' : s.mass} kg`, 'hs-num');
  if (s.tool === 'balance') return sky + path(`M${x} 40V170M${x - 40} 172H${x + 40}M${x - 90} 52H${x + 90}M${x - 90} 52L${x - 112} 106H${x - 68}ZM${x + 90} 52L${x + 68} 106H${x + 112}Z`) + load(x - 90, 70) + box(x + 72, 78, 36, 28) + text(x + 90, 97, 'kg', 'hs-num') + text(x - 90, 126, 'the box') + text(x + 90, 126, 'known masses') + text(x, 32, s.ask ? '? kg' : show, 'hs-num big');
  const y = 88 + pull;
  return sky + path(`M${x - 50} 16H${x + 50}M${x} 16V26`) + box(x - 22, 26, 44, 54) + text(x + 34, 58, show, 'hs-num big', 'start') + path(`M${x} 34${Array.from({ length: 5 }, (_, i) => `l${i % 2 ? 14 : -14} ${f(4 + pull / 10)}`).join('')}`, 'w faint') + path(`M${x} 80V${y}`) + load(x, y) + arrow(x, y + 36, 0, 14 + pull * 1.2, 'load') + text(x + 12, y + 52 + pull, 'weight', 'small', 'start');
}

/* ---- a free-body diagram ---- */
const PICTURE = {
  lamp: path('M20 40H140', 'w') + path('M80 40V96') + '<path class="hs-block" d="M80 96L108 132H52Z"/>' + '<circle class="hs-spark" cx="80" cy="137" r="7"/>',
  crate: ground(14, 160, 140) + box(66, 104, 56, 56) + '<g class="hs-person"><circle cx="34" cy="92" r="8"/><path d="M34 100L30 132L22 158M30 132L42 158M33 110L64 120"/></g>',
  magnet: box(20, 40, 34, 124, 'hs-block', 2) + '<path class="mv-hot" d="M56 84h26v30h-26z"/>' + text(38, 182, 'steel door') + text(106, 103, 'magnet'),
  sled: ground(14, 160, 140) + path('M36 156H112Q124 156 124 142M48 156V142M100 156V142') + box(40, 130, 68, 12) + path('M8 118H30M4 130H28M8 142H30', 'w faint'),
};
export function sceneArt(s) {
  const { forces, name } = SCENES[s.scene], cx = 250, cy = 104;
  return PICTURE[s.scene] + path('M168 20V196', 'w faint') + text(80, 16, 'the scene') + text(cx, 16, `${name}, alone`) + box(cx - 24, cy - 24, 48, 48)
    + s.on.map(id => { const [, , , x, y, dx, dy] = forces[id]; return arrow(cx + x, cy + y, dx, dy); }).join('');
}

/* ---- a beam ---- */
export function beamArt(b) {
  if (b.mode === 'shelf') {
    const X = at => 40 + at / b.span * 260, { left, right } = brackets(b), n = v => (b.ask ? '?' : `${round(v, 1)} N`);
    return box(34, 96, 272, 8, 'hs-block', 2) + arrow(X(b.at), 50, 0, 44, 'load') + text(X(b.at), 42, `${b.load} N`, 'hs-num') + arrow(40, 150, 0, -44) + arrow(300, 150, 0, -44) + text(40, 168, n(left), 'hs-num big') + text(300, 168, n(right), 'hs-num big') + (b.at ? size(40, 122, X(b.at), 122, `${b.at} mm`, 0, 16) : '') + size(40, 190, 300, 190, `${b.span} mm`, 0, 16);
  }
  if (b.mode === 'forces') {
    const S = 200, X = d => 170 + d * S;
    return box(20, 90, 300, 8, 'hs-block', 2) + pivot(170, 98) + arrow(X(-b.leftArm), 44, 0, 44, 'load') + text(X(-b.leftArm), 36, `${b.left} N`, 'hs-num') + arrow(X(b.rightArm), 44, 0, 44) + text(X(b.rightArm), 36, b.ask ? '? N' : `${b.right} N`, 'hs-num big') + size(X(-b.leftArm), 140, 170, 140, `${b.leftArm} m`, 0, 16) + size(170, 140, X(b.rightArm), 140, `${b.rightArm} m`, 0, 16);
  }
  const t = tipOf(b), turn = Math.max(-9, Math.min(9, t * 3)), coins = (side, mark, n) => Array.from({ length: n }, (_, i) => `<ellipse class="me-coin" cx="${170 + side * mark * 23}" cy="${86 - i * 7}" rx="10" ry="4"/>`).join('');
  return `<g transform="rotate(${turn} 170 94)">` + box(20, 90, 300, 8, 'hs-block', 2) + [1, 2, 3, 4, 5, 6].map(i => [-1, 1].map(s => path(`M${170 + s * i * 23} 90v8`, 'w faint') + text(170 + s * i * 23, 112, i)).join('')).join('') + coins(-1, b.leftMark, b.leftCoins) + coins(1, b.mark, b.coins) + '</g>' + pivot(170, 98) + text(170, 146, t ? (t > 0 ? 'the right side goes down' : 'the left side goes down') : 'level', 'hs-num big');
}

/* ---- simple machines ---- */
const gear = (cx, cy, teeth, r, cls = 'hs-block') => { const p = []; for (let i = 0; i < teeth; i++) for (const [k, q] of [[0, r - 3], [0.25, r + 3], [0.5, r + 3], [0.75, r - 3]]) { const a = (i + k) / teeth * 2 * Math.PI; p.push(`${f(cx + q * Math.cos(a))} ${f(cy + q * Math.sin(a))}`); } return `<path class="${cls}" d="M${p.join('L')}Z"/><circle class="dot" cx="${cx}" cy="${cy}" r="3"/>`; };
const spin = (cx, cy, r, way) => path(`M${cx - r} ${cy - 4}A${r} ${r} 0 0 1 ${cx + r} ${cy - 4}`, 'me-spin') + `<path class="me-tip" d="${way > 0 ? `M${cx + r} ${cy + 4}l-6 -9h12z` : `M${cx - r} ${cy + 4}l-6 -9h12z`}"/>`;
export function machineArt(m) {
  if (m.kind === 'lever') { const X = 30 + m.pivot / LEVER * 280, e = m.load * m.pivot / (LEVER - m.pivot); return box(30, 90, 280, 8, 'hs-block', 2) + pivot(X, 98) + arrow(34, 44, 0, 44, 'load') + text(24, 36, `load ${m.load} N`, 'hs-num', 'start') + arrow(306, 44, 0, 44) + text(316, 36, m.ask ? 'push ? N' : `push ${round(e, 1)} N`, 'hs-num big', 'end') + size(34, 140, X, 140, `${m.pivot} m`, 0, 16) + size(X, 140, 306, 140, `${round(LEVER - m.pivot, 1)} m`, 0, 16); }
  if (m.kind === 'pulley') {
    const n = m.parts, xs = Array.from({ length: n }, (_, i) => 170 + (i - (n - 1) / 2) * 16);
    return path('M90 20H250') + box(170 - n * 9 - 6, 24, n * 18 + 12, 22, 'hs-block', 10) + (n === 1 ? path('M170 46V150', 'cc-coax') : xs.map(x => path(`M${x} 44V122`, 'cc-coax')).join('') + box(170 - n * 9 - 6, 118, n * 18 + 12, 22, 'hs-block', 10)) + path('M170 140V152') + box(130, 152, 80, 38) + text(170, 176, `${m.load} lb`, 'hs-num') + path(`M${170 + n * 9 + 4} 36H270V96`, 'cc-coax') + arrow(270, 96, 0, 40) + text(270, 156, m.ask ? '? lb' : `${round(m.load / n, 1)} lb`, 'hs-num big') + text(92, 88, `${n} rope part${n > 1 ? 's' : ''}`, 'small');
  }
  const o = gearsOut(m), r1 = m.teeth * 1.35, r2 = m.driven * 1.35, gap = m.idler ? 16 * 2.7 + 2 : 0, x1 = 170 - (gap + r1 + r2) / 2 + (r1 - r2) / 2, x2 = x1 + r1 + gap + r2, y = 100;
  return gear(x1, y, m.teeth, r1) + (m.idler ? gear(x1 + r1 + gap / 2, y, 16, 21.6, 'hs-load') : '') + gear(x2, y, m.driven, r2) + spin(x1, y - r1 - 8, 12, 1) + spin(x2, y - r2 - 8, 12, m.idler ? 1 : -1)
    + text(56, 188, `motor: ${m.teeth} teeth`, 'small') + text(56, 206, `${m.rpm} rpm, ${m.torque} N·m`, 'hs-num') + text(250, 188, `driven: ${m.driven} teeth`, 'small') + text(250, 206, m.ask ? '? rpm, ? N·m' : `${round(o.rpm)} rpm, ${round(o.torque, 1)} N·m`, 'hs-num big');
}

/* ---- a bar in a testing machine ---- */
export function barArt(b) {
  const v = barView(b), long = Math.min(56, v.stretch * 90), { yields, E } = METALS[b.metal], X = s => 176 + Math.min(1, s / 0.65) * 148, Y = s => 168 - Math.min(52000, s) / 52000 * 130, kink = yields / E * BAR, wide = Math.sqrt(b.area) * 34;
  const top = 52000, end = top / E * BAR + (top - yields) / (E / 20) * BAR;
  return box(36, 14, 70, 14) + box(71 - wide / 2, 28, wide, 74 + long, 'me-bar', 1) + box(36, 102 + long, 70, 14) + (b.load ? arrow(71, 118 + long, 0, 22, 'load') : '') + text(71, 194, `${comma(b.load)} lb`, 'hs-num') + (v.kept ? text(71, 210, 'stays longer', 'hs-num big') : '')
    + path('M176 30V168H330', 'me-dim') + text(178, 22, 'stress', 'small', 'start') + text(330, 184, 'stretch', 'small', 'end') + path(`M${X(0)} ${Y(0)}L${f(X(kink))} ${f(Y(yields))}L${f(X(end))} ${f(Y(top))}`, 'me-curve') + path(`M176 ${f(Y(yields))}H330`, 'me-limit') + text(330, f(Y(yields)) - 5, 'yield', 'small', 'end') + `<circle class="hs-spark" cx="${f(X(v.stretch))}" cy="${f(Y(v.stress))}" r="6"/>` + text(250, 206, b.ask ? `${b.area} in²` : `${comma(round(v.stress))} psi`, 'hs-num');
}

/* ---- a material for a job ---- */
export function jobArt(j) {
  const rows = [['Density', 'density', 8, 'g/cm³'], ['Stiffness', 'stiff', 210, 'GPa'], ['Yield strength', 'yields', 500, 'MPa']], m = MATERIALS[j.pick];
  return rows.map(([name, k, top, unit], i) => { const y = 14 + i * 38; return text(10, y + 10, name, 'small', 'start') + `<rect class="me-track" x="10" y="${y + 15}" width="220" height="11" rx="5"/>` + (m ? `<rect class="me-fill" x="10" y="${y + 15}" width="${f(Math.max(3, m[k] / top * 220))}" height="11" rx="5"/>` + text(240, y + 25, m[k] ? `${m[k]} ${unit}` : 'none', 'hs-num', 'start') : text(240, y + 25, '?', 'hs-num', 'start')); }).join('')
    + JOBS[j.job].needs.map(([need], i) => { const ok = m && judge(j)[i].ok; return text(14, 144 + i * 20, m ? (ok ? '✓' : '✗') : '·', ok ? 'me-yes' : m ? 'me-no' : 'small', 'start') + text(32, 144 + i * 20, need, 'lbl', 'start'); }).join('');
}

/* ---- a bolted joint, cut open ---- */
export function boltArt(b) {
  const v = boltView(b), off = v.slides ? 14 : 0, long = Math.min(8, v.clamp / 1600), marks = b.grade === 2 ? 0 : b.grade === 5 ? 3 : 6;
  return box(60, 84, 200, 26) + box(60 + off, 110, 200, 26, 'me-plate') + box(158, 74 - long / 2, 24, 84 + long, 'me-bar', 1) + box(144, 60 - long / 2, 52, 16) + box(144, 144 + long / 2, 52, 16) + (b.torque ? arrow(132, 46, 0, 34, 'load') + arrow(208, 46, 0, 34, 'load') + arrow(132, 174, 0, -34, 'load') + arrow(208, 174, 0, -34, 'load') : '') + arrow(14, 123, 40, 0) + text(8, 146, `${comma(SIDE)} lb`, 'small', 'start')
    + `<circle class="hs-block" cx="304" cy="40" r="22"/>` + Array.from({ length: marks }, (_, i) => { const a = i / marks * 2 * Math.PI - Math.PI / 2; return path(`M${f(304 + 9 * Math.cos(a))} ${f(40 + 9 * Math.sin(a))}L${f(304 + 18 * Math.cos(a))} ${f(40 + 18 * Math.sin(a))}`); }).join('') + text(304, 78, `Grade ${b.grade}`)
    + text(170, 200, v.spoiled ? 'the bolt stays stretched' : v.slides ? 'the plates slide' : 'the plates hold', 'hs-num big') + text(170, 26, b.ask ? 'clamp: ? lb' : `clamp: ${comma(round(v.clamp))} lb`, 'hs-num');
}

/* ---- a drawing of a plate, and a caliper on the real one ---- */
/** t gives the words for each size. The hole is drawn in all three views. */
function plate(t, at = '') {
  const x = 46, y = 92, w = 150, h = 78, hx = x + 50, hy = y + 39, on = k => (at === k ? 'hs-num big' : 'hs-num');
  const hidden = d => path(d, 'me-hidden'), mid = d => path(d, 'me-center');
  const label = (k, svg) => (at === k ? svg.replace('hs-num', on(k)) : svg);
  return box(x, y, w, h, 'me-edge', 0) + `<circle class="me-edge" cx="${hx}" cy="${hy}" r="13"/>` + mid(`M${hx - 20} ${hy}H${hx + 20}M${hx} ${hy - 20}V${hy + 20}`)
    + box(x, 34, w, 20, 'me-edge', 0) + hidden(`M${hx - 13} 34V54M${hx + 13} 34V54`) + mid(`M${hx} 28V60`)
    + box(284, y, 20, h, 'me-edge', 0) + hidden(`M284 ${hy - 13}H304M284 ${hy + 13}H304`) + mid(`M278 ${hy}H310`)
    + label('width', size(x, 214, x + w, 214, t.width, 0, 14)) + path(`M${x} 174V218M${x + w} 174V218M${hx} 156V196`, 'me-dim') + label('place', size(x, 190, hx, 190, t.place, 52, 5)) + label('hole', path(`M${hx + 7} ${hy - 11}L${hx + 26} 76H${hx + 34}`, 'me-dim') + text(hx + 38, 80, t.hole, 'hs-num', 'start')) + label('thick', path('M284 88V72M304 88V72M268 78H283M320 78H305M283 78l-6 -3m6 3l-6 3M305 78l6 -3m-6 3l6 3', 'me-dim') + text(294, 62, t.thick, 'hs-num'))
    + text(x + w / 2, 24, 'top view') + text(x + w - 4, y + h - 6, 'front view', 'small', 'end') + text(294, y + h + 16, 'right side view') + box(192, 226, 144, 38, 'me-edge', 0) + text(198, 242, 'PLATE, all sizes in mm', 'me-tiny', 'start') + text(198, 257, t.block, 'me-tiny', 'start');
}
const TEXT = { width: '60 ± 0.3', hole: '⌀8 +0.2 / −0', thick: '5 ± 0.1', place: '20', block: '± 0.2 unless noted' };
export const gaugeArt = p => plate(TEXT, p.at) + (p.at ? box(8, 238, 176, 44, 'sc-screen') + text(16, 254, SIZES[p.at][0], 'small', 'start') + text(174, 272, `${p.sizes[p.at].toFixed(2)} mm`, 'sc-text', 'end') : '');

export function mechFigures({ svg }) {
  /** One small free-body diagram. forces: [dx, dy, label, x, y of the label, and where it starts]. */
  const cell = (k, col, row, forces, tilt = 0) => { const cx = 57 + col * 113, cy = 62 + row * 128; return `<rect class="me-cell" x="${cx - 54}" y="${cy - 58}" width="108" height="122" rx="6"/>` + text(cx - 48, cy - 42, k, 'lbl', 'start') + `<rect class="hs-block" x="${cx - 11}" y="${cy - 11}" width="22" height="22" transform="rotate(${tilt} ${cx} ${cy})"/>` + forces.map(([sx, sy, dx, dy, name, lx, ly, a = 'middle']) => arrow(cx + sx, cy + sy, dx, dy, name === 'weight' ? 'load' : '') + text(cx + lx, cy + ly, name, 'me-tiny', a)).join(''); };
  const W = [0, 11, 0, 32, 'weight', 5, 54, 'start'], N = [0, -11, 0, -30, 'floor', 5, -34, 'start'], L = [-11, 7, -28, 0, 'friction', -32, 24], Rt = name => [11, 0, 30, 0, name, 31, -8];
  const GATE = {
    A: [[W, N, Rt('rope'), L], 0, 'weight down, push of the floor up, pull of the rope to the right, friction to the left'],
    B: [[[-5, 11, 0, 24, 'weight', -10, 46, 'end'], [6, 11, 0, 24, 'top box', 10, 46, 'start'], [0, -11, 0, -36, 'floor', 5, -38, 'start']], 0, 'weight down, push of a box on top down, push of the floor up'],
    C: [[W, N], 0, 'weight down, push of the floor up'],
    D: [[W, N, Rt('motion'), L], 0, 'weight down, push of the floor up, a force of motion to the right, friction to the left'],
    E: [[W, N, L], 0, 'weight down, push of the floor up, friction to the left'],
    F: [[W, [0, -11, 0, -30, 'rope', 5, -34, 'start']], 0, 'weight down, pull of the rope up'],
    G: [[W, [-6, -10, -17, -29, 'ramp', -14, -32, 'start']], -30, 'weight down, push of the ramp at a right angle to it'],
    H: [[W, [-6, -10, -17, -29, 'ramp', -14, -32, 'start'], [10, -6, 25, -14, 'friction', 33, 4]], -30, 'weight down, push of the ramp at a right angle to it, friction up along the ramp'],
    I: [[W], 0, 'weight down, and nothing else'],
  };
  const TABLE = [['', 'Density', 'Stiffness', 'Yields at', 'In a fall'], ['P', '7.8', '210', '200', 'bends'], ['Q', '2.7', '70', '500', 'bends'], ['R', '0.95', '0.7', '25', 'bends'], ['S', '2.5', '65', 'never*', 'shatters'], ['T', '0.9', '0.002', 'never*', 'bounces']];
  const head = (k, cx, n) => { const hex = Array.from({ length: 6 }, (_, i) => `${f(cx + 42 * Math.cos(i * Math.PI / 3))} ${f(62 + 42 * Math.sin(i * Math.PI / 3))}`).join('L'); return `<path class="hs-block" d="M${hex}Z"/>` + Array.from({ length: n }, (_, i) => { const a = i / n * 2 * Math.PI - Math.PI / 2; return path(`M${f(cx + 16 * Math.cos(a))} ${f(62 + 16 * Math.sin(a))}L${f(cx + 31 * Math.cos(a))} ${f(62 + 31 * Math.sin(a))}`); }).join('') + text(cx, 124, k, 'lbl'); };
  const FIG = {
    'mech-weight': { cap: 'The same 5 kg box on the same spring scale, on the Earth and on the Moon.', list: ['On the Earth, the scale shows 49 N.', 'On the Moon, it shows 8 N.', 'The box holds 5 kg of material in both places.'],
      body: () => [340, 216, `<g transform="translate(-90 0)">${scaleArt(makeScale(), 170).replace(/^<circle[^>]*>/, '')}</g><g transform="translate(70 0)">${scaleArt(makeScale({ place: 'moon' }), 170).replace(/^<path[^>]*>/, '')}</g>` + path('M165 14V170', 'w faint') + text(80, 210, 'on the Earth', 'lbl') + text(240, 210, 'on the Moon', 'lbl')] },
    'mech-fbd': { cap: 'A shop sign, first in its scene and then alone, with every force on it.', list: ['The scene: a sign hangs from two chains under a wall bracket.', 'The diagram: a box with three arrows. The weight points down from the middle. The pulls of the two chains point up from the two ends.'],
      body: () => [340, 200, path('M20 30H146M44 30V90M122 30V90') + box(32, 90, 102, 40) + text(83, 115, 'OPEN', 'lbl') + path('M168 16V186', 'w faint') + box(204, 90, 102, 40) + arrow(216, 90, 0, -50) + arrow(294, 90, 0, -50) + arrow(255, 130, 0, 50, 'load') + text(216, 32, 'chain') + text(294, 32, 'chain') + text(265, 176, 'weight', 'small', 'start') + text(83, 160, 'the scene') + text(255, 14, 'the sign, alone')] },
    'mech-moments': { cap: 'A bar on one pivot. The larger force sits nearer, and the two turning effects are equal.', list: ['Left: 40 N, at 0.3 m from the pivot. That makes 12 N·m counterclockwise.', 'Right: 20 N, at 0.6 m from the pivot. That makes 12 N·m clockwise.', 'The pivot pushes up with 60 N.'],
      body: () => [340, 170, beamArt({ mode: 'forces', left: 40, leftArm: 0.3, right: 20, rightArm: 0.6 })] },
    'mech-machines': { cap: 'A pulley that moves with its load, and two gears.', list: ['Pulley: one end of the rope is fixed to the ceiling. The rope runs down around the moving pulley and up again to the hand. Two rope parts hold the load of 90 lb, so the hand pulls with 45 lb.', 'Gears: a driver with 20 teeth meets a driven gear with 50 teeth. They turn in opposite directions, and the large one turns more slowly.'],
      body: () => [340, 220, path('M20 24H140') + path('M56 24V110A20 20 0 0 0 96 110V52', 'cc-coax') + '<circle class="hs-block" cx="76" cy="110" r="17"/>' + path('M76 110V146') + box(44, 146, 64, 34) + text(76, 168, '90 lb', 'hs-num') + arrow(96, 58, 0, -24) + text(106, 48, '45 lb', 'hs-num', 'start') + text(76, 204, 'moving pulley', 'lbl') + gear(188, 118, 20, 24) + gear(276, 118, 50, 61) + spin(188, 82, 11, 1) + spin(276, 46, 11, -1) + text(188, 160, '20 teeth') + text(276, 146, '50 teeth') + text(244, 204, 'gears', 'lbl')] },
    'mech-curve': { cap: 'Stress and strain of a ductile metal. Up to the yield point the line is straight, and the bar springs back.', list: ['The line starts at zero and climbs straight and steep. This is the elastic part, and its slope is E.', 'At the yield strength it bends over. From here on, part of the stretch stays.', 'It rises slowly to its highest point, the tensile strength.', 'Then it falls, and the bar breaks.'],
      body: () => [340, 220, path('M44 20V186H326', 'me-dim') + text(52, 26, 'stress', 'small', 'start') + text(326, 204, 'strain', 'small', 'end') + path('M44 186L84 92Q92 84 116 82C170 74 190 44 236 44C268 44 288 58 300 76', 'me-curve') + path('M296 72l8 8m0 -8l-8 8', 'bad') + path('M44 90H140', 'me-limit') + path('M44 44H236', 'me-limit') + text(128, 106, 'yield strength', 'lbl', 'start') + text(164, 38, 'tensile strength', 'lbl') + text(92, 152, 'elastic:', 'small', 'start') + text(92, 167, 'springs back', 'small', 'start') + text(210, 130, 'plastic: some stretch stays', 'small') + text(306, 96, 'breaks', 'small')] },
    'mech-materials': { cap: 'Five materials, by weight and by stiffness. Each bar compares a material with steel.', list: Object.values(MATERIALS).filter(m => !/Stainless/.test(m.name)).map(m => `${m.name}: density ${m.density} g/cm³, stiffness ${m.stiff} GPa.`),
      body: () => [340, 218, text(100, 16, 'density, g/cm³', 'small', 'start') + text(226, 16, 'stiffness, GPa', 'small', 'start') + Object.values(MATERIALS).filter(m => !/Stainless/.test(m.name)).map((m, i) => { const y = 28 + i * 38; return text(8, y + 16, m.name.replace('Strong a', 'A').replace(' wood', ''), 'lbl', 'start') + `<rect class="me-fill" x="100" y="${y + 4}" width="${f(m.density / 7.8 * 70)}" height="15" rx="3"/>` + text(104 + m.density / 7.8 * 70, y + 16, m.density, 'hs-num', 'start') + `<rect class="me-fill two" x="226" y="${y + 4}" width="${f(Math.max(1.5, m.stiff / 210 * 74))}" height="15" rx="3"/>` + text(230 + m.stiff / 210 * 74, y + 16, m.stiff, 'hs-num', 'start'); }).join('')] },
    'mech-bolt': { cap: 'A tight bolt, cut open. It is stretched a little, and its pull squeezes the two plates together.', list: ['A bolt goes through two plates, with its head on top and a nut below.', 'The head presses down on the plates, and the nut presses up. That is the clamp force.', 'A push from the side does not move the plates, because friction holds them.'],
      body: () => [340, 210, boltArt(makeBolt({ torque: 75 })).replace(/<text[^>]*>clamp:[^<]*<\/text>/, text(170, 26, 'clamp force', 'lbl')) + text(284, 100, 'plate 1', 'small', 'start') + text(284, 127, 'plate 2', 'small', 'start')] },
    'mech-drawing': { cap: 'A plate with one hole, in three views. The views line up with each other.', list: ['Front view, below on the left: a rectangle with a circle in it. Two thin lines of long and short dashes cross at its center.', 'Top view, straight above it: a flat strip. Two dashed lines show the hidden sides of the hole.', 'Right side view, straight to the right: a narrow strip, also with two dashed lines.', 'Sizes: width 60 ± 0.3, thickness 5 ± 0.1, hole ⌀8 +0.2 / −0, and 20 from the left edge to the center of the hole.', 'Title block: all sizes in mm, ± 0.2 unless noted.'],
      body: () => [340, 270, plate(TEXT)] },
    'gate-fbd': { cap: 'Nine free-body diagrams. Each square is an object, and each arrow is labeled with its cause.', list: Object.entries(GATE).map(([k, g]) => `${k}: ${g[2]}.`), body: () => [340, 388, Object.entries(GATE).map(([k, [forces, tilt]], i) => cell(k, i % 3, Math.floor(i / 3), forces, tilt)).join('')] },
    'gate-beam': { cap: 'Two light bars, both level and still.', list: ['Bar 1: one pivot. A force of 30 N presses down 0.4 m to the left of it. The force F presses down 0.6 m to the right of it.', 'Bar 2: 2.0 m long, with a support at each end. A load of 120 N presses down 0.5 m from the left support.'],
      body: () => { const X = 40; return [340, 350, text(16, 16, 'Bar 1', 'lbl', 'start') + beamArt({ mode: 'forces', left: 30, leftArm: 0.4, rightArm: 0.6, ask: true }).replace('? N', 'F') + `<g transform="translate(0 176)">` + text(16, 16, 'Bar 2', 'lbl', 'start') + box(34, 72, 272, 8, 'hs-block', 2) + pivot(X, 80) + pivot(300, 80) + arrow(105, 26, 0, 44, 'load') + text(105, 18, '120 N', 'hs-num') + size(X, 118, 105, 118, '0.5 m', 0, 16) + size(X, 148, 300, 148, '2.0 m', 0, 16) + '</g>']; } },
    'gate-materials': { cap: 'Five materials without their names. Density is in g/cm³, stiffness in GPa and yield strength in MPa. *S breaks at about 35 MPa without bending first. T stretches to several times its length and springs back.', list: TABLE.slice(1).map(r => `${r[0]}: density ${r[1]} g/cm³, stiffness ${r[2]} GPa, ${r[3] === 'never*' ? (r[0] === 'S' ? 'breaks at about 35 MPa without bending first' : 'stretches to several times its length and springs back') : `yields at ${r[3]} MPa`}, ${r[4]} in a fall.`),
      body: () => [340, 214, TABLE.map((r, i) => (i ? path(`M8 ${i * 34 - 6}H332`, 'w faint') : '') + r.map((c, k) => text([20, 78, 150, 222, 296][k], 18 + i * 34, c, i ? (k ? 'hs-num' : 'lbl') : 'small')).join('')).join('')] },
    'gate-heads': { cap: 'Three bolt heads, seen from above.', list: ['A: no lines.', 'B: three lines, evenly spaced.', 'C: six lines, evenly spaced.'], body: () => [340, 134, head('A', 60, 0) + head('B', 170, 3) + head('C', 280, 6)] },
    'gate-drawing': { cap: 'A plate with one hole, in three views.', list: ['Width: 80 ± 0.5.', 'Hole: ⌀10 +0.2 / −0.', 'Thickness: 6 ± 0.1.', 'From the left edge to the center of the hole: 25, with no tolerance beside it.', 'The top view and the right side view each have two dashed lines.', 'Title block: all sizes in mm, ± 0.3 unless noted.'], body: () => [340, 270, plate({ width: '80 ± 0.5', hole: '⌀10 +0.2 / −0', thick: '6 ± 0.1', place: '25', block: '± 0.3 unless noted' })] },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, g]) => { const alt = `${g.cap} The words under the drawing describe it in full.`; return [id, { cap: g.cap, alt, list: g.list, draw: () => { const [w, h, body] = g.body(); return svg(w, h, alt, body); } }]; }));
}
