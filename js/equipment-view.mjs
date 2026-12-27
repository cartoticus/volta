/* The benches for the second set of master electrician theory labs, on the screen only. Each has the same shape as the
   others: mount(root, {board, onChange, say}) returns {paint}. */
import { $, $$ } from './ui.mjs';
import { ladder } from './equipment-figures.mjs';
import { LOCK, POINTS, STREET, feeds, flipTransfer, lockStep, lockVolts, motorRuns, proven, settleStarter, starterVolts, testPoint } from './equipment.mjs';

const text = (x, y, s, cls = 'hs-num', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`, small = (x, y, s, anchor) => text(x, y, s, 'small', anchor);
const box = (x, y, w, h, cls = 'hs-block') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
const shell = (h, controls) => `<svg class="hs-svg" viewBox="0 0 340 ${h}" role="img"></svg><p class="small hs-words" role="status"></p>${controls}`;
const tools = list => `<div class="hs-tools">${list.map(([k, name]) => `<button type="button" class="btn quiet" data-do="${k}">${name || ''}</button>`).join('')}</div>`;
const wire = (d, live) => `<path class="${live ? 'hs-hot' : 'w faint'}" d="${d}"/>`;
function put(root, art, words) {
  const svg = $('.hs-svg', root), line = $('.hs-words', root);
  svg.innerHTML = art; svg.setAttribute('aria-label', words); if (line.textContent !== words) line.textContent = words;
}

/* ---- lockout of a conveyor ---- */
export function mountLockout(root, { board, onChange, say }) {
  root.innerHTML = shell(268, tools([['trace', 'Trace the sources'], ['stop', 'Press Stop'], ['switch:main'], ['switch:control'], ['lock', 'Lock and tag both'], ['wait', 'Wait for the capacitors'], ['try', 'Try to start it']])
    + `<fieldset class="hs-set"><legend>Tester</legend><p class="small">Touch it to one place at a time.</p><div class="hs-tools">${Object.entries(POINTS).map(([k, n]) => `<button type="button" class="btn quiet" data-test="${k}">${n[0].toUpperCase()}${n.slice(1)}</button>`).join('')}</div></fieldset>`);
  $$('[data-do]', root).forEach(b => { b.onclick = () => { say(lockStep(board().lock, b.dataset.do).text); onChange(); }; });
  $$('[data-test]', root).forEach(b => { b.onclick = () => { const l = board().lock, v = testPoint(l, b.dataset.test); say(`${POINTS[b.dataset.test][0].toUpperCase()}${POINTS[b.dataset.test].slice(1)}: ${v} V${v === LOCK.stored ? ' DC' : ''}.`); onChange(); }; });
  return { paint() {
    const l = board().lock, unit = p => `${lockVolts(l, p)} V`;
    const sw = (x, y, on, locked, name) => box(x, y, 62, 46) + small(x + 31, y - 6, name) + `<path class="w" d="M${x + 18} ${y + 23}L${x + 44} ${on ? y + 23 : y + 9}"/><circle class="dot" cx="${x + 18}" cy="${y + 23}" r="3"/><circle class="dot" cx="${x + 44}" cy="${y + 23}" r="3"/>` + (locked ? `<path class="w" style="stroke:var(--copper)" d="M${x + 50} ${y + 34}v-5a5 5 0 0 1 10 0v5"/><rect x="${x + 47}" y="${y + 34}" width="16" height="12" rx="2" fill="var(--copper)"/>` : '');
    const spot = (k, x, y) => `<circle class="hs-load${l.point === k ? ' on' : ''}" cx="${x}" cy="${y}" r="7"/>`;
    put(root, sw(14, 40, l.main, l.locked.main, '480 V switch') + wire('M76 63H146', l.main) + (l.traced ? sw(14, 150, l.control, l.locked.control, '120 V, hall panel') + wire('M76 173H190V150', l.control) : text(45, 178, '?', 'hs-num big') + small(45, 200, 'anything else?'))
      + box(146, 34, 108, 116, 'hs-case') + small(200, 26, 'control box') + spot('drive', 172, 63) + small(184, 60, 'drive, with', 'start') + small(184, 73, 'capacitors', 'start') + spot('control', 190, 128) + small(202, 132, 'controls', 'start')
      + wire('M254 63H286', l.main) + `<circle class="hs-load${l.running ? ' on' : ''}" cx="304" cy="63" r="18"/>` + text(304, 68, 'M') + spot('motor', 270, 63) + small(304, 98, l.running ? 'running' : 'still')
      + '<path class="w" d="M216 232H326"/><circle class="w" cx="224" cy="240" r="7"/><circle class="w" cx="318" cy="240" r="7"/>' + box(l.running ? 276 : 254, 210, 30, 20) + small(271, 262, 'conveyor'),
    `${l.running ? 'The conveyor is running.' : 'The conveyor stands still.'} The 480 V switch is ${l.main ? 'closed' : 'open'}${l.locked.main ? ' and locked' : ''}. ${l.traced ? `The 120 V switch in the hall is ${l.control ? 'closed' : 'open'}${l.locked.control ? ' and locked' : ''}.` : 'Nobody has checked for other sources.'}${l.point ? ` The tester shows ${unit(l.point)} at the ${POINTS[l.point]}.` : ''}${proven(l) ? ' Every place reads zero, and the tester was proven before and after.' : ''}`);
    $('[data-do="switch:main"]', root).textContent = `480 V switch: ${l.main ? 'closed' : 'open'}`; $('[data-do="switch:control"]', root).textContent = `120 V switch: ${l.traced ? (l.control ? 'closed' : 'open') : 'not found'}`;
  } };
}

/* ---- a motor starter with one fault ---- */
export function mountStarter(root, { board, onChange, say }) {
  root.innerHTML = shell(330, `${tools([['start'], ['stop']])}<p class="small" id="mvPoint">Read the voltage from the neutral side to a point</p><div class="seg" role="group" aria-labelledby="mvPoint">${[1, 2, 3, 4].map(n => `<button type="button" data-point="${n}">${n}</button>`).join('')}</div>`);
  $$('[data-do]', root).forEach(b => { b.onclick = () => { const s = board().starter, k = b.dataset.do; s[k] = !s[k]; settleStarter(s); say(''); onChange(); }; });
  $$('[data-point]', root).forEach(b => { b.onclick = () => { board().starter.point = +b.dataset.point; say(''); onChange(); }; });
  return { paint() {
    const s = board().starter, on = motorRuns(s), show = s.point ? `${starterVolts(s, s.point)} V` : '- - -';
    /* The drawing shows only what can be seen from outside: which buttons are held, and whether the coil has pulled in. */
    const art = ladder((x, y, t, cls = '', anchor = 'middle') => text(x, y, t, cls, anchor), { on: { stop: !s.stop, start: s.start, seal: s.pulled, overload: true, pulled: s.pulled }, point: s.point });
    put(root, art + box(20, 252, 96, 48, 'sc-screen') + text(68, 283, show, 'hs-num big') + small(68, 316, s.point ? `at point ${s.point}` : 'choose a point') + small(178, 270, '480 V to the motor') + `<path class="${on ? 'hs-hot' : 'w faint'}" d="M136 284H232"/>` + `<circle class="hs-load${on ? ' on' : ''}" cx="262" cy="284" r="26"/>` + text(262, 281, 'motor', 'small') + text(262, 296, on ? 'runs' : 'still', 'small'),
      `${s.start ? 'Start is held down. ' : ''}${s.stop ? 'Stop is held down. ' : ''}The starter has ${s.pulled ? 'pulled in' : 'let go'}, and the motor ${on ? 'is running' : 'stands still'}.${s.point ? ` Point ${s.point} is at ${starterVolts(s, s.point)} V.` : ''}`);
    for (const k of ['start', 'stop']) { const b = $(`[data-do=${k}]`, root); b.textContent = `${s[k] ? 'Let go of' : 'Hold down'} ${k === 'start' ? 'Start' : 'Stop'}`; b.setAttribute('aria-pressed', String(s[k])); }
    $$('[data-point]', root).forEach(b => b.setAttribute('aria-pressed', String(+b.dataset.point === s.point)));
  } };
}

/* ---- a house, a street and a generator ---- */
const SIDES = [['utility', 'Utility side'], ['off', 'Middle'], ['generator', 'Generator side']];
export function mountTransfer(root, { board, onChange, say }) {
  root.innerHTML = shell(262, `${tools([['utility'], ['gen'], ['main'], ['inlet']])}<div class="mv-side"><p class="small" id="mvSide">Transfer switch</p><div class="seg" role="group" aria-labelledby="mvSide">${SIDES.map(([k, n]) => `<button type="button" data-do="pos:${k}">${n}</button>`).join('')}</div></div>`);
  $$('[data-do]', root).forEach(b => { b.onclick = () => { say(flipTransfer(board().transfer, b.dataset.do)); onChange(); }; });
  return { paint() {
    const t = board().transfer, f = feeds(t), back = f.street === 'backfeed', lit = f.house !== 'nothing', sw = t.kind === 'switch', toStreet = sw ? t.pos === 'utility' : t.main, toGen = sw ? t.pos === 'generator' : t.inlet;
    const street = { utility: 'live, from the utility', backfeed: `LIVE AT ${STREET.toLocaleString('en-US')} V`, dead: 'dead' }[f.street];
    put(root, `<path class="${f.street === 'dead' ? 'w faint' : 'hs-hot'}" d="M8 34H68V70"/><path class="w" d="M34 24V206M22 34H46"/>` + (back ? '<circle class="hs-spark" cx="16" cy="34" r="6"/>' : '') + small(82, 20, 'street lines', 'start') + text(82, 38, street, back ? 'hs-num big' : 'small', 'start')
      + (f.street === 'utility' ? '' : '<g class="hs-person"><circle cx="16" cy="72" r="7"/><path d="M16 79V104M16 86L30 72M16 104L10 122M16 104L24 122"/></g>' + small(8, 222, 'line crew', 'start'))
      + box(48, 70, 40, 34) + small(68, 91, 'transf.') + `<path class="${f.street === 'dead' ? 'w faint' : 'hs-hot'}" d="M88 87H150"/>` + '<path class="w faint" d="M4 206H336"/>'
      + box(150, 66, 72, 116, 'hs-case') + small(186, 60, sw ? 'transfer switch' : 'panel')
      + `<circle class="dot" cx="160" cy="87" r="3.5"/><circle class="dot" cx="160" cy="162" r="3.5"/><circle class="dot" cx="206" cy="124" r="3.5"/>`
      + (sw ? `<path class="hs-hot" d="M206 124L${{ utility: '162 89', off: '158 124', generator: '162 160' }[t.pos]}"/>` : `<path class="${toStreet ? 'hs-hot' : 'w'}" d="M206 124V87H${toStreet ? 160 : 182}${toStreet ? '' : 'L164 76'}"/><path class="${toGen ? 'hs-hot' : 'w'}" d="M206 124V162H${toGen ? 160 : 182}${toGen ? '' : 'L164 151'}"/>` + small(179, 104, t.main ? 'main on' : 'main off') + (t.kind === 'interlock' ? `<rect x="212" y="${t.main ? 138 : 78}" width="7" height="34" rx="2" fill="var(--copper)"/>` : ''))
      + `<path class="${lit ? 'hs-hot' : 'w faint'}" d="M206 124H258"/><path class="w" d="M250 112L294 78L336 112"/><rect class="hs-load${lit ? ' on' : ''}" x="258" y="112" width="70" height="70"/>` + small(293, 144, lit ? 'lights on' : 'dark') + small(293, 160, lit ? f.house : '')
      + `<path class="${t.gen ? 'hs-hot' : 'w faint'}" d="M132 226H142V162H160"/>` + box(64, 214, 68, 34, t.gen ? 'hs-load on' : 'hs-block') + small(98, 228, 'generator') + small(98, 241, t.gen ? 'running' : t.clash ? 'wrecked' : 'off'),
    `${f.house === 'nothing' ? 'The house is dark.' : `The ${f.house} feeds the house.`} ${{ utility: 'The street has its usual power.', dead: 'The street is dead, and a crew is working on it.', backfeed: `Power flows from the generator out to the street. The transformer raises it to about ${STREET.toLocaleString('en-US')} V, on wires the crew believes are dead.` }[f.street]}`);
    const name = { utility: `Utility power: ${t.utility ? 'on' : 'out'}`, gen: `Generator: ${t.gen ? 'running' : 'off'}`, main: `Main breaker: ${t.main ? 'on' : 'off'}`, inlet: t.kind === 'cord' ? `Cord to the dryer outlet: ${t.inlet ? 'plugged in' : 'none'}` : `Generator breaker: ${t.inlet ? 'on' : 'off'}` };
    for (const [k, n] of Object.entries(name)) { const b = $(`[data-do=${k}]`, root); b.textContent = n; b.hidden = sw && ['main', 'inlet'].includes(k); }
    $('.mv-side', root).hidden = !sw; $$('.mv-side [data-do]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.do === `pos:${t.pos}`)));
  } };
}
