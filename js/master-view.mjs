/* The benches for the master electrician theory labs, on the screen only. Each has the same shape as the others:
   mount(root, {board, onChange, say}) returns {paint}. */
import { $, $$ } from './ui.mjs';
import { BREAKERS, DAYS, FAULT, LOADS, SYSTEMS, WIRES, dayOf, pathFlows, settlePath, splitFlows, voltsBetween } from './master.mjs';

const amps = a => (a === 0 ? '0 A' : a < 10 ? `${a.toFixed(1)} A` : `${Math.round(a)} A`), volts = v => `${Math.round(v)} V`;
const text = (x, y, s, cls = 'hs-num', anchor = 'middle') => `<text x="${x}" y="${y}" class="${cls}" text-anchor="${anchor}">${s}</text>`;
const box = (x, y, w, h, cls = 'hs-block') => `<rect class="${cls}" x="${x}" y="${y}" width="${w}" height="${h}" rx="6"/>`;
const shell = (h, controls) => `<svg class="hs-svg" viewBox="0 0 340 ${h}" role="img"></svg><p class="small hs-words" role="status"></p>${controls}`;
const flip = keys => `<div class="hs-tools">${keys.map(k => `<button type="button" class="btn quiet" data-flip="${k}"></button>`).join('')}</div>`;
function put(root, art, words) {
  const svg = $('.hs-svg', root), line = $('.hs-words', root);
  svg.innerHTML = art; svg.setAttribute('aria-label', words); if (line.textContent !== words) line.textContent = words;
}
const BROKEN = (x, y) => `<path class="bad" d="M${x - 9} ${y - 9}L${x + 9} ${y + 9}M${x + 9} ${y - 9}L${x - 9} ${y + 9}"/>`;

/* ---- the 120/240 V service ---- */
export function mountSplit(root, { board, onChange, say }) {
  root.innerHTML = shell(264, flip(['neutral', ...Object.keys(LOADS)]));
  $$('[data-flip]', root).forEach(b => { b.onclick = () => { const s = board().split, k = b.dataset.flip; s[k] = !s[k]; say(''); onChange(); }; });
  return { paint() {
    const s = board().split, f = splitFlows(s), any = Object.keys(LOADS).some(k => s[k]), shown = s.ask ? '? A' : amps(f.neutral);
    const load = (id, x, y) => { const u = s[id] ? f.volts[LOADS[id].leg] : 0, high = u > 132; return `<rect class="hs-load${s[id] && u ? ' on' : ''}" x="${x - 34}" y="${y - 25}" width="68" height="50" rx="8"/>` + text(x, y - 5, LOADS[id].name, 'small') + text(x, y + 14, s[id] ? volts(u) : 'off', high ? 'hs-num big' : 'hs-num'); };
    put(root, box(8, 36, 66, 196) + text(41, 28, 'transformer', 'small') + text(41, 90, '120 V') + text(41, 186, '120 V')
      + `<path class="hs-hot" d="M74 48H326"/><path class="hs-hot" d="M74 222H326"/><path class="hs-neutral" d="M74 135H${s.neutral ? 326 : 98}${s.neutral ? '' : 'M126 135H326'}"/>` + (s.neutral ? '' : BROKEN(112, 135))
      + '<path class="w" d="M206 48V66M206 116V135M166 135V154M166 204V222M272 135V154M272 204V222"/>' + load('toaster', 206, 91) + load('lamp', 166, 179) + load('heater', 272, 179)
      + text(112, 40, amps(f.a), 'hs-num') + text(112, 118, s.neutral ? shown : 'broken', 'hs-num') + text(112, 242, amps(f.b), 'hs-num') + text(330, 40, 'leg A', 'small', 'end') + text(330, 127, 'neutral', 'small', 'end') + text(330, 242, 'leg B', 'small', 'end'),
    `${s.neutral ? 'The neutral is whole.' : 'The neutral is broken.'} ${any ? `Leg A carries ${amps(f.a)}, leg B carries ${amps(f.b)}${s.neutral && !s.ask ? `, and the neutral carries ${amps(f.neutral)}` : ''}. ${Object.entries(LOADS).filter(([k]) => s[k]).map(([k, l]) => `The ${l.name.toLowerCase()} gets ${volts(f.volts[l.leg])}.`).join(' ')}` : 'Everything is off.'}`);
    $$('[data-flip]', root).forEach(b => { const k = b.dataset.flip; b.textContent = k === 'neutral' ? `Service neutral: ${s.neutral ? 'whole' : 'broken'}` : `${LOADS[k].name}: ${s[k] ? 'on' : 'off'}`; });
  } };
}

