/* The simulated bench: one series loop, a supply switch and a meter with two probes. */
import { $, $$, esc, announce } from './ui.mjs';
import { SYMBOL } from './figures.mjs';
import { measure, lampLevel } from './circuit.mjs';

const TP = { 1: [70, 46], 2: [190, 46], 3: [330, 46], 4: [330, 196], 5: [190, 196], 6: [70, 196] };
const at = (name, x, y, deg = 0) => `<g transform="translate(${x} ${y}) rotate(${deg})">${SYMBOL[name]}</g>`;

/** Draws the bench in root for one circuit. Probing is free; nothing here is scored. */
export function mountBench(root, circuit) {
  const s = { power: false, mode: 'volts', red: null, black: null, next: 'red' };
  root.innerHTML = `<div class="bench">
    <div class="lcd" aria-live="polite"></div>
    <svg class="bench-svg" viewBox="0 0 400 250" role="group" aria-label="Series circuit with six test points">
      <path class="w" d="M70 46H100M160 46H230M290 46H330V91M330 151V196H290M230 196H70M70 196V151M70 91V46"/>
      <circle class="lamp-glow" cx="260" cy="196" r="24" opacity="0"/>
      ${at('battery', 70, 121, 90)}${at('fuse', 130, 46)}${at('switchClosed', 260, 46)}${at('resistor', 330, 121, 90)}${at('lamp', 260, 196)}
      <text x="50" y="112" text-anchor="end">+</text><text x="40" y="136" text-anchor="middle">${circuit.volts} V</text>
      <text x="130" y="76" text-anchor="middle">F1</text><text x="260" y="76" text-anchor="middle">S1 closed</text>
      <text x="312" y="118" text-anchor="end">R1</text><text x="312" y="135" text-anchor="end">${circuit.r1} Ω</text>
      <text x="260" y="168" text-anchor="middle">L1</text><text x="130" y="188" text-anchor="middle">W1</text>
      ${Object.entries(TP).map(([n, [x, y]]) => `<g class="tp" data-tp="${n}" role="button" tabindex="0"><circle class="hit" cx="${x}" cy="${y}" r="27"/><circle class="ring" cx="${x}" cy="${y}" r="9"/><text class="tag" x="${x}" y="${n < 4 ? y - 18 : y + 30}" text-anchor="middle">TP${n}</text></g>`).join('')}
    </svg>
    <div class="bench-ctl">
      <div class="seg" role="group" aria-label="Supply"><button type="button" data-power="1">Power on</button><button type="button" data-power="0">Power off</button></div>
      <div class="seg" role="group" aria-label="Meter dial"><button type="button" data-mode="volts">Volts DC</button><button type="button" data-mode="ohms">Ohms</button></div>
      <label>Red probe<select data-probe="red">${options()}</select></label>
      <label>Black probe<select data-probe="black">${options()}</select></label>
    </div>
    <p class="small muted" style="margin:12px 0 0">Tap test points to place the red probe, then the black. Power off also disconnects the supply.</p>
  </div>`;
  function options() { return '<option value="">not placed</option>' + [1, 2, 3, 4, 5, 6].map(n => `<option value="${n}">TP${n}</option>`).join(''); }

  const read = () => measure(circuit, s);
  function display() {
    const r = read(), unit = s.mode === 'volts' ? 'V' : 'Ω';
    const big = { none: '- - -', live: 'POWER ON', open: 'OL' }[r.kind] ?? `${(r.value || 0).toFixed(s.mode === 'volts' ? 2 : 1)} ${unit}`;
    const why = { none: 'Place both probes', live: 'Turn the power off before measuring ohms' }[r.kind]
      ?? `${s.mode === 'volts' ? 'DC volts' : 'Ohms'}, TP${s.red} to TP${s.black}`;
    $('.lcd', root).innerHTML = `<small>${esc(why)}</small>${esc(big)}`;
    $$('.tp', root).forEach(g => {
      const n = +g.dataset.tp;
      g.setAttribute('class', `tp${s.red === n ? ' red' : ''}${s.black === n ? ' black' : ''}`);
      g.setAttribute('aria-label', `Test point ${n}${s.red === n ? ', red probe here' : ''}${s.black === n ? ', black probe here' : ''}`);
    });
    $$('[data-power]', root).forEach(b => b.setAttribute('aria-pressed', String(!!+b.dataset.power === s.power)));
    $$('[data-mode]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.mode === s.mode)));
    $$('[data-probe]', root).forEach(x => { x.value = s[x.dataset.probe] || ''; });
    const glow = lampLevel(circuit, s.power);
    $('.lamp-glow', root).setAttribute('opacity', String(Math.min(0.85, glow * 0.6)));
  }
  const place = n => { s[s.next] = n; s.next = s.next === 'red' ? 'black' : 'red'; display(); };
  $$('.tp', root).forEach(g => {
    g.onclick = () => place(+g.dataset.tp);
    g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); place(+g.dataset.tp); } };
  });
  $$('[data-power]', root).forEach(b => { b.onclick = () => {
    s.power = !!+b.dataset.power; display();
    const g = lampLevel(circuit, s.power);
    announce(!s.power ? 'Power off' : g < 0.02 ? 'Power on. The lamp is dark.' : g < 0.6 ? 'Power on. The lamp is dim.' : g > 1.3 ? 'Power on. The lamp is too bright.' : 'Power on. The lamp is lit.');
  }; });
  $$('[data-mode]', root).forEach(b => { b.onclick = () => { s.mode = b.dataset.mode; display(); }; });
  $$('[data-probe]', root).forEach(x => { x.onchange = () => { s[x.dataset.probe] = +x.value || null; display(); }; });
  display();
}
