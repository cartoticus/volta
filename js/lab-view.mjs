/* The lab screen: a board the learner wires by tapping terminals, a meter, and one step at a
   time. The simulation is in board.mjs and the labs themselves in labs.mjs. */
import { $, $$, esc, announce, toast, DANGER, POE_DANGER } from './ui.mjs';
import { SYMBOL, BAND, figure } from './figures.mjs';
import { formatOhms } from './circuit.mjs';
import { tidyNumber } from './numeric.mjs';
import { bumpStreak } from './arc.mjs';
import { REAL_CARE, context, stationOf } from './labs.mjs';
import { mountDial } from './meter-view.mjs';
import { mountBread } from './bread-view.mjs';
import { mountSolder } from './solder-view.mjs';
import { mountHouse, mountScope, mountSupply } from './ac-view.mjs';
import { mountMatch, mountPath, mountSplit, mountThree } from './master-view.mjs';
import { mountLockout, mountStarter, mountTransfer } from './equipment-view.mjs';
import { mountLink, mountRun, mountSite, mountSystem } from './cctv-view.mjs';
import { mountBar, mountBeam, mountBolt, mountGauge, mountJob, mountMachine, mountScale, mountScene } from './mech-view.mjs';
import { manualNote, mountWalk } from './service-view.mjs';
import { holeName, stripOf } from './breadboard.mjs';
import { NAME, advance, findWire, glow, hot, jackFor, partOf, replacePart, shortPath, stillBlows, stillShort, stress, terminalName, terminals } from './board.mjs';

/* ---- which labs have been done; practice only, never credit ---- */
const KEY = 'volta.labs.v1';
let memory = {};
export const labsDone = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return memory; } };
const store = d => { memory = d; try { localStorage.setItem(KEY, JSON.stringify(d)); } catch { /* kept in memory for this visit */ } };
export const resetLabs = () => store({});

const X = [95, 265], ROW = 88, WIRE = ['#6fd3a4', '#f3cf3a', '#7fb2ff', '#e58cd8', '#e8935a', '#c3c8cc'];
/* The dial: name, symbol, unit and digits. */
const FULL = { off: ['Off', 'off'], volts: ['DC volts', 'dcv', 'V', 2], mv: ['DC mV', 'mv', 'mV', 1], ohms: ['Ohms', 'ohms', 'Ω', 1], cont: ['Continuity', 'cont', 'Ω', 1], diode: ['Diode', 'diode', 'V', 2],
  cap: ['Capacitance', 'cap', 'µF', 1], temp: ['Temperature', 'temp', '°C', 0], ua: ['Microamps', 'ua', 'µA', 1], amps: ['Milliamps', 'ma', 'mA', 2], a10: ['Amps', 'a10', 'A', 2],
  acv: ['AC volts', 'acv', 'V AC', 1], hz: ['Frequency', 'hz', 'Hz', 1], ncv: ['Non-contact', 'ncv'], clamp: ['Clamp', 'clamp', 'A AC', 2] };
const RING = ['off', 'volts', 'mv', 'ohms', 'cont', 'diode', 'cap', 'temp', 'ua', 'amps', 'a10'];      // clockwise; a lab uses all of them or a few
const MODEL = { solder: 'The joint is a simplified model. Real heating times depend on the iron, the pad and the part.', scope: 'The wave is a perfect sine wave. Real signals carry some noise.',
  house: 'The circuit is a simplified model. Real currents depend on the wiring, the skin and the shoes, and real devices take a little time to act.', supply: 'The parts are simplified models. A real transformer and real diodes lose a little more voltage under load.',
  split: 'The loads are plain resistances. Real lamps, motors and electronics behave less evenly, and fail.', path: 'The wires are plain resistances with typical values. Real currents depend on their length and size, and on the soil.',
  three: 'The voltages are exact. Real supplies are a few percent higher or lower.', match: 'Real breakers and wires heat up over time. The wire ratings here already include every correction.',
  lock: 'The steps are one example. A real machine has its own written steps, and only trained people follow them.', starter: 'The readings are ideal. On real equipment a broken wire can give a misleading voltage.', transfer: 'The model shows what is joined to what. A real generator would often stall or trip on such a load, but nobody can count on that.',
  site: 'The view is worked out for a flat plan and a perfect lens. Real lenses bend the picture at its edges.', link: 'The distances are typical figures for HD cameras. Real ones depend on the camera, the cable and the plugs.',
  run: 'The camera draws a steady current. Many real ones draw more when their voltage falls.', system: 'Each part is either good or bad. Real faults can come and go.',
  scale: 'Gravity is rounded to 9.8 on the Earth and 1.6 on the Moon.', scene: 'The object is a box, and the air is left out. The arrows show direction, not size.', beam: 'The bar has no weight of its own here. A real one does.', machine: 'There is no friction here. A real machine needs more effort.',
  bar: 'A simplified metal: a straight line up to yield, and a flatter one after it. The stretch is drawn far too large, so that you can see it.', job: 'Typical values for one grade of each material. A real choice uses the data sheet, and the price.',
  bolt: 'One bolt, one pair of faces and a friction of 0.2 between them. Real clamp force can be off by a quarter. Do not use these numbers for a real joint.', gauge: 'The caliper is perfect here. A real reading is off by a little.',
  walk: 'One typical car, drawn simply. On another car the parts sit elsewhere, and some steps, tools and values differ.' };
