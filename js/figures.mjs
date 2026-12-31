/* Circuit drawings, built from a few schematic symbols. Every figure has a text description,
   because a lesson has to make sense without the picture. */

import { BAND } from './circuit.mjs';
import { theoryFigures } from './theory-figures.mjs';
import { buildFigures } from './build-figures.mjs';
import { repairFigures } from './repair-figures.mjs';
import { acFigures } from './ac-figures.mjs';
import { masterFigures } from './master-figures.mjs';
import { equipmentFigures } from './equipment-figures.mjs';
import { cctvFigures } from './cctv-art.mjs';
import { mechFigures } from './mech-art.mjs';
import { serviceFigures } from './service-figures.mjs';

const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const wire = d => `<path class="w" d="${d}"/>`;
const text = (x, y, s, cls = '', anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" class="${cls}">${esc(s)}</text>`;
const turn = (x, y, deg, body) => `<g transform="translate(${x} ${y}) rotate(${deg})">${body}</g>`;

/* Each symbol is 60 wide, centred on 0,0, with leads at -30 and 30. */
export const SYMBOL = {
  resistor: '<path class="w" d="M-30 0H-21L-17.5 -8L-10.5 8L-3.5 -8L3.5 8L10.5 -8L17.5 8L21 0H30"/>',
  lamp: '<path class="w" d="M-30 0H-13M13 0H30"/><circle class="w" r="13"/><path class="w" d="M-9.2 -9.2L9.2 9.2M9.2 -9.2L-9.2 9.2"/>',
  switchOpen: '<path class="w" d="M-30 0H-13M13 0H30M-13 0L10 -14"/><circle class="dot" cx="-13" r="2.5"/><circle class="dot" cx="13" r="2.5"/>',
  switchClosed: '<path class="w" d="M-30 0H-13M13 0H30M-13 0L13 -2"/><circle class="dot" cx="-13" r="2.5"/><circle class="dot" cx="13" r="2.5"/>',
  fuse: '<path class="w" d="M-30 0H30"/><rect class="w" x="-16" y="-7" width="32" height="14" rx="2"/>',
  battery: '<path class="w" d="M-30 0H-5M5 0H30M-5 -15V15"/><path class="w thick" d="M5 -8V8"/>',
  capacitor: '<path class="w" d="M-30 0H-4M4 0H30M-4 -13V13M4 -13V13"/>',
  diode: '<path class="w" d="M-30 0H-9M9 0H30M9 -11V11"/><path class="fill" d="M-9 -11L9 0L-9 11Z"/>',
  led: '<path class="w" d="M-30 0H-9M9 0H30M9 -11V11"/><path class="fill" d="M-9 -11L9 0L-9 11Z"/><path class="w" d="M4 -14L11 -22M11 -22L6.5 -20.5M11 -22L10 -17.5M12 -13L19 -21M19 -21L14.5 -19.5M19 -21L18 -16.5"/>',
  motor: '<path class="w" d="M-30 0H-14M14 0H30"/><circle class="w" r="14"/><text y="5" text-anchor="middle">M</text>',
  thermocouple: '<path class="w" d="M-30 0H-20Q-8 0 0 12M30 0H20Q8 0 0 12"/><circle class="dot" cy="12" r="3.5"/>',
  outlet: '<path class="w" d="M-30 0H-15M15 0H30M-9 0Q-4.5 -9 0 0T9 0"/><circle class="w" r="15"/>',
  transistor: '<circle class="w faint" r="17"/><path class="w" d="M-30 0H-6M-6 -11V11M-6 -5L9 -14V-24M-6 5L9 14V24"/><path class="fill" d="M9 14L1.5 13L5.5 7Z"/>',
  joint: '<path class="w" d="M-30 0H-7M7 0H30M-7 -7V7"/><path class="fill" d="M-7 -7Q6 -5 7 0Q6 5 -7 7Z"/>',
  button: '<path class="w" d="M-30 0H-13M13 0H30M-13 -10H13M0 -10V-19M-6 -19H6"/><circle class="dot" cx="-13" r="2.5"/><circle class="dot" cx="13" r="2.5"/>',
  buttonIn: '<path class="w" d="M-30 0H-13M13 0H30M-13 -3H13M0 -3V-12M-6 -12H6"/><circle class="dot" cx="-13" r="2.5"/><circle class="dot" cx="13" r="2.5"/>',
};
const put = (name, x, y, deg = 0) => turn(x, y, deg, SYMBOL[name]);

export { BAND };
/** One resistor with its bands, plus the band names as text so color is never the only cue. */
export function bandSVG(colors, label = '') {
  const x5 = [56, 80, 104, 128, 164], x4 = [60, 88, 116, 160];
  const xs = colors.length === 5 ? x5 : x4;
  return `<svg class="fig-bands" viewBox="0 0 220 60" role="img" aria-label="${esc(`Resistor ${label}: ${colors.join(', ')}`)}">
    <path class="w" d="M4 30H40M180 30H216"/><rect class="body" x="38" y="10" width="144" height="40" rx="14"/>
    ${colors.map((c, i) => `<rect x="${xs[i]}" y="10" width="13" height="40" fill="${BAND[c]}"/>`).join('')}</svg>`;
}

const spot = (x, y) => `<circle class="dot" cx="${x}" cy="${y}" r="4"/>`;
const earth = (x, y) => `<path class="w" d="M${x} ${y}V${y + 8}M${x - 12} ${y + 8}H${x + 12}M${x - 8} ${y + 14}H${x + 8}M${x - 4} ${y + 20}H${x + 4}"/>`;
const plug = (x, y) => `<path class="w" d="M${x - 8} ${y - 6}V${y - 2}Q${x - 8} ${y + 4} ${x} ${y + 4}Q${x + 8} ${y + 4} ${x + 8} ${y - 2}V${y - 6}"/>`;
const svg = (w, h, title, body) => `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(title)}">${body}</svg>`;
const FIG = {
  loop: {
    cap: 'One closed loop. The current is the same everywhere along it.',
    alt: 'A battery on the left, a switch along the top and a lamp on the right, joined in one loop. An arrow shows current leaving the battery\'s positive end, passing the switch and lamp, and returning.',
    draw: () => svg(340, 190, FIG.loop.alt,
      wire('M50 65V35H130M190 35H290V65M290 125V155H50V125') + put('battery', 50, 95, 90) + put('switchClosed', 160, 35) + put('lamp', 290, 95, 90)
      + '<path class="flow" d="M80 35H108M290 142V155H250M130 155H90" marker-end="none"/><path class="flowhead" d="M108 30L117 35L108 40ZM250 150L241 155L250 160ZM90 150L81 155L90 160Z"/>'
      + text(28, 86, '+', 'lbl') + text(98, 100, 'battery', 'lbl', 'middle') + text(160, 62, 'switch', 'lbl') + text(262, 100, 'lamp', 'lbl', 'end') + text(170, 176, 'the same current all the way around', 'small')),
  },
  symbols: {
    cap: 'The six parts in this module, plus the LED.',
    alt: 'Schematic symbols: resistor, a zigzag; capacitor, two parallel plates; diode, a triangle meeting a bar; LED, a diode with two arrows leaving it; transistor, three legs meeting inside a circle; switch, a gap with a hinged arm; fuse, a box on a line.',
    draw: () => {
      const items = [['resistor', 'resistor'], ['capacitor', 'capacitor'], ['diode', 'diode'], ['led', 'LED'], ['transistor', 'transistor'], ['switchOpen', 'switch'], ['fuse', 'fuse']];
      return svg(340, 250, FIG.symbols.alt, items.map(([s, n], i) => {
        const x = i === 6 ? 170 : 62 + (i % 3) * 108, y = 38 + Math.floor(i / 3) * 80;
        return put(s, x, y) + text(x, y + 40, n, 'lbl');
      }).join(''));
    },
  },
  'series-parallel': {
    cap: 'Series on top: one path. Parallel below: two paths between the same two points.',
    alt: 'Top: a battery with R1 and R2 one after the other in a single loop. Bottom: a battery with R1 and R2 side by side, each joined to both battery wires.',
    draw: () => svg(340, 330, FIG['series-parallel'].alt,
      wire('M40 40V25H90M150 25H200M260 25H300V135H40V100') + put('battery', 40, 70, 90) + put('resistor', 120, 25) + put('resistor', 230, 25)
      + text(120, 52, 'R1', 'lbl') + text(230, 52, 'R2', 'lbl') + text(180, 98, 'SERIES', 'tag') + text(180, 118, 'one path', 'small')
      + wire('M40 220V190H300V210M300 270V300H40V280M180 190V210M180 270V300') + put('battery', 40, 250, 90) + put('resistor', 180, 240, 90) + put('resistor', 300, 240, 90)
      + '<circle class="dot" cx="180" cy="190" r="3.5"/><circle class="dot" cx="180" cy="300" r="3.5"/>'
      + text(162, 245, 'R1', 'lbl', 'end') + text(282, 245, 'R2', 'lbl', 'end') + text(108, 238, 'PARALLEL', 'tag') + text(108, 258, 'two paths', 'small')),
  },
  bands: {
    cap: 'Yellow 4, violet 7, red adds two zeros, gold is ±5%: 4700 Ω.',
    alt: 'A resistor with four bands: yellow, violet, red and gold. Yellow is the digit 4, violet is the digit 7, red means two zeros, gold means plus or minus 5 percent.',
    draw: () => svg(340, 130, FIG.bands.alt,
      '<path class="w" d="M10 50H60M280 50H330"/><rect class="body" x="58" y="24" width="224" height="52" rx="18"/>'
      + [['yellow', 92], ['violet', 134], ['red', 176], ['gold', 242]].map(([c, x]) => `<rect x="${x - 9}" y="24" width="18" height="52" fill="${BAND[c]}"/>`).join('')
      + [['4', 92], ['7', 134], ['× 100', 176], ['±5%', 242]].map(([s, x]) => text(x, 98, s, 'lbl')).join('')
      + [['digit', 92], ['digit', 134], ['zeros', 176], ['tolerance', 242]].map(([s, x]) => text(x, 116, s, 'small')).join('')),
  },
  meter: {
    cap: 'Voltage: across a part. Current: in a gap in the loop. Resistance: across, with no power.',
    alt: 'Three small circuits. First, a meter marked V connected to both sides of a lamp while the battery runs. Second, a meter marked A sitting in a gap in the loop, so all the current passes through it. Third, a meter marked with the ohm sign across a resistor whose circuit has no battery connected.',
    draw: () => {
      const m = (x, y, s) => `<circle class="meter" cx="${x}" cy="${y}" r="15"/>` + text(x, y + 5, s, 'mt');
      const bat = (x, y) => turn(x, y, 90, SYMBOL.battery);
      return svg(340, 420, FIG.meter.alt,
        wire('M40 50V25H160V40M160 100V115H40V110') + bat(40, 80) + put('lamp', 160, 70, 90) + wire('M160 30H215V55M160 110H215V85').replace('class="w"', 'class="probe"') + m(215, 70, 'V') + text(285, 66, 'VOLTAGE', 'tag') + text(285, 84, 'across, power on', 'small')
        + wire('M40 190V165H85M115 165H160V180M160 240V255H40V250') + bat(40, 220) + put('lamp', 160, 210, 90) + m(100, 165, 'A') + text(265, 206, 'CURRENT', 'tag') + text(265, 224, 'in the path, power on', 'small')
        + wire('M40 325V305H160V320M160 380V395H40V375') + put('resistor', 160, 350, 90) + wire('M160 310H215V335M160 390H215V365').replace('class="w"', 'class="probe"') + m(215, 350, 'Ω') + text(62, 354, 'no battery', 'small') + text(285, 346, 'RESISTANCE', 'tag') + text(285, 364, 'across, power off', 'small'));
    },
  },
  fault: {
    cap: 'The same 9 V loop with two healthy 3 V and 6 V parts, then with an open part, then with a short.',
    alt: 'Three rows for a 9 volt supply and two parts in series. Healthy: part A has 3 volts and part B has 6 volts. Part A open: A has the full 9 volts and B has 0. Part A shorted: A has 0 volts and B has the full 9.',
    draw: () => {
      const row = (y, tag, a, b, va, vb) => wire(`M20 ${y}H70M130 ${y}H200M260 ${y}H320`) + a(100, y) + b(230, y) + text(100, y + 32, va, 'lbl') + text(230, y + 32, vb, 'lbl') + text(20, y - 24, tag, 'tag', 'start');
      const ok = (x, y) => put('resistor', x, y);
      const open = (x, y) => `<path class="w" d="M${x - 30} ${y}H${x - 12}M${x + 12} ${y}H${x + 30}"/><path class="bad" d="M${x - 7} ${y - 8}L${x + 7} ${y + 8}M${x + 7} ${y - 8}L${x - 7} ${y + 8}"/>`;
      const short = (x, y) => `<path class="bad" d="M${x - 30} ${y}H${x + 30}"/>`;
      return svg(340, 300, FIG.fault.alt, row(48, 'HEALTHY', ok, ok, 'A: 3 V', 'B: 6 V') + row(148, 'A IS OPEN', open, ok, 'A: 9 V', 'B: 0 V') + row(248, 'A IS SHORTED', short, ok, 'A: 0 V', 'B: 9 V'));
    },
  },
  /* ---- automotive ---- */
  'car-loop': {
    cap: 'One tail lamp. The body is the wire home.',
    alt: 'Current leaves the battery\'s positive post, passes fuse, switch and lamp along the feed side, reaches the ground bolt, returns through the metal body, and enters the negative post through the negative cable.',
    draw: () => svg(340, 230, FIG['car-loop'].alt,
      wire('M40 75V40H70M130 40H150M210 40H300V60M300 120V165') + put('battery', 40, 105, 90) + put('fuse', 100, 40) + put('switchClosed', 180, 40) + put('lamp', 300, 90, 90)
      + wire('M40 135V165') + '<path class="chassis" d="M24 172H316"/><circle class="dot" cx="300" cy="168" r="5"/><circle class="dot" cx="40" cy="168" r="5"/><path class="flowhead" d="M180 150L169 145V155Z" transform="rotate(180 175 150)"/>'
      + text(62, 92, '+', 'lbl') + text(62, 128, '−', 'lbl') + text(100, 68, 'fuse', 'lbl') + text(180, 68, 'switch', 'lbl') + text(276, 95, 'lamp', 'lbl', 'end') + text(140, 22, 'FEED SIDE', 'tag') + text(290, 154, 'ground bolt', 'small', 'end') + text(170, 196, 'metal body', 'lbl') + text(170, 216, 'GROUND SIDE', 'tag')),
  },
  relay: {
    cap: 'Two circuits in one part. A small current in the coil closes the contacts.',
    alt: 'A relay with two circuits. Control circuit: fuse, coil terminal 86, coil, terminal 85, switch, ground. Power circuit: a second fuse, contact terminal 30, open contacts, terminal 87, motor, ground.',
    draw: () => svg(340, 330, FIG.relay.alt,
      '<rect class="w faint" x="52" y="98" width="236" height="96" rx="8"/><path class="w faint" stroke-dasharray="4 4" d="M114 146H214"/>'
      + text(90, 18, 'CONTROL', 'tag') + text(240, 18, 'POWER', 'tag')
      + wire('M90 26V30M90 90V126M90 166V206M90 266V282M240 26V30M240 90V116M240 176V201M240 249V282') + put('fuse', 90, 60, 90) + put('fuse', 240, 60, 90)
      + '<rect class="w" x="74" y="126" width="32" height="40"/><path class="w" d="M74 160L106 132"/>' + put('switchOpen', 240, 146, 90) + put('switchOpen', 90, 236, 90)
      + '<circle class="w" cx="240" cy="225" r="24"/>' + text(240, 231, 'M', 'lbl') + earth(90, 282) + earth(240, 282)
      + text(68, 118, '86', 'lbl') + text(68, 186, '85', 'lbl') + text(262, 118, '30', 'lbl') + text(262, 186, '87', 'lbl') + text(124, 136, 'coil', 'small', 'start') + text(66, 240, 'switch', 'small', 'end') + text(272, 230, 'motor', 'small', 'start')),
  },
  'horn-brake': {
    cap: 'Horn and brake lamps, drawn at rest.', alt: 'Horn and brake lamp circuit, as a list.',
    list: ['Battery feeds fuse F1. F1 feeds relay K1 terminal 30.', 'K1 terminal 87 feeds the horn. The horn goes to ground G1.', 'Battery feeds fuse F2. F2 splits two ways.', 'First: F2 to K1 coil terminal 86. Coil terminal 85 to the horn button. The button goes to ground G2.', 'Second: F2 to the brake switch, then the brake lamps, then ground G3.', 'The driver works both switches.'],
    draw: () => svg(340, 400, FIG['horn-brake'].alt,
      text(170, 16, 'HOT AT ALL TIMES', 'tag') + wire('M30 24H310M64 24V34M64 94V148M64 208V248M64 296V340M230 24V34M230 94V112M160 112H290M160 112V158M160 198V250M160 310V340M290 112V160M290 220V245M290 275V340')
      + put('fuse', 64, 64, 90) + put('fuse', 230, 64, 90) + '<circle class="dot" cx="230" cy="112" r="4"/>' + put('switchOpen', 64, 178, 90)
      + '<rect class="w faint" x="30" y="132" width="156" height="92" rx="8"/><path class="w faint" stroke-dasharray="4 4" d="M72 178H144"/><rect class="w" x="144" y="158" width="32" height="40"/><path class="w" d="M144 192L176 164"/>'
      + '<circle class="w" cx="64" cy="272" r="24"/>' + text(64, 277, 'horn', 'small') + put('switchOpen', 160, 280, 90) + put('switchOpen', 290, 190, 90) + put('lamp', 290, 260, 90)
      + earth(64, 340) + earth(160, 340) + earth(290, 340)
      + text(84, 69, 'F1', 'lbl', 'start') + text(250, 69, 'F2', 'lbl', 'start') + text(108, 126, 'K1', 'lbl') + text(48, 148, '30', 'small', 'end') + text(48, 218, '87', 'small', 'end') + text(182, 150, '86', 'small', 'start') + text(182, 215, '85', 'small', 'start')
      + text(142, 276, 'horn', 'small', 'end') + text(142, 292, 'button', 'small', 'end') + text(268, 186, 'brake', 'small', 'end') + text(268, 202, 'switch', 'small', 'end') + text(268, 258, 'brake', 'small', 'end') + text(268, 274, 'lamps', 'small', 'end') + text(64, 382, 'G1', 'lbl') + text(160, 382, 'G2', 'lbl') + text(290, 382, 'G3', 'lbl')),
  },
  'wiring-read': {
    cap: 'Rear wiper and rear washer. Power at the top, ground at the bottom, switches at rest.', alt: 'Rear wiper and washer wiring diagram, as a list.',
    list: ['Hot in run feeds fuse F12, 10 A.', 'F12, pink wire with a black stripe (PK/BK), through connector C210 pin 4, to splice S215.', 'S215 to switch S5, brown wire (BN) to wiper motor M3, black wire to splice S420.', 'S215 to switch S6, gray wire (GY) to washer pump P1, black wire to splice S420.', 'S420, black wire (BK), to ground point G402.'],
    draw: () => svg(340, 480, FIG['wiring-read'].alt,
      text(170, 16, 'HOT IN RUN', 'tag') + wire('M90 24H250M170 24V34M170 94V146M170 158V190M90 190H250M90 190V204M90 264V301M90 349V400M250 190V204M250 264V301M250 349V400M90 400H250M170 400V430')
      + put('fuse', 170, 64, 90) + plug(170, 152) + spot(170, 190) + put('switchOpen', 90, 234, 90) + put('switchOpen', 250, 234, 90) + '<circle class="w" cx="90" cy="325" r="24"/><circle class="w" cx="250" cy="325" r="24"/>' + text(90, 331, 'M3', 'lbl') + text(250, 331, 'P1', 'lbl') + spot(170, 400) + earth(170, 430)
      + text(192, 60, 'F12', 'lbl', 'start') + text(192, 77, '10 A', 'small', 'start') + text(160, 124, 'PK/BK', 'small', 'end') + text(188, 150, 'C210', 'lbl', 'start') + text(188, 166, 'pin 4', 'small', 'start') + text(170, 212, 'S215', 'lbl') + text(70, 238, 'S5', 'lbl', 'end') + text(270, 238, 'S6', 'lbl', 'start') + text(80, 288, 'BN', 'small', 'end') + text(260, 288, 'GY', 'small', 'start') + text(58, 330, 'wiper', 'small', 'end') + text(282, 330, 'washer', 'small', 'start') + text(80, 380, 'BK', 'small', 'end') + text(260, 380, 'BK', 'small', 'start') + text(170, 390, 'S420', 'lbl') + text(160, 422, 'BK', 'small', 'end') + text(190, 446, 'G402', 'lbl', 'start')),
  },
  'wiring-gate': {
    cap: 'Heated rear window and heated mirror, drawn at rest.', alt: 'Heated window and mirror wiring diagram, as a list.',
    list: ['Hot at all times feeds fuse F3, 30 A.', 'F3, orange wire (OG), to relay K2 terminal 30.', 'K2 terminal 87, wire marked BU/WH, through connector C305 pin 2, to rear window heater H1.', 'H1, black wire (BK), to ground point G201.', 'Hot in run feeds fuse F9, 10 A.', 'F9, pink wire (PK), to splice S118.', 'S118 to K2 terminal 86. Terminal 85, gray wire (GY), to switch S8, then ground point G105.', 'S118, pink wire (PK), through connector C118 pin 7, to mirror heater H2, then ground point G105.'],
    draw: () => svg(340, 500, FIG['wiring-gate'].alt,
      text(70, 16, 'HOT AT ALL TIMES', 'tag') + text(238, 16, 'HOT IN RUN', 'tag') + wire('M30 24H110M195 24H281M70 24V34M70 94V160M70 220V284M70 296V340M70 400V440M238 24V34M238 94V130M165 130H300M165 130V170M165 210V290M165 350V420M300 130V284M300 296V340M300 400V420M165 420H300M238 420V440')
      + put('fuse', 70, 64, 90) + put('fuse', 238, 64, 90) + spot(238, 130) + spot(238, 420) + put('switchOpen', 70, 190, 90) + '<rect class="w faint" x="36" y="146" width="156" height="88" rx="8"/><path class="w faint" stroke-dasharray="4 4" d="M78 190H149"/><rect class="w" x="149" y="170" width="32" height="40"/><path class="w" d="M149 204L181 176"/>'
      + plug(70, 290) + plug(300, 290) + put('resistor', 70, 370, 90) + put('resistor', 300, 370, 90) + put('switchOpen', 165, 320, 90) + earth(70, 440) + earth(238, 440)
      + text(92, 60, 'F3', 'lbl', 'start') + text(92, 77, '30 A', 'small', 'start') + text(260, 60, 'F9', 'lbl', 'start') + text(260, 77, '10 A', 'small', 'start') + text(80, 126, 'OG', 'small', 'start') + text(228, 115, 'PK', 'small', 'end') + text(250, 122, 'S118', 'lbl', 'start') + text(112, 140, 'K2', 'lbl') + text(54, 164, '30', 'small', 'end') + text(54, 226, '87', 'small', 'end') + text(159, 164, '86', 'small', 'end') + text(159, 226, '85', 'small', 'end')
      + text(62, 262, 'BU/WH', 'small', 'end') + text(86, 288, 'C305', 'lbl', 'start') + text(86, 304, 'pin 2', 'small', 'start') + text(155, 262, 'GY', 'small', 'end') + text(147, 326, 'S8', 'lbl', 'end') + text(290, 220, 'PK', 'small', 'end') + text(284, 288, 'C118', 'lbl', 'end') + text(284, 304, 'pin 7', 'small', 'end') + text(90, 366, 'H1', 'lbl', 'start') + text(90, 383, 'window', 'small', 'start') + text(282, 366, 'H2', 'lbl', 'end') + text(282, 383, 'mirror', 'small', 'end') + text(60, 426, 'BK', 'small', 'end') + text(92, 456, 'G201', 'lbl', 'start') + text(260, 456, 'G105', 'lbl', 'start')),
  },
  drop: {
    cap: 'Black probe on battery negative, red probe moved along. The step between two readings is the drop.',
    alt: 'Readings along a working circuit: battery positive 12.5 volts, after the fuse 12.4, after the switch 12.2, at the heater feed 12.1, at the heater ground terminal 1.6, battery negative 0. The step from 1.6 to 0 on the ground side is far too large.',
    draw: () => {
      const pts = [['battery +', 12.5], ['after fuse', 12.4], ['after switch', 12.2], ['heater feed', 12.1], ['heater ground', 1.6], ['battery −', 0]];
      return svg(340, 250, FIG.drop.alt, pts.map(([n, v], i) => {
        const y = 24 + i * 40;
        return text(112, y + 5, n, 'small', 'end') + `<rect class="level${i === 4 ? ' over' : ''}" x="122" y="${y - 10}" width="${Math.max(2, v * 12)}" height="20" rx="3"/>` + text(128 + v * 12, y + 5, `${v} V`, 'lbl', 'start');
      }).join(''));
    },
  },
  drain: {
    cap: 'All of the car\'s current has to pass through the meter.',
    alt: 'A battery. Its positive post feeds the fuse box and the car. The car returns through the body to the negative cable. The cable has been taken off the negative post, and a meter set to amps joins the cable to the post.',
    draw: () => svg(340, 220, FIG.drain.alt,
      wire('M50 70V40H140M220 40H290V175H175') + put('battery', 50, 100, 90) + '<rect class="w" x="140" y="20" width="80" height="40" rx="5"/>' + text(180, 45, 'fuse box', 'small')
      + wire('M50 130V175H115').replace('class="w"', 'class="probe"') + wire('M145 175H175').replace('class="w"', 'class="probe"') + '<circle class="meter" cx="130" cy="175" r="15"/>' + text(130, 180, 'A', 'mt')
      + text(74, 88, '+', 'lbl') + text(74, 122, '−', 'lbl') + text(282, 112, 'the car', 'lbl', 'end') + text(130, 208, 'in the path', 'small') + text(232, 164, 'negative cable', 'small')),
  },
  sensor: {
    cap: 'The computer\'s resistor and the sensor share 5 V. The computer reads the point between them.',
    alt: 'Inside the computer, 5 volts feeds a fixed resistor. The signal pin comes after it. The signal wire runs to a sensor whose resistance falls with heat, and a ground wire runs from the sensor back to the computer\'s ground.',
    draw: () => svg(340, 230, FIG.sensor.alt,
      '<rect class="w faint" x="10" y="14" width="140" height="202" rx="8"/>' + text(80, 128, 'COMPUTER', 'tag') + text(26, 46, '5 V', 'lbl') + wire('M44 60H40M104 60H280V90M280 150V180H80V186').replace('M44 60H40', 'M26 52V60H44') + put('resistor', 74, 60) + spot(150, 60) + spot(150, 180) + earth(80, 184)
      + put('resistor', 280, 120, 90) + wire('M262 140L298 100') + text(258, 116, 'sensor', 'lbl', 'end') + text(162, 46, 'signal pin', 'small', 'start') + text(215, 78, 'signal wire', 'small') + text(215, 198, 'ground wire', 'small') + text(76, 86, 'fixed', 'small')),
  },
};
Object.assign(FIG, theoryFigures({ SYMBOL, wire, text, turn, spot, earth, svg }), buildFigures({ wire, text, put, spot, svg }), repairFigures({ wire, text, put, spot, svg }), acFigures({ wire, text, svg }), masterFigures({ wire, text, svg }), equipmentFigures({ wire, text, svg }), cctvFigures({ svg }), mechFigures({ svg }), serviceFigures({ svg }));
export const FIGURE_IDS = Object.keys(FIG);
export const figure = id => (FIG[id] ? `<figure class="fig">${FIG[id].draw()}<figcaption>${esc(FIG[id].cap)}</figcaption>${FIG[id].list ? `<details><summary>The same diagram in words</summary><ul>${FIG[id].list.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>` : ''}</figure>` : '');
