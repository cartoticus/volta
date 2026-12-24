/* Drawings for the circuit-building lessons. The breadboards are drawn from a real board (breadboard.mjs),
   so a test can check what each picture joins. figures.mjs passes its drawing helpers in. */
import { makeBread } from './breadboard.mjs';
import { WIDTH, HEIGHT, boardArt, contentsArt } from './bread-art.mjs';

const R = (id, ohms) => ({ id, type: 'resistor', ohms }), LED = { id: 'D1', type: 'led' };
/** The boards in the pictures. */
export const PICTURED = {
  'bread-example': () => makeBread({ parts: [R('R1', 470), LED], legs: { 'R1.a': 'd2', 'R1.b': 'd6', 'D1.a': 'c6', 'D1.b': 'c9' }, jumpers: ['+1 b2', 'a9 -10'], closed: true }),
  'gate-bread': () => makeBread({ parts: [R('R1', 470), LED], legs: { 'R1.a': 'c3', 'R1.b': 'c8', 'D1.a': 'd8', 'D1.b': 'd11' }, jumpers: ['+2 a3', 'h11 -14'], closed: true }),
  'build-board': () => makeBread({ parts: [{ id: 'S2', type: 'button' }, R('R1', 1000), LED], legs: { 'S2.a': 'c2', 'S2.b': 'c5', 'R1.a': 'd5', 'R1.b': 'd9', 'D1.a': 'c9', 'D1.b': 'c12' }, jumpers: ['+1 a2', 'a12 -13'] }),
};
/* Where the jumpers' names go, for a picture that refers to them. */
const NAMED = { 'gate-bread': [[49, 1], [-30, 20]] };

