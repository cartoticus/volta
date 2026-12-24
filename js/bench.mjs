/* The simulated bench: a circuit with test points, a supply switch and a meter with two probes.
   The loop bench, the car bench and the repair board are the same bench with a different drawing. */
import { $, $$, esc, announce } from './ui.mjs';
import { SYMBOL } from './figures.mjs';
import { formatOhms, measure, lampLevel } from './circuit.mjs';
import { mountDial } from './meter-view.mjs';
import { repairGlow, repairMeasure } from './repair-board.mjs';
import { carMeasure, carWords, loadLevel, relayOn, unplug } from './car-circuits.mjs';

const TP = { 1: [70, 46], 2: [190, 46], 3: [330, 46], 4: [330, 196], 5: [190, 196], 6: [70, 196] };
const at = (name, x, y, deg = 0) => `<g transform="translate(${x} ${y}) rotate(${deg})">${SYMBOL[name]}</g>`;

const loopRig = circuit => ({
  label: 'Series circuit with six test points', box: '0 0 400 250', points: TP, above: n => n < 4,
  art: `<path class="w" d="M70 46H100M160 46H230M290 46H330V91M330 151V196H290M230 196H70M70 196V151M70 91V46"/>
      <circle class="lamp-glow" cx="260" cy="196" r="24" opacity="0"/>
      ${at('battery', 70, 121, 90)}${at('fuse', 130, 46)}${at('switchClosed', 260, 46)}${at('resistor', 330, 121, 90)}${at('lamp', 260, 196)}
      <text x="50" y="112" text-anchor="end">+</text><text x="40" y="136" text-anchor="middle">${circuit.volts} V</text>
      <text x="130" y="76" text-anchor="middle">F1</text><text x="260" y="76" text-anchor="middle">S1 closed</text>
      <text x="312" y="118" text-anchor="end">R1</text><text x="312" y="135" text-anchor="end">${circuit.r1} Ω</text>
      <text x="260" y="168" text-anchor="middle">L1</text><text x="130" y="188" text-anchor="middle">W1</text>`,
  read: s => measure(circuit, s), glow: power => lampLevel(circuit, power),
  say: g => (g < 0.02 ? 'The lamp is dark.' : g < 0.6 ? 'The lamp is dim.' : g > 1.3 ? 'The lamp is too bright.' : 'The lamp is lit.'),
});

