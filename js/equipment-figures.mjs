/* Drawings for the second set of master electrician theory lessons. The pool is data, so the tests can work the gate
   answers out from the same numbers. figures.mjs passes its helpers in. */

/** Seen from above. ft is the distance from the inside wall, x and y the place in the drawing. */
export const POOL = [
  { id: 'A', name: 'receptacle', ft: 4, gfci: true, x: 60, y: 54 }, { id: 'B', name: 'receptacle', ft: 8, gfci: true, x: 170, y: 40 }, { id: 'C', name: 'receptacle', ft: 15, gfci: false, x: 286, y: 40 },
  { id: 'D', name: 'metal ladder', ft: 0, metal: true, bonded: false, x: 246, y: 142 }, { id: 'E', name: 'light switch', ft: 3, x: 300, y: 128 }, { id: 'F', name: 'pump', ft: 11, metal: true, bonded: true, gfci: false, x: 54, y: 268 },
  { id: 'G', name: 'metal fence post', ft: 9, metal: true, bonded: false, x: 170, y: 268 }, { id: 'H', name: 'metal fence post', ft: 3, metal: true, bonded: false, x: 286, y: 254 },
];
const how = p => [p.ft ? `${p.ft} ft away` : 'at the edge', p.gfci === undefined ? '' : p.gfci ? 'GFCI' : 'no GFCI', p.metal ? (p.bonded ? 'bonded' : 'not bonded') : ''].filter(Boolean);
export const SOLAR = { A: 'modules', B: 'shutdown', C: 'dc', D: 'inverter', E: 'ac', F: 'breaker', G: 'battery' };

const line = (d, on) => `<path class="${on ? 'hs-hot' : 'w'}" d="${d}"/>`;
/** The control circuit of a starter, from the fuse on the left down to the neutral. on says which contacts conduct, live which points have voltage. */
export function ladder(text, { on = { stop: true, overload: true, fuse: true, coil: true }, live = [], point = 0, labels = true } = {}) {
  const gap = (x, y, closed, name) => `<circle class="dot" cx="${x - 14}" cy="${y}" r="3"/><circle class="dot" cx="${x + 14}" cy="${y}" r="3"/><path class="w" d="M${x - 14} ${y}L${x + 14} ${closed ? y : y - 12}"/>` + (name ? text(x, y - 18, name, 'small') : '');
  const mark = (n, x, y) => `<circle class="hs-load${point === n ? ' on' : ''}" cx="${x}" cy="${y}" r="9"/>` + text(x, y + 4, n, 'small');
  const L = n => live[n];
  return text(14, 24, '120 V', 'small', 'start') + line('M14 60H40', true) + `<rect class="hs-block" x="40" y="51" width="34" height="18" rx="4"/>` + text(57, 40, 'fuse', 'small')
    + line('M74 60H126', L(1)) + gap(140, 60, on.stop, 'Stop') + line('M154 60H222', L(2)) + gap(236, 60, on.start, 'Start') + line('M250 60H316', L(3))
    + line('M190 60V112H222', L(2)) + gap(236, 112, on.seal, '') + text(236, 134, 'seal-in', 'small') + line('M250 112H284V60', L(3)) + line('M316 60V188H262', L(3))
    + `<circle class="hs-load${on.pulled ? ' on' : ''}" cx="244" cy="188" r="18"/>` + text(244, 193, 'M') + text(244, 222, 'coil', 'small') + line('M226 188H124', L(4)) + gap(110, 188, on.overload, 'overload') + line('M96 188H14') + text(14, 212, 'neutral', 'small', 'start')
    + (labels ? mark(1, 100, 84) + mark(2, 172, 84) + mark(3, 300, 84) + mark(4, 172, 212) : '');
}

