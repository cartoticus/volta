/* Drawings for the soldering and repair lessons. The joints come from solder-art.mjs, so the lesson, the gate and
   the lab all draw them alike. figures.mjs passes its drawing helpers in. */
import { SOUND, NO_PAD, NO_LEG, LITTLE, MUCH, MOVED, BRIDGE, LIFTED } from './solder.mjs';
import { jointArt } from './solder-art.mjs';

/** The joints in the gate, in order. dull is the look of lead-free solder. */
export const GATE_JOINTS = [
  ['A', NO_LEG, 'The solder lies in a ring on the pad. There is a dark gap all around the leg.'],
  ['B', SOUND, 'The solder is shiny. It curves from the edge of the pad up to the leg and touches both all the way around.'],
  ['C', LIFTED, 'The solder curves smoothly to the leg, but one side of the copper pad stands up off the board.'],
  ['D', MUCH, 'The solder is a fat ball that swells out past the pad. The leg cannot be seen inside it.'],
  ['E', SOUND, 'Lead-free solder. Its surface is even but dull. It curves from the edge of the pad up to the leg and touches both all the way around.', { dull: true }],
  ['F', BRIDGE, 'Two legs, each in its own pad. The solder runs from one to the other without a break.'],
  ['G', MOVED, 'The solder reaches the pad and the leg. Its surface is rough and grainy, with fine cracks.'],
  ['H', NO_PAD, 'The solder grips the leg in a ball. Under the ball there is a gap, and the copper pad is bare.'],
];
const SHOWN = [
  [SOUND, 'Shiny or dull, it curves smoothly from the edge of the pad up to the leg, like the foot of a hill.'],
  [LITTLE, 'A thin smear on one side of the leg. Part of the hole is still open.'],
  [MUCH, 'A fat ball. It hides the leg, so you cannot see whether it holds the leg or the pad.'],
  [NO_PAD, 'The solder holds the leg but sits above the pad, with a gap under it.'],
  [NO_LEG, 'The solder holds the pad but stops short of the leg, with a gap around it.'],
  [MOVED, 'Rough, grainy or cracked, because the leg moved before the solder was solid.'],
  [BRIDGE, 'Solder joins two pads that should be separate.'],
  [LIFTED, 'The copper pad has come away from the board.'],
];