const TOOLS = { ncv: ['Tester tip', ''], clamp: ['Clamp', 'Second wire'] };      // what the probe buttons are called on these settings

export function labCards(labs) {
  const done = labsDone();
  return labs.map(l => `<article class="mod"><div><h3>${esc(l.title)}</h3><p>${esc(l.goal)}</p>${l.theory ? `<p class="st danger"><b>${l.poe ? 'Above 24 V' : 'Dangerous voltage'}, on screen only.</b></p>` : ''}<p class="st${done[l.id] ? '' : ' wait'}">${done[l.id] ? 'Practiced. Values change each time.' : l.time ? `About ${l.time} minutes` : 'No time limit, no steps'}</p></div>
    <button class="btn${done[l.id] ? ' quiet' : ''}" data-lab="${esc(l.id)}">${l.steps.length ? (done[l.id] ? 'Practice again' : 'Start lab') : 'Open board'}<span class="sr">: ${esc(l.title)}</span></button></article>`).join('');
}

/** opts: {lessonTitle, sources (html), meter (data/meter.json, or null), next (lab), start (a station to open at), onBack, onLesson, onGuide, onNext(id)} */
export function mountLab(root, lab, opts) {
  const measured = new Set(), modes = lab.modes || ['volts', 'amps', 'ohms'], guide = !!lab.guide, ring = modes.every(m => RING.includes(m)) ? RING : modes, live = ring === RING ? RING.filter(m => m === 'off' || modes.includes(m)) : modes, free = !lab.steps.length, done = new Set();
  const onBread = !!lab.bread;      // a breadboard, in place of loose parts and wires
  const own = { solder: mountSolder, scope: mountScope, house: mountHouse, supply: mountSupply, split: mountSplit, path: mountPath, three: mountThree, match: mountMatch, lock: mountLockout, starter: mountStarter, transfer: mountTransfer, site: mountSite, link: mountLink, run: mountRun, system: mountSystem, scale: mountScale, scene: mountScene, beam: mountBeam, machine: mountMachine, bar: mountBar, job: mountJob, bolt: mountBolt, gauge: mountGauge, walk: mountWalk }[lab.bench];      // a bench of its own, in place of a circuit: no wires and no meter
  let bread, bench, board, at, station = 0, tool, from = null, step = 0, misses = 0, undo = null, ctx, spoken = '', speakTimer;
  const has = type => board.parts.some(p => p.type === type);
  /** Puts a board on the bench. The meter stays as the learner left it, apart from the probes. */
  function load(next) {
    const old = board?.meter;
    board = next; from = undo = null; measured.clear();
    Object.assign(board.meter, old ? { mode: old.mode, jack: old.jack, blown: old.blown, why: old.why } : { mode: modes[0], jack: lab.jacks ? 'V' : null });
    at = Object.fromEntries(board.parts.map((p, i) => [p.id, [X[i % 2], 46 + Math.floor(i / 2) * ROW]]));
    tool = guide || board.wires.length || !has('switch') ? 'red' : 'wire';
    $('#labSvg', root)?.setAttribute('viewBox', `0 0 360 ${46 + Math.floor((board.parts.length - 1) / 2) * ROW + 44}`);
    $('#labSwitch', root).hidden = !has('switch');
  }

  root.innerHTML = `<div class="lab" data-lab-open="${esc(lab.id)}">
    <button class="btn quiet" id="labBack">All labs</button>
    <div class="view-head"><h1>${esc(lab.title)}</h1><p>${esc(lab.goal)}</p></div>
    ${lab.danger ? `<p class="lab-danger">${lab.poe ? `<b>ABOVE 24 V: ${esc(lab.danger)}.</b> On screen only.` : `<b>DANGER: ${esc(lab.danger)}.</b> On screen only. Never do this for real.`}</p>` : ''}${lab.poe ? POE_DANGER : lab.theory ? DANGER : ''}${lab.job ? manualNote() : ''}<div class="note ai-notice"><b>Reviewed by AI only.</b> No qualified person has checked this lab, so it may contain mistakes.${free ? '' : ' Its sources are listed at the end.'}</div>
    <div class="lab-grid">
      <section id="labStep" class="lab-step" aria-label="Current step"${free ? ' hidden' : ''}></section>
      <section class="bench" aria-label="Lab board">
        ${lab.diagram ? figure(lab.diagram) : ''}${onBread ? '<div id="labBread"></div>' : own ? '<div id="labOwn"></div>' : '<svg class="bench-svg" id="labSvg" role="group" aria-label="Parts and terminals"></svg>'}
        <div id="labShort" role="alert"></div>
        <p class="small lab-say" id="labSay" role="status"></p>
        ${onBread || own ? '' : `<div class="seg lab-tools" role="group" aria-label="What a tap does">${lab.wiring === false ? '' : '<button type="button" data-tool="wire">Wire</button>'}<button type="button" data-tool="red">Red probe</button><button type="button" data-tool="black">Black probe</button></div>`}
        <div class="bench-ctl pair"${own ? ' hidden' : ''}>
          <button type="button" class="btn quiet" id="labSwitch"></button>
          <button type="button" class="btn quiet" id="labClear">Clear probes</button>
        </div>
        <div class="row" id="labPress"></div>
        <div class="row" id="labFix"></div>
      </section>
      <section class="bench lab-meter" aria-label="Multimeter"${own ? ' hidden' : ''}>
        <p class="lab-why" id="labWhy"></p><div class="meter-box" id="labLcd" role="group" aria-label="Meter"></div>
        <p class="small muted lab-turn">Tap the left or right side of the dial to turn it that way. Tap a symbol to see what it is for.${lab.jacks ? ' Tap a jack to move the red lead.' : ring === RING ? ' The dial skips the dim settings, which this lab does not use. The red lead moves to the right jack by itself here. On a real meter you move it.' : ''}</p>
      </section>
      <section class="bench lab-lists" aria-label="Parts and wires"${onBread || own ? ' hidden' : ''}>
        <details class="lab-more"><summary>Parts</summary><ul id="labParts"></ul></details>
        <details class="lab-more"${lab.wiring === false ? ' hidden' : ''}><summary>Wires (<span id="labCount"></span>)</summary><ul id="labWires"></ul></details>
      </section>
    </div>
    <div class="row"><button class="btn quiet" id="labAgain">${free ? 'Clear the board' : 'Start over with new values'}</button>${lab.guide ? '<button class="btn quiet" id="labGuide">Read the guide</button>' : ''}${opts.lessonTitle ? `<button class="btn quiet" id="labLesson">Read the lesson: ${esc(opts.lessonTitle)}</button>` : ''}</div>
    <p class="small muted lab-model">${own ? MODEL[lab.bench] : 'The board is a simplified model. Real parts vary, and a real lamp changes resistance as it heats up.'}</p>
    ${lab.real ? `<details class="lab-real"><summary>Do it with real parts (optional)</summary>
      <div class="note bad"><h3>Before you start</h3><p>${esc(lab.real.care || REAL_CARE)}</p><p>${esc(lab.real.note)}</p><p><b>Only AI has reviewed these steps.</b> If you are unsure about any of them, stay with the simulation or ask a qualified person.</p></div>
      <div class="read"><h3>What you need</h3><ul>${lab.real.need.map(x => `<li>${esc(x)}</li>`).join('')}</ul><h3>What to do</h3><ol>${lab.real.steps.map(x => `<li>${esc(x)}</li>`).join('')}</ol></div></details>` : ''}
    ${lab.theory ? `<p class="note"><b>There is no real-parts version of this lab.</b> ${lab.poe ? 'Power over Ethernet is above the 24 V limit for practice here.' : 'Work at this voltage is for licensed electricians and other qualified workers.'}</p>` : lab.real || free ? '' : `<p class="note"><b>This lab is on the screen only.</b>${lab.bench === 'scope' ? ' Hands-on work in VOLTA uses DC.' : ''}</p>`}
    ${free ? '' : `<div class="read sources"><h3>Sources</h3><p class="small muted">These cover the ideas in this lab. The lab steps and part values are VOLTA's own.</p>${opts.sources}</div>`}
  </div>`;
  const banner = $('.lab-danger', root); if (banner) banner.style.setProperty('--head', `${document.querySelector('header.top')?.offsetHeight || 0}px`);      // it stays in view right under the page header
  const say = text => { $('#labSay', root).textContent = text; };

  /* ---- drawing ---- */
  const SPOT = { a: [-48, 0], b: [48, 0], base: [-48, 0], collector: [48, -26], emitter: [48, 26] };
  const spot = t => { const [id, side] = t.split('.'), [x, y] = at[id]; return [x + SPOT[side][0], y + SPOT[side][1]]; };
  const wirePath = w => {
    const [x1, y1] = spot(w.a), [x2, y2] = spot(w.b), d = Math.hypot(x2 - x1, y2 - y1), sag = 14 + d * 0.16;
    if (x1 === x2) {                     // same column: bow aside, or it would seem to touch the terminals between
      const left = x1 < X[0] || (x1 > 180 && x1 < X[1]), out = (left ? -1 : 1) * (12 + d * 0.12);
      return `M${x1} ${y1}C${x1 + out} ${y1 + (y2 - y1) * 0.25} ${x1 + out} ${y2 - (y2 - y1) * 0.25} ${x2} ${y2}`;
    }
    return `M${x1} ${y1}C${x1 + (x2 - x1) * 0.2} ${y1 + sag} ${x1 + (x2 - x1) * 0.8} ${y2 + sag} ${x2} ${y2}`;
  };
  const value = p => ({ battery: board.tripped ? 'shut off' : `${p.volts} V`, resistor: p.bands ? 'see bands' : p.hidden ? '? Ω' : formatOhms(p.ohms || 0), lamp: p.watts >= 40 ? `${p.watts} W` : `${p.ohms} Ω`, led: p.vf ? `LED, ${p.vf} V` : 'LED', transistor: 'NPN', button: p.pressed ? 'held down' : 'not pressed', fuse: '250 mA fuse', capacitor: `${Math.round(p.farads * 1e6)} µF`, diode: 'diode', motor: 'motor', thermocouple: 'on heat sink', outlet: `${p.volts} V AC`, joint: 'solder joint', switch: board.closed ? 'closed' : 'open' }[p.type]);
  const body = p => {
    if (p.bands) return `<path class="w" d="M-30 0H30"/><rect class="body" x="-27" y="-11" width="54" height="22" rx="7"/>${p.bands.map((c, i) => `<rect x="${[-20, -9, 2, 16][i]}" y="-11" width="6" height="22" fill="${BAND[c]}"/>`).join('')}`;
    if (p.type === 'transistor') return `${SYMBOL.transistor}<path class="w" d="M9 -24V-26H48M9 24V26H48"/>`;
    if (p.type === 'button') return SYMBOL[p.pressed ? 'buttonIn' : 'button'];
    return SYMBOL[p.type === 'switch' ? (board.closed ? 'switchClosed' : 'switchOpen') : p.type];
  };
  const toolName = t => (t === 'wire' ? 'Wire' : TOOLS[board.meter.mode]?.[t === 'red' ? 0 : 1] ?? (t === 'red' ? 'Red probe' : 'Black probe'));
  function paint() {
    if (own) { bench.paint(); return; }
    if (onBread) bread.paint(id => glow(board, ctx.view, id)); else { drawBoard(); drawLists(); }
    drawControls(); alarm(); readout();
  }
  function drawBoard() {
    const focus = document.activeElement?.dataset?.t, m = board.meter;
    const path = board.tripped ? (shortPath(board) || []).map(x => x.wire) : [];
    $('#labSvg', root).innerHTML = board.parts.map(p => {
      const [x, y] = at[p.id];
      return `<g transform="translate(${x} ${y})">${/lamp|led/.test(p.type) ? `<circle class="lamp-glow" data-glow="${p.id}" r="25" opacity="0"/>` : ''}<path class="w" d="M-48 0H-30${p.type === 'transistor' ? '' : 'M30 0H48'}"/>${body(p)}
        ${p.damaged ? '<path class="bad" d="M-12 -12L12 12M12 -12L-12 12"/>' : ''}
        ${p.type === 'battery' ? '<text x="-24" y="-9" text-anchor="middle">+</text><text x="24" y="-9" text-anchor="middle">−</text>' : /^(capacitor|thermocouple)$/.test(p.type) ? '<text x="-16" y="-9" text-anchor="middle">+</text>' : p.type === 'joint' ? '<text x="-24" y="-9" text-anchor="middle" class="small">pad</text><text x="24" y="-9" text-anchor="middle" class="small">leg</text>' : ''}
        </g>`;
    }).join('')
      + board.wires.map((w, i) => `<g class="lab-wire${path.includes(w) ? ' short-wire' : ''}" data-w="${i}"><path class="lab-hit" d="${wirePath(w)}"/><path d="${wirePath(w)}" stroke="${WIRE[i % WIRE.length]}"/></g>`).join('')
      + board.parts.map(p => `<g class="lab-label" transform="translate(${at[p.id].join(' ')})"><text x="${p.type === 'transistor' ? -22 : 0}" y="${p.type === 'button' ? -25 : -22}" text-anchor="middle" class="tag">${esc(p.id)}</text><text x="${p.type === 'transistor' ? -22 : 0}" y="29" text-anchor="middle" class="small">${esc(value(p))}</text></g>`).join('')
      + board.parts.filter(p => p.type === 'battery' && board.tripped).map(p => `<g class="short-bolt" transform="translate(${at[p.id][0]} ${at[p.id][1]})"><circle r="15"/><path d="M3 -10L-6 2H-1L-3 10L6 -2H1Z"/></g>`).join('')
      + board.parts.flatMap(terminals).map(t => {
        const [redName, blackName] = TOOLS[m.mode] ? ['here', '2nd'] : ['red', 'black'], [x, y] = spot(t), red = m.red === t, black = m.black === t, joined = board.wires.filter(w => w.a === t || w.b === t).map(w => terminalName(board, w.a === t ? w.b : w.a));
        const label = `${terminalName(board, t)}${joined.length ? `, wired to ${joined.join(' and ')}` : ', no wire'}${red ? `, ${toolName('red').toLowerCase()} here` : ''}${black ? `, ${toolName('black').toLowerCase()} here` : ''}${from === t ? ', wire started here' : ''}`;
        return `<g class="tp${red ? ' red' : ''}${black ? ' black' : ''}${from === t ? ' from' : ''}" data-t="${t}" role="button" tabindex="0" aria-label="${esc(label)}"><circle class="hit" cx="${x}" cy="${y}" r="25"/><circle class="ring" cx="${x}" cy="${y}" r="8.5"/>${red || black ? `<text class="probe-tag" x="${x}" y="${y - 14}" text-anchor="middle">${red ? redName : ''}${red && black ? '/' : ''}${black ? blackName : ''}</text>` : ''}</g>`;
      }).join('');
    $$('[data-t]', root).forEach(g => {
      g.onclick = () => tap(g.dataset.t);
      g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(g.dataset.t); } };
    });
    $$('[data-w]', root).forEach(g => { g.onclick = () => { if (tool === 'wire') cut(+g.dataset.w); }; });
    if (focus) $(`[data-t="${focus}"]`, root)?.focus({ preventScroll: true });
    $$('[data-tool]', root).forEach(b => { b.setAttribute('aria-pressed', String(b.dataset.tool === tool)); b.textContent = toolName(b.dataset.tool); b.hidden = !b.textContent; });
  }
  const fixWord = p => (p.type === 'joint' ? 'Resolder' : 'Replace');
  const packSwitch = () => (onBread ? `Turn the battery pack ${board.closed ? 'off' : 'on'}` : board.closed ? 'Open switch' : 'Close switch');
  function drawControls() {
    $('#labSwitch', root).textContent = packSwitch();
    const held = document.activeElement?.dataset?.press;
    $('#labPress', root).innerHTML = board.parts.filter(p => p.type === 'button').map(p => `<button type="button" class="btn quiet" data-press="${p.id}">${p.pressed ? 'Let go of' : 'Hold down'} ${p.id}</button>`).join('');
    $$('[data-press]', root).forEach(b => { b.onclick = () => { const p = partOf(board, b.dataset.press); p.pressed = !p.pressed; say(''); change(); }; });
    if (held) $(`[data-press="${held}"]`, root)?.focus({ preventScroll: true });
    $('#labFix', root).innerHTML = board.parts.filter(p => p.damaged).map(p => `<button class="btn" data-swap="${p.id}">${fixWord(p)} ${p.id}</button>`).join('');
    $$('[data-swap]', root).forEach(b => { b.onclick = () => swap(b.dataset.swap); });
  }
  function drawLists() {
    const swaps = board.parts.filter(p => p.damaged || (lab.repair && step > 0 && p.type !== 'battery'));
    $('#labParts', root).innerHTML = board.parts.map(p => `<li><span><b>${esc(p.id)}</b>, ${NAME[p.type]}${/^(diode|motor|joint)$/.test(p.type) || (p.type === 'led' && !p.vf) ? '' : `, ${p.bands ? `bands ${esc(p.bands.join(', '))}` : esc(value(p))}`}</span>${swaps.includes(p) && !p.damaged ? `<button class="btn quiet" data-swap="${p.id}">${fixWord(p)}<span class="sr"> ${p.id}</span></button>` : ''}</li>`).join('');
    $('#labCount', root).textContent = board.wires.length;
    $('#labWires', root).innerHTML = board.wires.map((w, i) => `<li><span>${esc(terminalName(board, w.a))} to ${esc(terminalName(board, w.b))}</span><button class="btn quiet" data-cut="${i}">Remove<span class="sr"> wire ${esc(terminalName(board, w.a))} to ${esc(terminalName(board, w.b))}</span></button></li>`).join('') || '<li>No wires yet.</li>';
    $$('[data-cut]', root).forEach(b => { b.onclick = () => { cut(+b.dataset.cut); $('.lab-more:last-of-type summary', root).focus(); }; });
  }
  /** The short circuit notice: that it happened, why, and how to go on. It stays until the reset. */
  function alarm() {
    const m = board.meter, box = $('#labShort', root), n = lab.steps.length, on = free ? 'Carry on with your circuit.' : `Carry on with step ${Math.min(step + 1, n)}.`;
    const notice = (id, title, what, { why, fix }, still, button) => `<div class="short-note" id="${id}"><h3><svg viewBox="-16 -16 32 32" aria-hidden="true"><circle r="15"/><path d="M3 -10L-6 2H-1L-3 10L6 -2H1Z"/></svg>${title}</h3><p>${what}</p>
      <h4>Why it happened</h4><p>${esc(why)}</p><h4>How to continue</h4>
      <ol><li${still ? '' : ' class="done"'}>${esc(fix)} <b class="short-state">${still ? 'Not fixed yet.' : '✓ Fixed.'}</b></li><li>${button}</li><li>${on}</li></ol></div>`;
    const html = `${board.tripped ? notice('shortPack', 'Short circuit', 'The battery pack shut itself off, so there is no voltage until you reset it. A real battery would get dangerously hot.', board.short, stillShort(board), `<button type="button" class="btn" id="labTrip"${stillShort(board) ? ' disabled' : ''}>Reset the battery pack</button>`) : ''}
      ${m.blown ? notice('shortFuse', "The meter's fuse blew", 'Too much current went through the meter. Until the fuse is replaced, the current settings do not work.', m.why, stillBlows(board), `<button type="button" class="btn" id="labFuse"${stillBlows(board) ? ' disabled' : ''}>Replace the meter fuse</button>`) : ''}`.trim();
    if (box.dataset.html === html) return;
    const before = $$('.short-note', box).map(x => x.id); box.dataset.html = html; box.innerHTML = html;
    const fresh = $$('.short-note', box).find(x => !before.includes(x.id)); if (fresh) { fresh.classList.add('fresh'); fresh.scrollIntoView({ block: 'nearest' }); }
    const trip = $('#labTrip', box), fuse = $('#labFuse', box), after = text => { say(`${text} ${on}`); change(); $('#labClear', root).focus({ preventScroll: true }); };
    if (trip) trip.onclick = () => { board.tripped = false; board.short = null; after('The battery pack is back on.'); };
    if (fuse) fuse.onclick = () => { m.blown = false; m.why = null; after('There is a new fuse in the meter.'); };
  }
  const place = probe => (onBread ? `hole ${holeName(board.bread.probe[probe])}` : terminalName(board, board.meter[probe]));
  function readout() {
    const { view } = ctx, m = board.meter, r = view.meter, [, , unit, digits] = FULL[m.mode], point = m.mode === 'ncv' || m.mode === 'clamp', name = FULL[m.mode][0];
    const big = { none: '- - -', off: '\u00a0', jack: 'LEAD', live: m.mode === 'cap' ? 'CHARGED' : 'POWER ON', open: 'OL', beside: 'OL', blown: 'FUSE' }[r.kind] ?? (m.mode === 'ncv' ? (r.value ? 'VOLTAGE ~' : 'quiet') : `${r.value.toFixed(digits)} ${unit}${r.beep ? ' BEEP' : ''}`);
    const dead = board.tripped && r.kind === 'value' && !r.value && ['volts', 'mv', 'ua', 'amps', 'a10'].includes(m.mode);      // a true zero, but not for the reason the learner expects
    const why = dead ? 'Zero, because the battery pack has shut itself off. Reset it, then measure again.' : { none: point ? `Choose ${toolName('red')} and tap a terminal` : 'Place both probes', off: 'The meter is off', jack: 'The red lead is in the wrong jack for this setting', live: m.mode === 'cap' ? 'The capacitor is still charged. Drain it first.' : `There is voltage here. Make it dead before using this setting.`,
      beside: 'Something else is wired across it. Take that away first.', blown: 'The meter fuse has blown' }[r.kind] ?? (point ? `${name}: ${m.mode === 'clamp' ? 'around the wire at' : 'held at'} ${terminalName(board, m.red)}${m.mode === 'clamp' && m.black ? ` and ${terminalName(board, m.black)}` : ''}` : `${name}: red on ${place('red')}, black on ${place('black')}`);
    const line = why.startsWith(`${name}: `) ? why : `${name}: ${why}`, box = $('#labWhy', root);
    if (box.textContent !== line) box.textContent = line;
    dial.set({ on: FULL[m.mode][1], display: big, jack: m.jack || jackFor(m.mode), leads: !TOOLS[m.mode] });
    $$('[data-glow]', root).forEach(g => g.setAttribute('opacity', String(Math.min(0.85, glow(board, view, g.dataset.glow) * 0.6))));
    const lit = board.parts.filter(p => /lamp|led/.test(p.type)).map(p => { const g = glow(board, view, p.id); return `${p.id} is ${g < 0.02 ? 'dark' : g < 0.6 ? 'dim' : 'lit'}.`; }).join(' ');
    const text = `Dial on ${name}. ${/none|off/.test(r.kind) ? '' : `Meter: ${big}.`} ${lit}`.trim();
    if (text !== spoken) { spoken = text; clearTimeout(speakTimer); speakTimer = setTimeout(() => announce(spoken), 700); }   // once it settles
  }

  /* ---- actions ---- */
  function change() {
    if (onBread) for (const probe of ['red', 'black']) { const h = board.bread.probe[probe]; board.meter[probe] = h ? stripOf(h) : null; }
    const said = stress(board), other = said.filter(x => !/^(Short circuit|The fuse inside the meter)/.test(x));      // those two get their own notice
    if (said.length) say(other.join(' '));
    ctx = context(board, measured);
    if (!said.length) { const h = hot(board, ctx.view)[0]; if (h) say(`${h.id} is running at ${h.watts.toFixed(2)} W. Common small resistors are rated for 0.25 W, so a real one would overheat.`); }
    paint(); check();
  }
  function tap(t) {
    say('');
    if (tool !== 'wire') { board.meter[tool] = t; if (!TOOLS[board.meter.mode]) tool = tool === 'red' ? 'black' : 'red'; change(); return; }      // red, then black, then red again
    if (!from) { from = t; say(`Wire started at ${terminalName(board, t)}. Tap where it should end.`); paint(); return; }
    if (from === t) { from = null; say('Wire cancelled.'); paint(); return; }
    const a = from, i = findWire(board, a, t); from = null;
    if (i >= 0) { cut(i); return; }
    board.wires.push({ a, b: t }); say(`Wired ${terminalName(board, a)} to ${terminalName(board, t)}.`); change();
  }
  function cut(i) {
    const [w] = board.wires.splice(i, 1), here = board, text = `Removed the wire from ${terminalName(board, w.a)} to ${terminalName(board, w.b)}. `;
    from = null; undo = w; change();
    if (board !== here) return;      // that finished a step, and the next one has its own parts
    say(text);
    const b = document.createElement('button'); b.className = 'btn quiet'; b.textContent = 'Undo';
    b.onclick = () => { if (undo && findWire(board, undo.a, undo.b) < 0) board.wires.push(undo); undo = null; say('Wire put back.'); change(); };
    $('#labSay', root).append(b);
  }
  function swap(id) {
    if (board.closed) { say(onBread ? 'Turn the battery pack off before you replace a part.' : 'Open the switch before you repair anything.'); return; }
    const p = partOf(board, id); replacePart(board, id); say(p.type === 'joint' ? `${id} heated again, with a little fresh solder.` : `New ${NAME[p.type]} fitted at ${id}.`); change();
  }
  $$('[data-tool]', root).forEach(b => { b.onclick = () => { tool = b.dataset.tool; from = null; say(tool === 'wire' ? 'Tap two terminals to join them. Tap a wire to remove it.' : TOOLS[board.meter.mode] ? `Tap a terminal for the ${toolName(tool).toLowerCase()}.` : `Tap a terminal to place the ${tool} probe.`); paint(); }; });
  function setMode(mode) {
    const was = TOOLS[board.meter.mode]; board.meter.mode = mode;
    if (was || TOOLS[mode]) { if (tool !== 'wire') tool = 'red'; if (was !== TOOLS[mode]) board.meter.red = board.meter.black = null; }      // a different tool in the hand
    say(''); change();
  }
  const dial = mountDial($('#labLcd', root), { ring: ring.map(m => FULL[m][1]), live: live.map(m => FULL[m][1]), names: Object.fromEntries(ring.map(m => [FULL[m][1], FULL[m][0]])), data: opts.meter, jacks: lab.jacks,
    onSet: id => setMode(live.find(m => FULL[m][1] === id)), onJack: jack => { board.meter.jack = jack; say(''); change(); } });
  $('#labSwitch', root).onclick = () => { board.closed = !board.closed; say(''); change(); };
  $('#labClear', root).onclick = () => { board.meter.red = board.meter.black = null; if (onBread) board.bread.probe = {}; tool = 'red'; say('Probes off the board.'); change(); };
  $('#labBack', root).onclick = opts.onBack;
  $('#labAgain', root).onclick = () => { mountLab(root, lab, { ...opts, start: '' }); $('#labAgain', root).focus({ preventScroll: true }); scrollTo(0, 0); };
  if (lab.guide) $('#labGuide', root).onclick = () => opts.onGuide(lab.steps[stationOf(lab, Math.min(step, lab.steps.length - 1))]?.at);
  if (opts.lessonTitle) $('#labLesson', root).onclick = opts.onLesson;

  /* ---- steps ---- */
  function check() {
    const s = lab.steps[step];
    if (s?.kind === 'do' && s.test(ctx)) advanceStep();
  }
  /** Makes step i the current one, with its own board on the bench. */
  function goTo(i) {
    step = i; misses = 0;
    if (i < lab.steps.length && stationOf(lab, i) !== station) { station = stationOf(lab, i); if (!lab.job) say(''); load(lab.steps[station].board(Math.random)); ctx = context(board, measured); }
  }
  function advanceStep(note = lab.steps[step].use || 'Done.') {
    const was = step, open = i => lab.steps.findIndex((s, n) => n >= i && !done.has(n));
    done.add(was);
    const next = open(was) >= 0 ? open(was) : open(0), over = next < 0;       // steps skipped by jumping ahead come round at the end
    goTo(over ? lab.steps.length : next);
    if (over) { const d = labsDone(); store({ ...d, [lab.id]: (d[lab.id] || 0) + 1 }); bumpStreak(); }
    drawStep(note, was + 1);
    toast(over ? 'Lab complete' : `Step ${was + 1} done`);
    paint();                        // a new step can bring new controls
    check();
  }
  function drawStep(note = '', after = 0) {
    if (free) return;
    const box = $('#labStep', root), s = lab.steps[step], n = lab.steps.length;
    if (!s) {
      box.innerHTML = `<div class="note good"><h3 tabindex="-1" id="labDone">Lab complete</h3>${note !== 'Done.' ? `<p class="work">${esc(note)}</p>` : ''}<p>${esc(lab.learned)}</p><p class="small muted">This is practice. Credit comes from the module's gate and reviews.</p></div>
        <div class="row">${opts.next ? `<button class="btn" id="labNext">Next lab: ${esc(opts.next.title)}</button>` : ''}</div>`;
      if (opts.next) $('#labNext', box).onclick = () => opts.onNext(opts.next.id);
      return;
    }
    box.innerHTML = `${note ? `<p class="small lab-ok"><b>Step ${after} done.</b>${note !== 'Done.' ? ` ${esc(note)}` : ''}</p>` : ''}<p class="phase">Step ${step + 1} of ${n}${s.name ? `: ${esc(s.name)}` : ''}</p><p class="ask">${esc(s.text)}</p>${s.show ? `<p class="ask-given"><b>${esc(s.show(board))}</b></p>` : ''}
      ${s.kind === 'answer' ? `<form><label class="slot"><span>Your answer, in ${s.unit} or with its unit</span><input type="text" autocomplete="off" autocapitalize="off"></label><button class="btn">Check</button></form>` : ''}
      ${s.kind === 'choice' ? s.options(board).map(o => `<button class="choice" data-o="${esc(o)}">${esc(o)}</button>`).join('') : ''}
      <div aria-live="polite" id="labOut"></div><button class="btn quiet" id="labHint">Show a hint</button>
      ${guide ? `<label class="small lab-jump">Go to a setting<select id="labJump">${lab.steps.map((x, i) => (x.at ? `<option value="${i}"${i === stationOf(lab, step) ? ' selected' : ''}>${esc(x.name)}${done.has(i) ? ' (done)' : ''}</option>` : '')).join('')}</select></label>` : ''}`;
    if (guide) $('#labJump', box).onchange = e => { goTo(+e.target.value); drawStep(); paint(); $('#labJump', root).focus(); };
    const out = $('#labOut', box), hint = (lead = '', extra = '') => { out.innerHTML = `<div class="note${lead ? ' bad' : ''}">${lead ? `<b>${lead}</b> ` : ''}${esc(s.hint)}${extra ? `<p class="work">${esc(extra)}</p>` : ''}</div>`; };
    $('#labHint', box).onclick = () => hint();
    if (s.kind === 'answer') $('form', box).onsubmit = e => {
      e.preventDefault();
      const t = tidyNumber($('input', box).value, s.unit), want = s.want(board);
      if (!t.ok) { out.textContent = `Type a number, in ${s.unit} or with its unit.`; return; }
      if (Math.abs(Number(t.text) - want) <= Math.abs(want) * s.tol) { advanceStep(s.work(board)); $('#labStep .ask, #labDone', root)?.scrollIntoView({ block: 'nearest' }); return; }
      misses++; hint('Not quite.', misses > 1 ? s.work(board) : '');
    };
    $$('[data-o]', box).forEach(b => { b.onclick = () => { if (b.dataset.o === s.want(board)) advanceStep(); else { b.disabled = !lab.repair; hint('Not that one.'); } }; });
  }

  if (onBread) { bread = mountBread($('#labBread', root), { board: () => board, probes: true, onChange: change, say }); $('#labFix', root).after($('.bb-list', root)); }
  load(lab.setup(Math.random));
  if (own) bench = own($('#labOwn', root), { board: () => board, onChange: change, say });
  const first = opts.start ? lab.steps.findIndex(s => s.at === opts.start) : 0;
  if (first > 0) goTo(first);
  drawStep(); change();
  if (has('capacitor') || lab.steps.some(s => s.board)) {
    const mine = $('#labLcd', root);
    let last = Date.now();
    const timer = setInterval(() => {
      if (!root.contains(mine)) { clearInterval(timer); return; }
      const now = Date.now(), dt = Math.min(1, (now - last) / 1000); last = now;
      if (dt <= 0 || !has('capacitor')) return;
      for (let i = 0; i < 5; i++) advance(board, dt / 5);
      if (board.parts.some(p => p.type === 'capacitor' && board.charge[p.id] < -1)) { change(); return; }   // backward: let it fail
      ctx = context(board, measured); readout(); check();
    }, 100);
  }
}
