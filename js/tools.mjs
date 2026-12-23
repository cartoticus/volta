/* The Bench tab: four practice tools. Always open, never scored toward a module. */
import { $, $$, esc, CAR_DANGER } from './ui.mjs';
import { mountBench, mountCarBench } from './bench.mjs';
import { CAR_IDS, HOW as CAR_HOW, carCircuit, carParts, carWays, practiceCar, symptom } from './car-circuits.mjs';
import { practiceCircuit, decodeBands, encodeOhms, formatOhms, COLORS, TOLERANCE, lampLevel } from './circuit.mjs';
import { bandSVG } from './figures.mjs';
import { tidyNumber, canonical } from './numeric.mjs';
import { bumpStreak } from './arc.mjs';
import { inFocus } from './focus.mjs';

const PART = { F1: 'fuse F1', S1: 'switch S1', R1: 'resistor R1', L1: 'lamp L1', W1: 'return wire W1' };
const HOW = { open: 'open', short: 'shorted', value: 'the wrong value' };
const pick = a => a[Math.floor(Math.random() * a.length)];

let help;
/** meterWords: a function that returns data/meter.json, for the windows behind the dial's symbols. */
export function mountTools(root, meterWords) {
  help = meterWords;
  const fault = inFocus({ tracks: ['electrical', 'automotive'] }), bands = inFocus({ tracks: ['electrical'] });
  root.innerHTML = `<div class="view-head"><h1>Bench</h1><p>Labs and practice tools with fresh problems every time. Nothing here is gated or counted against you.</p></div>
    <div class="tools">${fault ? '<section class="tool" id="tFault"></section><section class="tool" id="tCar"></section>' : ''}<section class="tool" id="tOhm"></section>${bands ? '<section class="tool" id="tBands"></section>' : ''}</div>`;
  if (fault) { faultTool($('#tFault', root)); carTool($('#tCar', root)); }
  ohmTool($('#tOhm', root)); if (bands) bandTool($('#tBands', root));
}

function faultTool(root) {
  const c = practiceCircuit(), glow = lampLevel(c, true);
  const look = glow < 0.02 ? 'dark' : glow < 0.6 ? 'dim' : glow > 1.3 ? 'far too bright' : 'lit';
  root.innerHTML = `<h2>Meter bench</h2>
    <p>One part of this ${c.volts} V circuit has failed. The lamp should measure about ${c.l1} Ω, hot or cold, and light normally, but it is <b>${look}</b>. Find the part and say how it failed.</p>
    <div id="tfBench"></div>
    <div class="dec-selects"><label class="small">Failed part<select id="tfPart"><option value="">Choose</option>${Object.entries(PART).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
      <label class="small">How<select id="tfHow"><option value="">Choose</option>${Object.entries(HOW).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn" id="tfCheck">Check</button><button class="btn quiet" id="tfNew">New fault</button></div><div id="tfOut" aria-live="polite" style="margin-top:14px"></div>`;
  mountBench($('#tfBench', root), c, help);
  $('#tfNew', root).onclick = () => faultTool(root);
  $('#tfCheck', root).onclick = () => {
    const part = $('#tfPart', root).value, how = $('#tfHow', root).value, f = c.fault;
    if (!part || !how) { $('#tfOut', root).textContent = 'Choose a part and how it failed.'; return; }
    const right = part === f.part && how === f.how;
    if (right) bumpStreak();
    $('#tfOut', root).innerHTML = right
      ? `<div class="note good"><h3>Found it</h3>The ${PART[f.part]} is ${HOW[f.how]}${f.ohms ? `: ${f.ohms} Ω instead of ${c.r1} Ω` : ''}.</div>`
      : `<div class="note bad"><h3>Not that one</h3>${part === f.part ? 'Right part, but it failed a different way.' : 'Work out what each part should read, then look for the one that does not match.'} Keep measuring.</div>`;
  };
}