export function repairFigures({ wire, text, put, spot, svg }) {
  const grid = (items, label) => [340, items.length / 2 * 128 + 6, items.map(([name, kind, , opts], i) => {
    const x = 85 + (i % 2) * 170, y = 78 + Math.floor(i / 2) * 128;
    return `<g transform="translate(${x} ${y})">${jointArt(kind, opts)}</g>${label(name, x, y)}`;
  }).join('')];
  const FIG = {
    'joint-parts': { cap: 'A sound joint, cut through the middle. The solder grips both the pad and the leg.',
      list: ['The board has a hole through it, with a ring of copper around the hole. That ring is the pad.', 'The leg of the part comes up through the hole.', 'The solder curves from the edge of the pad up to the leg, steep at the leg and flat at the pad.'],
      body: () => [340, 190, `<g transform="translate(150 118) scale(1.9)">${jointArt(SOUND)}</g>` + text(196, 38, 'leg', 'lbl', 'start') + text(208, 82, 'solder', 'lbl', 'start') + text(262, 116, 'copper pad', 'lbl', 'start') + text(262, 150, 'board', 'lbl', 'start') + '<path class="w faint" d="M192 34H161M204 78L176 92M258 113L206 122"/>'] },
    'joint-kinds': { cap: 'One sound joint and seven bad ones, cut through the middle.', list: SHOWN.map(([k, words]) => `${k}: ${words}`),
      body: () => grid(SHOWN.map(([k]) => [k, k]), (name, x, y) => text(x, y + 49, name, 'lbl')) },
    'gate-joints': { cap: 'Eight joints, cut through the middle. Joint E was made with lead-free solder.', list: GATE_JOINTS.map(([id, , words]) => `Joint ${id}: ${words}`),
      body: () => grid(GATE_JOINTS, (name, x, y) => text(x - 62, y - 48, name, 'tag')) },
    braid: { cap: 'Copper braid soaks up melted solder. The iron goes on top, so its heat passes through the braid.',
      list: ['The braid lies on the joint.', 'The tip of the iron presses on the braid.', 'Melted solder runs up into the braid, which turns from copper to silver as it fills.'],
      body: () => [340, 180, `<g transform="translate(140 122) scale(1.5)">${jointArt(LITTLE)}</g><path class="sj-braid" d="M30 104H196"/><path class="sj-braid full" d="M112 104H168"/><g class="sj-iron" transform="translate(150 98) scale(1.5)"><path class="tip" d="M0 0L16 -24L24 -18Z"/><path class="rod" d="M16 -24L24 -18L48 -50L40 -56Z"/></g>`
        + text(62, 90, 'braid', 'lbl') + text(224, 60, 'iron', 'lbl', 'start') + text(240, 128, 'pad', 'lbl', 'start') + '<path class="w faint" d="M236 124H186"/>'] },
    'second-path': { cap: 'Measured in place, the meter sees two paths. Lift one leg, and only R1 is left.',
      list: ['Left: a meter on ohms across R1, 1 kΩ. R2 and R3 are in series beside it, 4.4 kΩ together. The meter reads 815 Ω.', 'Right: the same circuit with the lower leg of R1 lifted off its pad. The meter is on the two legs of R1 and reads 1 kΩ.'],
      body: () => {
        const side = (x, lifted) => wire(`M${x} 60V50H${x + 70}V60M${x + 70} 120V130M${x + 70} 190V210H${x}${lifted ? 'V196' : 'V150'}`) + (lifted ? wire(`M${x} 150V162L${x + 9} 176`) : '') + put('resistor', x, 120, 90) + wire(`M${x} 60V90`) + put('resistor', x + 70, 90, 90) + put('resistor', x + 70, 160, 90)
          + wire(`M${x} 74H${x - 32}V104M${x - 32} 134V${lifted ? 158 : 166}H${x}`).replace('class="w"', 'class="probe"') + `<circle class="meter" cx="${x - 32}" cy="119" r="15"/>` + text(x - 32, 124, 'Ω', 'mt') + text(x + 12, 124, 'R1', 'lbl', 'start') + text(x + 82, 94, 'R2', 'lbl', 'start') + text(x + 82, 164, 'R3', 'lbl', 'start');
        return [340, 250, side(52, false) + side(222, true) + text(80, 26, 'IN PLACE', 'tag') + text(250, 26, 'ONE LEG LIFTED', 'tag') + text(80, 238, 'reads 815 Ω', 'lbl') + text(250, 238, 'reads 1 kΩ', 'lbl')];
      } },
    'board-path': { cap: 'A flashlight that will not light, with each voltage measured from battery minus.',
      list: ['9 V battery plus goes to fuse F1. After the fuse: 9 V.', 'Then switch S1, which is closed. After the switch: 9 V.', 'Then a copper track. At its far end: 0 V.', 'Then resistor R1 and LED D1, both at 0 V, and back to battery minus.'],
      body: () => [340, 200, wire('M44 70V44H62M122 44H138M198 44H214M300 44H312V66M312 126V160H232M172 160H44V130') + '<path class="sj-track" d="M214 44H300"/>' + put('battery', 44, 100, 90) + put('fuse', 92, 44) + put('switchClosed', 168, 44) + put('resistor', 312, 96, 90) + put('led', 202, 160).replace('rotate(0)', 'rotate(180)')
        + spot(130, 44) + spot(206, 44) + spot(306, 44) + text(26, 88, '+', 'lbl') + text(70, 106, '9 V', 'lbl', 'start') + text(92, 72, 'F1', 'lbl') + text(168, 72, 'S1', 'lbl') + text(256, 70, 'track', 'lbl') + text(294, 100, 'R1', 'lbl', 'end') + text(202, 194, 'D1', 'lbl') + text(130, 26, '9 V', 'tag') + text(206, 26, '9 V', 'tag') + text(306, 26, '0 V', 'tag')] },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => {
    const alt = `${f.cap} The words under the drawing describe it in full.`;
    return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }];
  }));
}