/* The car circuits: feed along the top, the part on the right, ground along the bottom. */
const label = (x, y, t, anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}">${esc(t)}</text>`;
const joint = (x, y) => `<circle class="joint" cx="${x}" cy="${y}" r="5"/>`;
const body = (x, y) => `<path class="w" d="M${x} ${y}V${y + 10}M${x - 11} ${y + 10}H${x + 11}M${x - 7} ${y + 15}H${x + 7}M${x - 3} ${y + 20}H${x + 3}"/>`;
const CAR_ART = {
  lamp: c => ({
    box: '0 0 400 270', label: 'Tail lamp circuit with seven test points', above: n => n < 5,
    points: { 1: [55, 46], 2: [150, 46], 3: [245, 46], 4: [345, 46], 5: [345, 200], 6: [225, 200, 'above'], 7: [55, 200] },
    art: `<path class="w" d="M55 46H72.5M132.5 46H167.5M227.5 46H345V93M345 153V200H55V153M55 93V46"/>${joint(295, 46)}${joint(285, 200)}${body(225, 200)}
      <circle class="lamp-glow" cx="345" cy="123" r="24" opacity="0"/>${at('battery', 55, 123, 90)}${at('fuse', 102.5, 46)}${at('switchClosed', 197.5, 46)}${at('lamp', 345, 123, 90)}
      ${label(82, 120, `${c.volts} V`, 'start')}${label(102, 76, 'F1')}${label(198, 76, 'S1 on')}${label(295, 76, 'C1')}${label(322, 128, 'L1', 'end')}${label(285, 188, 'G1')}${label(140, 188, 'W1')}${label(246, 224, 'body', 'start')}`,
    say: g => (g < 0.02 ? 'The lamp is dark.' : g < 0.9 ? 'The lamp is dim.' : 'The lamp is lit.'),
  }),
  fan: c => ({
    box: '0 0 400 400', label: 'Radiator fan circuit with a relay and ten test points', above: n => n < 5,
    points: { 1: [50, 46], 2: [148, 46], 3: [246, 46], 4: [345, 46], 5: [345, 200, 'right'], 6: [148, 130], 7: [246, 130, 'right'], 8: [246, 225, 'right'], 9: [246, 320], 10: [50, 320] },
    art: `<path class="w" d="M50 46H69M129 46H167M227 46H345V93M345 153V200V320H50V255M50 195V46M50 130H69M129 130H167M227 130H246V147.5M246 207.5V320"/>
      <path class="w faint" stroke-dasharray="4 4" d="M197 94V116"/><rect class="w faint" x="163" y="26" width="68" height="128" rx="6" stroke-dasharray="4 4"/>
      ${joint(296, 46)}${joint(345, 262)}${joint(246, 272)}${body(290, 320)}
      <circle class="lamp-glow" cx="345" cy="123" r="24" opacity="0"/>${at('battery', 50, 225, 90)}${at('fuse', 99, 46)}<g class="contacts"></g><path class="w" d="M345 93V109M345 137V153"/><circle class="w" cx="345" cy="123" r="14"/>${label(345, 128, 'M')}
      ${at('fuse', 99, 130)}<path class="w" d="M167 130H180M214 130H227"/><rect class="w" x="180" y="121" width="34" height="18"/>${at('switchClosed', 246, 177.5, 90)}
      ${label(76, 230, `${c.volts} V`, 'start')}${label(99, 76, 'F1')}${label(197, 18, 'K1')}${label(197, 88, '30 to 87')}${label(296, 76, 'C1')}${label(322, 100, 'M1', 'end')}${label(99, 160, 'F2')}${label(197, 172, 'coil 90 Ω')}${label(264, 182, 'S1 on', 'start')}${label(228, 276, 'G2', 'end')}${label(330, 266, 'G1', 'end')}${label(135, 308, 'W1')}${label(290, 360, 'body')}`,
    say: (g, on) => `The relay ${on ? 'clicks. ' : 'does not click. '}${g < 0.02 ? 'The fan does not turn.' : g < 0.9 ? 'The fan turns slowly.' : 'The fan runs at full speed.'}`,
  }),
  sensor: () => ({
    box: '0 0 400 250', label: 'Temperature sensor circuit with four test points', above: n => n < 3,
    points: { 1: [150, 50], 2: [330, 50], 3: [330, 190], 4: [150, 190] },
    art: `<rect class="w faint" x="12" y="14" width="110" height="222" rx="8"/><path class="w" d="M66 60V50H122M122 50H330V90M330 150V190H122M122 190H66V200"/>
      <path class="w" d="M36 50H30M96 50H122"/>${at('resistor', 66, 50)}${label(67, 120, 'COMPUTER')}${label(40, 82, '5 V')}${label(84, 82, '2.5 kΩ')}${body(66, 196)}
      ${at('resistor', 330, 120, 90)}<path class="w" d="M312 140L348 100"/>${label(300, 125, 'RT1', 'end')}${label(240, 38, 'W1 signal')}${label(240, 212, 'W2 ground')}`,
    say: () => '',
  }),
};
const carRig = c => ({ ...CAR_ART[c.id](c), words: carWords(c), read: s => carMeasure(s.unplugged ? unplug(c) : c, s), plug: c.id === 'sensor', glow: power => (c.id === 'sensor' ? 0 : loadLevel(c, power)), relay: c.id === 'fan' ? power => relayOn(c, power) : null });