export function buildFigures({ wire, text, put, spot, svg }) {
  const board = (id, more = '') => () => [WIDTH, HEIGHT, boardArt() + contentsArt(PICTURED[id](), { names: NAMED[id] }) + more];
  const rails = (y, bottom) => wire(`M40 ${y}H300M40 ${bottom}H300`) + text(22, y + 5, '+', 'lbl') + text(22, bottom + 5, '−', 'lbl') + text(318, y + 5, '9 V', 'small');
  const curve = (f, h) => 'M' + Array.from({ length: 61 }, (_, i) => `${(46 + i * 4.4).toFixed(1)} ${(h - 130 * f(i / 12)).toFixed(1)}`).join('L');
  const FIG = {
    breadboard: { cap: 'The metal strips under the holes, shaded. Holes on one strip are joined.',
      list: ['Rows are numbered 1 to 14. In each row, holes a to e are one strip, and holes f to j are another.', 'The gap down the middle separates the two halves.', 'The + rail is one long strip down the left edge. The − rail is another beside it.', 'Nothing joins one row to the next, or a rail to a row.'],
      body: () => [WIDTH, HEIGHT, boardArt({ strips: true })] },
    'bread-example': { cap: 'A finished loop. The battery pack is on the rails.',
      list: ['A jumper from + rail hole 1 to b2.', 'Resistor R1 from d2 to d6.', 'LED D1 with its anode, marked +, in c6 and its cathode in c9.', 'A jumper from a9 to − rail hole 10.'], body: board('bread-example') },
    'gate-bread': { cap: 'The battery pack is on the rails and switched on, but the LED is dark.',
      list: ['Jumper J1 from + rail hole 2 to a3.', 'Resistor R1 from c3 to c8.', 'LED D1 with its anode, marked +, in d8 and its cathode in d11.', 'Jumper J2 from h11 to − rail hole 14.'], body: board('gate-bread') },
    'charge-curve': { cap: 'A capacitor charging through a resistor. One step across is one time constant, R × C.',
      list: ['The capacitor voltage starts at 0. It reaches 63% of the supply after 1 time constant, 86% after 2, 95% after 3, 98% after 4 and over 99% after 5.', 'The current starts at its highest and falls. It is down to 37% after 1 time constant, and almost nothing after 5.'],
      body: () => [340, 240, `<path class="w faint" d="M46 40V180H318M46 50H310"/>` + [1, 2, 3, 4, 5].map(i => `<path class="w faint" d="M${46 + i * 52.8} 180V186"/>` + text(46 + i * 52.8, 201, i, 'small')).join('')
        + `<path class="w" d="${curve(t => 1 - Math.exp(-t), 180)}"/><path class="flow" d="${curve(t => Math.exp(-t), 180)}"/>` + spot(98.8, 180 - 130 * 0.632) + text(110, 112, '63%', 'lbl', 'start') + text(250, 42, 'supply voltage', 'small') + text(186, 80, 'voltage', 'lbl', 'start') + text(186, 158, 'current', 'tag', 'start') + text(180, 224, 'time constants', 'small')] },
    'led-legs': { cap: 'Telling the ends apart. Current goes in at the anode and out at the cathode.',
      list: ['LED: the longer leg is the anode. The cathode has the shorter leg and the flat side of the rim.', 'Diode: the band marks the cathode.', 'Symbol: the triangle points from the anode to the bar, which is the cathode.'],
      body: () => [340, 220, `<path class="bb-led" d="M52 90V58A32 32 0 0 1 116 58V90Z"/><path class="bb-led" d="M44 90H116V102H44Z"/><path class="bb-leg" d="M70 102V190M98 102V166"/><path class="w" d="M116 44V102"/>` + text(60, 206, 'anode', 'lbl') + text(118, 184, 'cathode', 'lbl') + text(126, 70, 'flat side', 'small', 'start')
        + '<path class="bb-leg" d="M196 58H324"/><rect class="bb-black" x="232" y="46" width="56" height="24" rx="4"/><rect x="272" y="46" width="8" height="24" fill="#c3c8cc"/>' + text(208, 40, 'anode', 'lbl') + text(306, 40, 'cathode', 'lbl') + text(276, 90, 'band', 'small')
        + put('led', 260, 150) + text(214, 186, 'anode', 'lbl') + text(306, 186, 'cathode', 'lbl')] },
    'led-drop': { cap: 'The LED keeps its forward voltage. The resistor takes the rest and sets the current.',
      list: ['A 6 V battery, resistor R1 and an LED in one loop.', 'The LED drops 1.8 V.', 'R1 drops the other 4.2 V.'],
      body: () => [340, 200, wire('M50 70V40H90M150 40H210M270 40H300V165H50V130') + put('battery', 50, 100, 90) + put('resistor', 120, 40) + put('led', 240, 40) + text(26, 84, '+', 'lbl') + text(76, 106, '6 V', 'lbl', 'start') + text(120, 22, 'R1', 'lbl') + text(120, 70, '4.2 V', 'lbl') + text(236, 70, '1.8 V', 'lbl') + text(175, 188, 'the same current everywhere', 'small')] },
    'transistor-switch': { cap: 'An NPN transistor as a switch. The small base current controls the large collector current.',
      list: ['The lamp goes from battery plus to the collector.', 'The emitter goes to battery minus.', 'The input goes through a base resistor to the base.', 'The input\'s own minus is joined to battery minus.'],
      body: () => [340, 262, rails(24, 236) + wire('M230 24V50M230 110V131M230 179V236M160 155H191M100 155H64') + put('lamp', 230, 80, 90) + put('resistor', 130, 155) + put('transistor', 221, 155) + spot(230, 24) + spot(230, 236)
        + '<circle class="w" cx="60" cy="155" r="4"/>' + text(60, 140, 'input', 'lbl') + text(130, 137, 'base resistor', 'small') + text(254, 85, 'load', 'lbl', 'start') + text(180, 176, 'base', 'small') + text(242, 134, 'collector', 'small', 'start') + text(242, 186, 'emitter', 'small', 'start')
        + '<path class="flowhead" d="M230 218L224.5 207H235.5Z"/><path class="flowhead" d="M92 155L82 150V160Z"/>' + text(242, 217, 'large current', 'small', 'start') + text(92, 178, 'small current', 'small')] },
    'gate-transistor': { cap: 'The normal circuit. X is the input.',
      list: ['Battery plus feeds R2, 470 Ω, then LED D1, anode first, then the collector of Q1, an NPN transistor.', 'The emitter of Q1 goes to battery minus.', 'Input X goes through R1, 10 kΩ, to the base of Q1.'],
      body: () => [340, 280, rails(24, 256) + wire('M230 24V28M230 88V95M230 155V158M230 206V256M160 182H191M100 182H64') + put('resistor', 230, 58, 90) + put('led', 230, 125, 90) + put('resistor', 130, 182) + put('transistor', 221, 182) + spot(230, 24) + spot(230, 256)
        + '<circle class="w" cx="60" cy="182" r="4"/>' + text(60, 168, 'X', 'tag') + text(130, 164, 'R1', 'lbl') + text(130, 206, '10 kΩ', 'small') + text(248, 56, 'R2', 'lbl', 'start') + text(248, 72, '470 Ω', 'small', 'start') + text(264, 130, 'D1', 'lbl', 'start') + text(248, 187, 'Q1', 'lbl', 'start')] },
    'build-diagram': { cap: 'The diagram, with each joint lettered.',
      list: ['Joint A: battery plus and one side of button S2.', 'Joint B: the other side of S2 and one end of R1, 1 kΩ.', 'Joint C: the other end of R1 and the anode of LED D1.', 'Joint D: the cathode of D1 and battery minus.'],
      body: () => [340, 190, wire('M40 65V40H70M130 40H140M200 40H215M275 40H305V155H40V125') + put('battery', 40, 95, 90) + put('button', 100, 40) + put('resistor', 170, 40) + put('led', 245, 40) + spot(40, 40) + spot(135, 40) + spot(207, 40) + spot(305, 40)
        + text(26, 32, 'A', 'tag') + text(135, 28, 'B', 'tag') + text(207, 28, 'C', 'tag') + text(319, 34, 'D', 'tag') + text(100, 66, 'S2', 'lbl') + text(170, 66, 'R1', 'lbl') + text(170, 82, '1 kΩ', 'small') + text(240, 66, 'D1', 'lbl') + text(64, 101, '9 V', 'lbl', 'start') + text(18, 82, '+', 'lbl')] },
    'build-board': { cap: 'The same circuit on a breadboard, with a row for each joint.',
      list: ['A jumper from + rail hole 1 to a2. Row 2 is joint A.', 'Button S2 from c2 to c5. Row 5 is joint B.', 'Resistor R1 from d5 to d9. Row 9 is joint C.', 'LED D1 with its anode, marked +, in c9 and its cathode in c12. Row 12 is joint D.', 'A jumper from a12 to − rail hole 13.'], body: board('build-board') },
    'lab-build': { cap: 'Build this. The battery pack is already on the rails, switched off.',
      list: ['Battery plus goes to one side of button S2 and to one end of R2, 470 Ω.', 'The other side of S2 goes to one end of R1, 10 kΩ.', 'The other end of R1 goes to the base of Q1.', 'The other end of R2 goes to the anode of LED D1.', 'The cathode of D1 goes to the collector of Q1.', 'The emitter of Q1 goes to battery minus.'],
      body: () => [340, 262, rails(24, 236) + wire('M90 24V28M90 88V95M90 155V182H191M230 24V28M230 88V95M230 155V158M230 206V236') + put('button', 90, 58, 90) + put('resistor', 90, 125, 90) + put('resistor', 230, 58, 90) + put('led', 230, 125, 90) + put('transistor', 221, 182)
        + spot(90, 24) + spot(230, 24) + spot(230, 236) + text(72, 63, 'S2', 'lbl', 'end') + text(72, 122, 'R1', 'lbl', 'end') + text(72, 138, '10 kΩ', 'small', 'end') + text(248, 56, 'R2', 'lbl', 'start') + text(248, 72, '470 Ω', 'small', 'start') + text(264, 130, 'D1', 'lbl', 'start') + text(248, 187, 'Q1', 'lbl', 'start')] },
    'gate-build': { cap: 'Build this. The battery pack is already on the rails, switched off.',
      list: ['Battery plus goes to one end of R1, 10 kΩ, and to one end of R2, 470 Ω.', 'The other end of R1 goes to the base of Q1 and to one side of button S2.', 'The other end of R2 goes to the anode of LED D1.', 'The cathode of D1 goes to the collector of Q1.', 'The emitter of Q1 and the other side of S2 go to battery minus.'],
      body: () => [340, 296, rails(24, 270) + wire('M100 24V45M100 105V200M100 260V270M100 177H191M230 24V28M230 88V90M230 150V153M230 201V270') + put('resistor', 100, 75, 90) + put('button', 100, 230, 90) + put('resistor', 230, 58, 90) + put('led', 230, 120, 90) + put('transistor', 221, 177)
        + spot(100, 24) + spot(230, 24) + spot(100, 177) + spot(100, 270) + spot(230, 270) + text(82, 72, 'R1', 'lbl', 'end') + text(82, 88, '10 kΩ', 'small', 'end') + text(82, 235, 'S2', 'lbl', 'end') + text(248, 56, 'R2', 'lbl', 'start') + text(248, 72, '470 Ω', 'small', 'start') + text(264, 125, 'D1', 'lbl', 'start') + text(248, 182, 'Q1', 'lbl', 'start')] },
  };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => {
    const alt = `${f.cap} The words under the drawing describe it in full.`;
    return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }];
  }));
}