export function equipmentFigures({ wire, text, svg }) {
  const box = (x, y, w, h, cls = 'hs-block') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="5"/>`, small = (x, y, s, anchor) => text(x, y, s, 'small', anchor);
  const ball = (x, y, s) => `<circle class="hs-block" cx="${x}" cy="${y}" r="12"/>` + text(x, y + 5, s, 'lbl');
  /* From the roof to the panel, either with names or with letters. */
  const solar = t => {
    const put = (k, x, y, at = 'middle') => (t ? t[k].map((s, i) => small(x, y + i * 13, s, at)).join('') : ball(x + (at === 'start' ? 12 : 0), y, k));
    return [340, 300, '<path class="w faint" d="M10 96L92 20H196L150 96"/>' + [0, 1, 2].map(i => `<path class="hs-block" d="M${52 + i * 34} 82l28 -44h28l-26 44z"/>`).join('') + put('A', t ? 252 : 236, t ? 48 : 56) + `<path class="hs-hot" d="M72 90V126"/>` + box(48, 116, 48, 20) + put('B', 112, t ? 130 : 126, 'start')
      + '<path class="hs-hot" d="M72 136V164"/>' + box(52, 164, 40, 40) + '<path class="w" d="M72 170V178L82 190M72 194V200"/>' + put('C', t ? 72 : 28, t ? 220 : 184) + '<path class="hs-hot" d="M92 184H124"/>' + box(124, 158, 56, 52) + '<path class="w" d="M132 174H148M132 179H148M156 194q4 -9 8 0t8 0"/>'
      + '<path class="hs-neutral" d="M180 184H206"/>' + box(206, 164, 34, 40) + '<path class="w" d="M223 170V178L233 190M223 194V200"/>' + put('E', 223, t ? 220 : 226) + '<path class="hs-neutral" d="M240 184H290"/>' + box(270, 96, 56, 122) + box(282, 106, 32, 16) + small(298, 88, 'main') + box(282, 176, 32, 16, 'hs-load on') + '<path class="w" d="M298 122V176"/>' + put('F', 298, t ? 236 : 238)
      + '<path class="hs-hot" d="M152 210V256"/>' + (t ? '<rect x="110" y="214" width="84" height="16" fill="var(--board-2)"/>' + put('D', 152, 226) : ball(152, 232, 'D')) + box(124, 256, 56, 28) + small(136, 275, '−') + small(168, 275, '+') + put('G', t ? 190 : 200, t ? 274 : 270, t ? 'start' : 'middle')];
  };
  const solarWords = names => [`${names[0]} on the roof, in the sun.`, `${names[1]} right below the roof, on the wires from it.`, `${names[2]} on the wall, with one switch.`, `${names[3]} after that switch. Wires marked with a straight line go in, and wires marked with a wave come out.`, `${names[4]} after that, with one switch.`, `${names[5]} at the bottom of the panel. The main breaker is at the top.`, `${names[6]}, marked plus and minus, joined to the box in the middle.`];
  const FIG = {
    'starter-ladder': { cap: 'The control circuit of a magnetic starter, at rest. The numbers are places where a voltage can be read.', list: ['From 120 V, the line goes through the fuse to point 1.', 'Then through Stop, which is closed, to point 2.', 'Then through Start, which is open, to point 3. The seal-in contact is beside Start and joins the same two points.', 'Then through the coil, marked M, to point 4.', 'Then through the overload contact, which is closed, to the neutral.'], body: () => [340, 234, ladder(text)] },
    'transfer': { cap: 'A transfer switch joins the house to one source or to the other. It cannot join both.', list: ['The street, with its transformer, comes to one input.', 'The generator comes to the other input.', 'One moving arm joins the house to one of them. Here it is on the side of the utility.'],
      body: () => [340, 184, box(8, 20, 88, 40) + small(52, 38, 'utility and') + small(52, 52, 'transformer') + box(8, 116, 88, 40) + small(52, 140, 'generator') + box(142, 14, 86, 148, 'hs-case') + small(185, 174, 'transfer switch') + wire('M96 40H164M96 136H164M208 88H262') + '<circle class="dot" cx="164" cy="40" r="4"/><circle class="dot" cx="164" cy="136" r="4"/><circle class="dot" cx="208" cy="88" r="4"/><path class="hs-hot" d="M208 88L166 43"/><path class="w faint" stroke-dasharray="4 4" d="M208 88L166 133"/>' + box(262, 64, 70, 48) + small(297, 92, 'house')] },
    'gate-pool': { cap: 'A pool from above. The distances are from its inside wall, and the drawing is not to scale. The dashed line is the bonding wire.', list: POOL.map(p => `${p.id}: ${p.name}, ${how(p).join(', ')}.`),
      body: () => [340, 326, '<rect x="100" y="112" width="140" height="84" rx="26" fill="#17455c" stroke="#7fb4cc" stroke-width="2"/>' + text(166, 158, 'water', 'small') + '<path class="hs-ground" stroke-dasharray="6 4" d="M92 124Q92 104 116 104H224Q250 104 250 128M250 156V180Q250 204 224 204H116Q92 204 92 180V124M92 190L62 238"/>' + small(170, 220, 'bonding wire')
        + '<path class="w" style="stroke-width:3" d="M232 132H244M232 144H244M234 126V152M242 126V152"/>' + POOL.map(p => (p.id === 'D' ? ball(286, 166, 'D') + small(294, 192, 'metal ladder') + small(294, 205, 'not bonded') : ball(p.x, p.y - (p.id === 'E' ? 26 : 14), p.id) + [p.name, ...how(p)].map((s, i) => small(p.x, p.y + (p.id === 'E' ? 0 : 12) + i * 13, s)).join(''))).join('')] },
    'end-of-line': { cap: 'A supervised circuit. The small current through the last resistor tells the panel that both wires are whole.', list: ['The panel sends 24 V out on two wires.', 'Two detectors sit across the wires. At rest they do not conduct.', 'The end-of-line resistor joins the two wires at the far end, so a small current always flows.'],
      body: () => [340, 150, box(8, 24, 62, 92) + small(39, 66, 'alarm') + small(39, 80, 'panel') + wire('M70 42H306V56M306 88V102H70') + [136, 220].map(x => `<circle class="hs-block" cx="${x}" cy="72" r="16"/>` + small(x, 76, 'S') + wire(`M${x} 42V56M${x} 88V102`)).join('') + small(178, 130, 'smoke detectors') + '<path class="w" d="M306 56l-7 3 14 5 -14 5 14 5 -14 5 7 4v5"/>' + small(290, 76, '4.7 kΩ', 'end') + small(334, 122, 'end of line', 'end') + small(178, 32, '5.1 mA, day and night')] },
    'solar-path': { cap: 'From the roof to the panel. DC wires are red, and AC wires are white.', list: solarWords(['The modules', 'The rapid shutdown device', 'The DC disconnect', 'The inverter', 'The AC disconnect', 'The solar breaker', 'The battery']),
      body: () => solar({ A: ['modules'], B: ['rapid shutdown'], C: ['DC switch'], D: ['inverter'], E: ['AC', 'switch'], F: ['solar breaker'], G: ['battery'] }) },
    'gate-solar': { cap: 'A solar system on a house. Each part has a letter.', list: solarWords(['A: flat panes', 'B: a small box', 'C: a box', 'D: a box', 'E: a box', 'F: a small part', 'G: a box']), body: () => solar(null) },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => {
    const alt = `${f.cap} The words under the drawing describe it in full.`;
    return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }];
  }));
}