function carTool(root, id = CAR_IDS[0]) {
  const c = practiceCar(id), f = c.fault, parts = carParts(c);
  root.innerHTML = `<h2>Car bench</h2><p>One part of this ${c.volts} V circuit has failed. Find it with the meter, then say how it failed.</p>${CAR_DANGER}
    <div class="dec-selects"><label class="small">Circuit<select id="cPick">${CAR_IDS.map(k => `<option value="${k}"${k === id ? ' selected' : ''}>${esc(carCircuit(k).name)}</option>`).join('')}</select></label></div>
    <p><b>${esc(symptom(c))}</b> ${esc(c.good)}</p><div id="cBench"></div>
    <div class="dec-selects"><label class="small">Failed part<select id="cPart"><option value="">Choose</option>${parts.map(p => `<option value="${p.id}">${p.id} (${esc(p.name)})</option>`).join('')}</select></label>
      <label class="small">How<select id="cHow"><option value="">Choose</option>${carWays(c).map(k => `<option value="${k}">${CAR_HOW[k]}</option>`).join('')}</select></label></div>
    <div class="row"><button class="btn" id="cCheck">Check</button><button class="btn quiet" id="cNew">New fault</button></div><div id="cOut" aria-live="polite" style="margin-top:14px"></div>`;
  mountCarBench($('#cBench', root), c, help);
  $('#cPick', root).onchange = e => { carTool(root, e.target.value); $('#cPick', root).focus(); };
  $('#cNew', root).onclick = () => { carTool(root, id); $('#cNew', root).focus(); };
  $('#cCheck', root).onclick = () => {
    const part = $('#cPart', root).value, how = $('#cHow', root).value, right = part === f.part && how === f.how, name = `${f.part} (${parts.find(p => p.id === f.part).name})`;
    if (!part || !how) { $('#cOut', root).textContent = 'Choose a part and how it failed.'; return; }
    if (right) bumpStreak();
    $('#cOut', root).innerHTML = right
      ? `<div class="note good"><h3>Found it</h3>${esc(name)}: ${CAR_HOW[f.how]}${f.ohms ? `, ${f.ohms} Ω where there should be almost none` : ''}.${/^F/.test(f.part) ? ' In a real car, find out why a fuse blew before you replace it.' : ''}</div>`
      : `<div class="note bad"><h3>Not that one</h3>${part === f.part ? 'Right part, but it failed a different way.' : 'Measure at the part that is misbehaving first, then find which side loses the voltage.'} Keep measuring.</div>`;
  };
}

function ohmProblem() {
  const mA = pick([2, 4, 5, 8, 10, 15, 20, 25, 40, 50]), R = pick([100, 120, 150, 200, 220, 330, 470, 680, 1000]);
  const V = mA * R / 1000, P = V * mA / 1000, ask = pick(['V', 'I', 'R', 'P']);
  const n = canonical;
  return {
    V: { q: `${mA} mA flows through ${R} Ω. What is the voltage across it?`, unit: 'V', a: V, w: `V = I × R = ${n(mA / 1000)} A × ${R} Ω = ${n(V)} V` },
    I: { q: `${n(V)} V is across ${R} Ω. What current flows?`, unit: 'mA', a: mA, w: `I = V ÷ R = ${n(V)} V ÷ ${R} Ω = ${n(mA / 1000)} A = ${mA} mA` },
    R: { q: `${n(V)} V drives ${mA} mA through a part. What is its resistance?`, unit: 'Ω', a: R, w: `R = V ÷ I = ${n(V)} V ÷ ${n(mA / 1000)} A = ${R} Ω` },
    P: { q: `${n(V)} V is across a part and ${mA} mA flows. How much power is that?`, unit: 'mW', a: P * 1000, w: `P = V × I = ${n(V)} V × ${n(mA / 1000)} A = ${n(P)} W = ${n(P * 1000)} mW` },
  }[ask];
}
function ohmTool(root, score = { right: 0, total: 0 }) {
  const p = ohmProblem();
  root.innerHTML = `<h2>Ohm's law drill</h2><p>${score.total ? `${score.right} of ${score.total} right so far.` : 'Any unit is fine: 0.02 A and 20 mA both count.'}</p>
    <form><label class="slot"><span class="ask" style="margin:0">${esc(p.q)}</span><input type="text" inputmode="text" autocomplete="off" autocapitalize="off" placeholder="Answer in ${p.unit}"></label>
    <div class="row"><button class="btn">Check</button></div></form><div aria-live="polite" class="out" style="margin-top:14px"></div>`;
  $('form', root).onsubmit = e => {
    e.preventDefault();
    const raw = $('input', root).value, t = tidyNumber(raw, p.unit), out = $('.out', root);
    if (!t.ok) { out.textContent = `Type a number, in ${p.unit} or with its unit.`; return; }
    const value = Number(t.text), right = Number.isFinite(value) && Math.abs(value - p.a) <= Math.abs(p.a) * 0.01;
    score.total++; if (right) { score.right++; bumpStreak(); }
    $('form button', root).disabled = true; $('input', root).readOnly = true;
    out.innerHTML = `<div class="note ${right ? 'good' : 'bad'}"><h3>${right ? 'Right' : 'Not quite'}</h3><p class="work">${esc(p.w)}</p></div><button class="btn quiet">Next problem</button>`;
    $('button', out).onclick = () => { ohmTool(root, score); $('input', root).focus(); };
    $('button', out).focus();
  };
}