/* The board in the repair gate. A copper track or a solder joint is drawn between two test points, because it is what may have failed. */
const track = d => `<path class="sj-track" d="${d}"/>`;
const repairRig = c => ({
  label: 'Battery light circuit with eight test points', box: '0 0 400 425', above: n => n < 4,
  points: { 1: [45, 46], 2: [150, 46], 3: [250, 46], 4: [345, 165, 'right'], 5: [345, 245, 'right'], 6: [345, 345, 'right'], 7: [45, 385], 8: [250, 290] },
  art: `<path class="w" d="M45 46H67.5M127.5 46H150M250 46H345V76M345 136V175M345 235V266M345 314V385H290M100 385H45V245M45 185V46M250 46V138M250 198V290H306"/>${track('M150 46H250')}${track('M100 385H290')}
    <circle class="lamp-glow" cx="345" cy="106" r="24" opacity="0"/>${at('battery', 45, 215, 90)}${at('fuse', 97.5, 46)}${at('lamp', 345, 106, 90)}${at('joint', 345, 205, 90)}${at('resistor', 250, 168, 90)}${at('transistor', 336, 290)}
    ${label(28, 206, '+', 'end')}${label(66, 220, `${c.volts} V`, 'start')}${label(97, 76, 'F1')}${label(200, 76, 'T1')}${label(320, 110, 'L1', 'end')}${label(328, 210, 'J1', 'end')}${label(232, 164, 'R1', 'end')}${label(232, 181, formatOhms(c.r1), 'end')}${label(368, 295, 'Q1', 'start')}${label(195, 372, 'T2')}`,
  words: [`TP1 is battery plus, ${c.volts} V. Fuse F1 is between TP1 and TP2.`, 'Copper track T1 is between TP2 and TP3.', `Resistor R1, ${formatOhms(c.r1)}, is between TP3 and TP8. TP8 is the base of transistor Q1.`, `Lamp L1, ${formatOhms(c.lamp)}, is between TP3 and TP4.`,
    'Solder joint J1 is between TP4, on the copper pad, and TP5, on the collector leg of Q1.', 'TP6 is the emitter of Q1.', 'Copper track T2 is between TP6 and TP7. TP7 is battery minus.'],
  read: s => repairMeasure(c, s), glow: power => repairGlow(c, power), say: g => (g < 0.02 ? 'The lamp is dark.' : 'The lamp is lit.'),
});

/* The dial, clockwise from the top. The bench reads volts and ohms, so it skips the rest. */
const NAMES = { off: 'Off', dcv: 'DC volts', mv: 'DC mV', ohms: 'Ohms', cont: 'Continuity', diode: 'Diode', cap: 'Capacitance', temp: 'Temperature', ua: 'Microamps', ma: 'Milliamps', a10: 'Amps' };
const MODE = { off: 'off', dcv: 'volts', ohms: 'ohms' };

/** help: a function that returns data/meter.json, for the windows behind the dial's symbols. A gate leaves it out,
    because those windows say how to measure and a gate's hints are counted. */
export const mountBench = (root, circuit, help) => mount(root, loopRig(circuit), help);
export const mountRepairBench = (root, circuit, help) => mount(root, repairRig(circuit), help);
export const mountCarBench = (root, circuit, help) => mount(root, carRig(circuit), help);