/* ---- the fault path ---- */
const PATH = [['touch', 'Hot wire', 'in place', 'touching the case'], ['ground', 'Ground wire', 'broken', 'whole'], ['jumper', 'Main bonding jumper', 'missing', 'fitted'], ['rod', 'Rod at the machine', 'none', 'driven']];
export function mountPath(root, { board, onChange, say }) {
  root.innerHTML = shell(280, `<div class="row"><button type="button" class="btn" data-reset>Reset the breaker</button></div>${flip(PATH.map(p => p[0]))}`);
  const settle = () => { if (settlePath(board().path)) say('The breaker tripped at once.'); };
  $$('[data-flip]', root).forEach(b => { b.onclick = () => { const p = board().path, k = b.dataset.flip; p[k] = !p[k]; say(''); settle(); onChange(); }; });
  $('[data-reset]', root).onclick = () => { const p = board().path; p.tripped = false; if (settlePath(p)) say('It tripped again, because the fault is still there.'); else say('The breaker is back on.'); onChange(); (p.tripped ? $('[data-reset]', root) : $('[data-flip]', root)).focus({ preventScroll: true }); };
  return { paint() {
    const p = board().path, f = pathFlows(p), live = f.caseVolts > 30, on = p.touch && !p.tripped;
    put(root, box(8, 40, 70, 150) + text(43, 32, 'transformer', 'small') + text(43, 104, '120 V') + box(122, 40, 74, 150, live && p.ground && f.barVolts > 30 ? 'hs-case live' : 'hs-case') + text(159, 32, 'service', 'small') + box(256, 40, 74, 150, live ? 'hs-case live' : 'hs-case') + text(293, 32, 'machine', 'small')
      + `<path class="hs-hot" d="M78 62H142M176 62H${p.touch ? '256' : '280'}"/><path class="hs-hot" d="${p.tripped ? 'M142 62L172 46' : 'M142 62H176'}"/>` + text(159, 80, `${FAULT.breaker} A ${p.tripped ? 'off' : 'on'}`, 'small')
      + `<path class="hs-neutral" d="M78 118H280"/><rect class="hs-load" x="274" y="56" width="38" height="68" rx="6"/>` + text(293, 95, 'load', 'small')
      + `<path class="hs-ground" d="M159 170H${p.ground ? 256 : 210}${p.ground ? '' : 'M240 170H256'}"/>` + (p.ground ? '' : BROKEN(225, 170)) + (p.jumper ? '<path class="hs-ground" d="M159 118V170"/>' : text(159, 148, 'no jumper', 'small'))
      + '<circle class="dot" cx="159" cy="118" r="4"/><circle class="dot" cx="159" cy="170" r="4"/>' + (p.touch ? '<circle class="hs-spark" cx="256" cy="62" r="6"/>' : '')
      + '<path class="hs-ground" d="M43 190V236"/><path class="w faint" d="M8 222H332"/>' + (p.rod ? '<path class="hs-ground" d="M293 190V246"/>' : '') + text(168, 240, 'earth', 'small') + (p.rod ? text(286, 262, `rod, ${p.rodOhms} Ω`, 'small') : '')
      + text(225, 160, on && p.ground ? amps(f.wire) : '', 'hs-num') + text(293, 150, volts(f.caseVolts), live ? 'hs-num big' : 'hs-num'),
    p.tripped ? 'The breaker has tripped, so nothing is live after it. The fault is still there.' : !p.touch ? 'All is normal. The ground wire carries nothing, and the machine\'s case is at 0 V.'
      : `The hot wire touches the case, and the breaker is still on. The case is at ${volts(f.caseVolts)} to the earth.${p.rod ? ' The rod carries some current, but far too little for the breaker.' : ''}${p.ground && f.barVolts > 30 ? ' The case of the service is live as well.' : ''}`);
    $('[data-reset]', root).hidden = !p.tripped;
    for (const [k, name, no, yes] of PATH) $(`[data-flip=${k}]`, root).textContent = `${name}: ${p[k] ? yes : no}`;
  } };
}