function bandTool(root) {
  root.innerHTML = `<h2>Resistor decoder</h2><p>Set the colors to read a value, or type a value to see its colors.</p>
    <div class="dec-selects"><label class="small">Bands<select id="bCount"><option value="4">4 bands</option><option value="5">5 bands</option></select></label></div>
    <div id="bPic"></div><div class="dec-selects" id="bSel"></div><p class="big" id="bOut" aria-live="polite"></p><p class="muted small" id="bRange"></p>
    <form id="bForm"><label class="slot"><span>Value to colors, such as 4.7k or 220</span><input type="text" autocomplete="off" autocapitalize="off"></label><button class="btn quiet">Show colors</button><p id="bMsg" class="small" aria-live="polite" style="margin:10px 0 0"></p></form>`;
  let bands = ['yellow', 'violet', 'red', 'gold'];
  const mult = [...COLORS, 'gold', 'silver'];
  const draw = () => {
    const last = bands.length - 1;
    const names = bands.map((_, i) => i === last ? 'Tolerance' : i === last - 1 ? 'Multiplier' : `Digit ${i + 1}`);
    const opts = i => i === last ? Object.keys(TOLERANCE) : i === last - 1 ? mult : COLORS;
    $('#bCount', root).value = bands.length;
    $('#bPic', root).innerHTML = bandSVG(bands);
    $('#bSel', root).innerHTML = bands.map((b, i) => `<label class="small">${names[i]}<select data-b="${i}">${opts(i).map(c => `<option${c === b ? ' selected' : ''}>${c}</option>`).join('')}</select></label>`).join('');
    $$('[data-b]', root).forEach(s => { s.onchange = () => { const i = +s.dataset.b; bands[i] = s.value; draw(); $(`[data-b="${i}"]`, root).focus(); }; });
    const { ohms, tolerance } = decodeBands(bands), d = ohms * tolerance / 100;
    $('#bOut', root).textContent = `${formatOhms(ohms)} ±${tolerance}%`;
    $('#bRange', root).textContent = `A good one measures between ${formatOhms(ohms - d)} and ${formatOhms(ohms + d)}.`;
  };
  $('#bCount', root).onchange = e => { bands = e.target.value === '5' ? ['brown', 'black', 'black', 'red', 'brown'] : ['yellow', 'violet', 'red', 'gold']; draw(); };
  $('#bForm', root).onsubmit = e => {
    e.preventDefault();
    const t = tidyNumber($('#bForm input', root).value, 'Ω'), n = Number(t.text), msg = $('#bMsg', root);
    if (!t.ok || !(n >= 0.1 && n <= 99e8)) { msg.textContent = 'Type a resistance from 0.1 Ω upward, such as 330, 4.7k or 1M.'; return; }
    bands = encodeOhms(n); draw();
    const got = decodeBands(bands).ohms;
    msg.textContent = Math.abs(got - n) > n * 1e-6 ? `Four bands hold two digits, so this shows the nearest: ${formatOhms(got)}.` : `${formatOhms(got)}: ${bands.join(', ')}.`;
  };
  draw();
}