/** Draws the bench in root for one circuit. Probing is free; nothing here is scored. */
function mount(root, rig, help = false) {
  const s = { power: false, mode: 'dcv', red: null, black: null, next: 'red', unplugged: false };
  root.innerHTML = `<div class="bench bench-split"><div class="bench-cols"><div class="bench-board">
    <svg class="bench-svg" viewBox="${rig.box}" role="group" aria-label="${rig.label}">
      ${rig.art}
      ${Object.entries(rig.points).map(([n, [x, y, side = rig.above(+n) ? 'above' : 'below']]) => `<g class="tp" data-tp="${n}" role="button" tabindex="0"><circle class="hit" cx="${x}" cy="${y}" r="27"/><circle class="ring" cx="${x}" cy="${y}" r="9"/><text class="tag" x="${side === 'right' ? x + 16 : x}" y="${{ above: y - 18, below: y + 30, right: y + 5 }[side]}" text-anchor="${side === 'right' ? 'start' : 'middle'}">TP${n}</text></g>`).join('')}
    </svg>
    <p class="bench-read" aria-live="polite"></p>
    ${rig.words ? `<details class="small"><summary>The same circuit in words</summary><ul>${rig.words.map(w => `<li>${esc(w)}</li>`).join('')}</ul></details>` : ''}
    <div class="bench-ctl">
      <div class="seg" role="group" aria-label="Supply"><button type="button" data-power="1">Power on</button><button type="button" data-power="0">Power off</button></div>
      ${rig.plug ? '<div class="seg" role="group" aria-label="Sensor"><button type="button" data-plug="1">Sensor plugged in</button><button type="button" data-plug="0">Unplugged</button></div>' : ''}
      <label>Red probe<select data-probe="red">${options()}</select></label>
      <label>Black probe<select data-probe="black">${options()}</select></label>
    </div>
    <p class="small muted" style="margin:12px 0 0">Tap test points to place the red probe, then the black. Power off also disconnects the supply.</p></div>
    <div class="bench-meter"><div class="meter-box" role="group" aria-label="Meter"></div>
      <p class="small muted lab-turn">Tap the left or right side of the dial to turn it that way.${help ? ' Tap a symbol to see what it is for.' : ''} The dial skips the dim settings, which this bench does not use.</p></div></div>
  </div>`;
  function options() { return '<option value="">not placed</option>' + Object.keys(rig.points).map(n => `<option value="${n}">TP${n}</option>`).join(''); }

  const read = () => (s.mode === 'off' ? { kind: 'off' } : rig.read({ ...s, mode: MODE[s.mode] }));
  const dial = mountDial($('.meter-box', root), { ring: Object.keys(NAMES), live: Object.keys(MODE), names: NAMES, data: help, place: 'bench', onSet: id => { s.mode = id; display(); } });
  function display() {
    const r = read(), volts = s.mode === 'dcv', unit = volts ? 'V' : 'Ω';
    const big = { off: '', none: '- - -', live: 'POWER ON', open: 'OL' }[r.kind] ?? `${(r.value || 0).toFixed(volts ? 2 : 1)} ${unit}`;
    const why = { off: 'The meter is off. Turn the dial to measure', none: 'Place both probes', live: 'Turn the power off before measuring ohms' }[r.kind]
      ?? `${NAMES[s.mode]}, TP${s.red} to TP${s.black}`;
    const line = `${esc(why)}${['off', 'none'].includes(r.kind) ? '' : `: <b>${esc(big)}</b>`}`;
    if ($('.bench-read', root).innerHTML !== line) $('.bench-read', root).innerHTML = line;
    dial.set({ on: s.mode, display: big, jack: 'V', leads: true });
    $$('.tp', root).forEach(g => {
      const n = +g.dataset.tp;
      g.setAttribute('class', `tp${s.red === n ? ' red' : ''}${s.black === n ? ' black' : ''}`);
      g.setAttribute('aria-label', `Test point ${n}${s.red === n ? ', red probe here' : ''}${s.black === n ? ', black probe here' : ''}`);
    });
    $$('[data-power]', root).forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.power === s.power)));
    $$('[data-plug]', root).forEach(b => b.setAttribute('aria-pressed', String(!+b.dataset.plug === s.unplugged)));
    $$('[data-probe]', root).forEach(x => { x.value = s[x.dataset.probe] || ''; });
    $('.lamp-glow', root)?.setAttribute('opacity', String(Math.min(0.85, rig.glow(s.power) * 0.6)));
    if (rig.relay) $('.contacts', root).innerHTML = at(rig.relay(s.power) ? 'switchClosed' : 'switchOpen', 197, 46);
  }
  const place = n => { s[s.next] = n; s.next = s.next === 'red' ? 'black' : 'red'; display(); };
  $$('.tp', root).forEach(g => {
    g.onclick = () => place(+g.dataset.tp);
    g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); place(+g.dataset.tp); } };
  });
  $$('[data-power]', root).forEach(b => { b.onclick = () => {
    s.power = !!+b.dataset.power; display();
    announce(s.power ? `Power on. ${rig.say(rig.glow(true), rig.relay?.(true))}`.trim() : 'Power off');
  }; });
  $$('[data-plug]', root).forEach(b => { b.onclick = () => { s.unplugged = !+b.dataset.plug; display(); }; });
  $$('[data-probe]', root).forEach(x => { x.onchange = () => { s[x.dataset.probe] = +x.value || null; display(); }; });
  display();
}
