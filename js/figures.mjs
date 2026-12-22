/* Circuit drawings, built from a few schematic symbols. Every figure has a text description,
   because a lesson has to make sense without the picture. */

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
};
const put = (name, x, y, deg = 0) => turn(x, y, deg, SYMBOL[name]);

export const BAND = { black: '#1b1b1b', brown: '#7b4a26', red: '#d63a35', orange: '#f0852d', yellow: '#f3cf3a', green: '#3f9d55', blue: '#3b6fd1', violet: '#8c56c9', gray: '#8f9499', white: '#f6f6f2', gold: '#c9a13b', silver: '#c3c8cc' };
/** One resistor with its bands, plus the band names as text so color is never the only cue. */
export function bandSVG(colors, label = '') {
  const x5 = [56, 80, 104, 128, 164], x4 = [60, 88, 116, 160];
  const xs = colors.length === 5 ? x5 : x4;
  return `<svg class="fig-bands" viewBox="0 0 220 60" role="img" aria-label="${esc(`Resistor ${label}: ${colors.join(', ')}`)}">
    <path class="w" d="M4 30H40M180 30H216"/><rect class="body" x="38" y="10" width="144" height="40" rx="14"/>
    ${colors.map((c, i) => `<rect x="${xs[i]}" y="10" width="13" height="40" fill="${BAND[c]}"/>`).join('')}</svg>`;
}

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
};
export const FIGURE_IDS = Object.keys(FIG);
export const figure = id => (FIG[id] ? `<figure class="fig">${FIG[id].draw()}<figcaption>${esc(FIG[id].cap)}</figcaption></figure>` : '');