/* ---- the three-phase test points ---- */
export function mountThree(root, { board, onChange, say }) {
  const row = (which, name) => `<p class="small">${name}</p><div class="seg" role="group" aria-label="${name}">${['A', 'B', 'C', 'N'].map(t => `<button type="button" data-${which}="${t}">${t}</button>`).join('')}</div>`;
  root.innerHTML = shell(170, row('one', 'First test point') + row('two', 'Second test point') + '<p class="small mv-seen"></p>');
  for (const which of ['one', 'two']) $$(`[data-${which}]`, root).forEach(b => { b.onclick = () => {
    const t = board().three, other = which === 'one' ? 'two' : 'one', id = b.dataset[which];
    if (t[other] === id) t[other] = '';
    t[which] = id; say('');
    const pair = [t.one, t.two].sort().join(''); if (t.one && t.two && !t.seen.includes(pair)) t.seen.push(pair);
    onChange();
  }; });
  return { paint() {
    const t = board().three, has = id => id in SYSTEMS[t.system].points, u = voltsBetween(t), X = { A: 50, B: 130, C: 210, N: 290 }, both = t.one && t.two;
    put(root, box(110, 8, 120, 44, 'sc-screen') + text(170, 37, both ? `${Math.round(u)} V` : '- - -', 'hs-num big')
      + ['A', 'B', 'C', 'N'].map(id => (has(id) ? `<circle class="hs-load${t.one === id || t.two === id ? ' on' : ''}" cx="${X[id]}" cy="118" r="15"/>` : '') + text(X[id], has(id) ? 123 : 118, id) + text(X[id], 152, has(id) ? (id === 'N' ? 'neutral' : `line ${id}`) : 'not there', 'small')).join('')
      + (t.one ? `<path class="probe" d="M130 52V74H${X[t.one]}V102"/>` : '') + (t.two ? `<path class="hs-neutral" d="M210 52V86H${X[t.two]}V102"/>` : ''),
    both ? `From ${t.one} to ${t.two}: ${Math.round(u)} V.` : 'Choose two test points to see the voltage between them.');
    for (const which of ['one', 'two']) $$(`[data-${which}]`, root).forEach(b => { const id = b.dataset[which]; b.disabled = !has(id); b.setAttribute('aria-pressed', String(t[which] === id)); });
    $('.mv-seen', root).textContent = t.seen.length ? `Measured so far: ${t.seen.map(p => `${p[0]} to ${p[1]}, ${Math.round(voltsBetween(t, p[0], p[1]))} V`).join('. ')}.` : '';
  } };
}

/* ---- load, breaker and wire on one scale ---- */
export function mountMatch(root, { board, onChange, say }) {
  const pickRow = (id, name, list) => `<label class="slot"><span>${name}</span><select data-pick="${id}">${list.map(([v, l]) => `<option value="${v}">${l}</option>`).join('')}</select></label>`;
  root.innerHTML = shell(150, `${pickRow('breaker', 'Breaker', BREAKERS.map(b => [b, `${b} A`]))}${pickRow('wire', 'Copper wire', WIRES.map(([n, a], i) => [i, `${n}, ${a} A`]))}<button type="button" class="btn" data-run>Run it for a day</button>`);
  $$('[data-pick]', root).forEach(s => { s.onchange = () => { const m = board().match; m[s.dataset.pick] = +s.value; m.ran = false; say(''); onChange(); }; });
  $('[data-run]', root).onclick = () => { board().match.ran = true; say(''); onChange(); };
  return { paint() {
    const m = board().match, load = m.cont + m.other, x = a => 92 + a / 120 * 232, bar = (y, name, a, cls) => text(84, y + 15, name, 'small', 'end') + `<rect class="${cls}" x="92" y="${y}" width="${(x(a) - 92).toFixed(1)}" height="20" rx="4"/>` + text(x(a) > 280 ? x(a) - 6 : x(a) + 6, y + 15, `${a} A`, 'hs-num', x(a) > 280 ? 'end' : 'start');
    const day = m.ran && dayOf(m);
    put(root, bar(14, 'load', load, 'hs-load on') + bar(52, 'breaker', m.breaker, 'hs-block') + bar(90, 'wire', WIRES[m.wire][1], `hs-block${day === 'hot' ? ' mv-hot' : ''}`) + `<path class="w faint" d="M92 124H324"/>` + [0, 40, 80, 120].map(a => text(x(a), 142, a, 'small')).join(''),
      `The load is ${load} A${m.cont ? `, and ${m.cont} A of it never stops` : ', now and then'}. The breaker is ${m.breaker} A, and the wire can carry ${WIRES[m.wire][1]} A. ${day ? DAYS[day] : ''}`.trim());
    for (const k of ['breaker', 'wire']) $(`[data-pick=${k}]`, root).value = String(m[k]);
  } };
}
