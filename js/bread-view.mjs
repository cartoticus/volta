/* The breadboard on screen: choose a part, tap a hole for each leg. The same holes can be reached with the
   arrow keys or typed, because on a small phone they are close together. Used by the labs and by one gate. */
import { $, $$, esc } from './ui.mjs';
import { HOLES, COLS, ROWS, holeName, inHole, isPlaced, legName, lift, loose, readHole, sync } from './breadboard.mjs';
import { WIDTH, HEIGHT, boardArt, contentsArt, pin, spot } from './bread-art.mjs';
import { NAME, terminals, shortPath } from './board.mjs';
import { formatOhms } from './circuit.mjs';

const ORDER = ['+', '-', ...COLS];
const worth = p => ({ resistor: formatOhms(p.ohms || 0), led: 'LED', capacitor: `${Math.round(p.farads * 1e6)} µF`, transistor: 'NPN' }[p.type] || '');

/** board(): the board now. probes: also offer the meter's probes. onChange(): something moved. say(text).
    Returns {paint(glow)}. glow(id) is an LED's light; a gate leaves it out, so the board shows only what was placed. */
export function mountBread(root, { board, probes = false, onChange, say }) {
  let hand = null, at = 'a1';                   // hand: {legs: [terminals still to place]} or {jumper: first hole or true} or {probe: 'red'}
  root.innerHTML = `<div class="bb-tray" role="group" aria-label="Pick up"></div>
    <p class="bb-ask" role="status"></p>
    <svg class="bb-svg" viewBox="0 0 ${WIDTH} ${HEIGHT}" role="group" aria-label="Breadboard"><g data-art></g><g data-pins></g>
      ${HOLES.map(h => { const [x, y] = spot(h); return `<rect class="bb-hit" data-h="${h}" role="button" tabindex="-1" x="${x - 12}" y="${y - 12}" width="24" height="24" rx="5"/>`; }).join('')}</svg>
    <form class="bb-type"><label>Holes hard to tap? Type one<input type="text" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="such as b7 or +3"></label><button class="btn quiet">Use it</button></form>
    <details class="lab-more bb-list" open><summary>On the board</summary><ul></ul></details>`;
  const list = $('.bb-list', root);              // kept, because a lab moves it below its own controls
  const b = () => board().bread, hole = h => $(`[data-h="${h}"]`, root);

  function ask() {
    const left = loose(board()).filter(p => !isPlaced(board(), p));
    return !hand ? (left.length ? 'Pick a part, then tap a hole for each leg.' : probes ? 'Every part is on the board.' : 'Every part is on the board. Add jumpers if you need them, then check it against the diagram.')
      : hand.legs ? `Tap a hole for ${legName(board(), hand.legs[0])}.` : hand.probe ? `Tap a hole for the ${hand.probe} probe.` : hand.jumper === true ? 'Tap a hole for one end of the jumper.' : `One end is in ${holeName(hand.jumper)}. Tap a hole for the other end.`;
  }
  const drop = () => { if (hand?.legs) lift(board(), hand.legs[0].split('.')[0]); hand = null; };
  function pick(what) {
    const same = hand && JSON.stringify(what) === JSON.stringify(hand.first || hand);
    drop(); say(''); if (!same) hand = { ...what, first: what };
    onChange();
  }
  function use(h) {
    at = h;
    if (!hand) { const it = inHole(board(), h); say(it ? `Hole ${holeName(h)} holds ${it === 'jumper' ? 'a jumper' : legName(board(), it)}.` : `Hole ${holeName(h)} is empty. Pick a part first.`); return; }
    if (hand.probe) { b().probe[hand.probe] = h; const next = hand.probe === 'red' ? 'black' : null; hand = next && !b().probe.black ? { probe: next, first: { probe: next } } : null; say(''); onChange(); return; }
    if (inHole(board(), h) || h === hand.jumper) { say(`Something is already in ${holeName(h)}. Each hole takes one leg.`); return; }
    if (hand.legs) { b().legs[hand.legs[0]] = h; hand = hand.legs.length > 1 ? { ...hand, legs: hand.legs.slice(1) } : null; }
    else if (hand.jumper === true) hand = { ...hand, jumper: h };
    else { b().jumpers.push([hand.jumper, h]); hand = null; }
    sync(board()); say(''); onChange();
  }

  $('.bb-svg', root).onclick = e => { const h = e.target.dataset?.h; if (h) use(h); };
  $('.bb-svg', root).onkeydown = e => {
    const h = e.target.dataset?.h; if (!h) return;
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); use(h); hole(h).focus(); return; }
    const move = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key]; if (!move) return;
    e.preventDefault();
    const c = ORDER[Math.max(0, Math.min(ORDER.length - 1, ORDER.indexOf(h[0]) + move[0]))], n = Math.max(1, Math.min(ROWS, Number(h.slice(1)) + move[1]));
    hole(at).tabIndex = -1; at = c + n; hole(at).tabIndex = 0; hole(at).focus();
  };
  $('form', root).onsubmit = e => {
    e.preventDefault(); const box = $('input', root), h = readHole(box.value);
    if (!h) { say(`There is no hole "${box.value}". Rows run from 1 to ${ROWS}, with columns a to j and the + and − rails.`); return; }
    box.value = ''; use(h); box.focus();
  };

  function paint(glow = () => 0) {
    const now = board(), left = loose(now).filter(p => !isPlaced(now, p)), on = x => String(JSON.stringify(hand?.first) === JSON.stringify(x));
    const button = (what, text) => `<button type="button" class="btn quiet" data-pick='${JSON.stringify(what)}' aria-pressed="${on(what)}">${text}</button>`;
    const focus = root.contains(document.activeElement) && document.activeElement.dataset.pick;
    $('.bb-tray', root).innerHTML = left.map(p => button({ legs: terminals(p) }, `${esc(p.id)} <small>${esc(worth(p) || NAME[p.type])}</small>`)).join('') + button({ jumper: true }, 'Jumper wire')
      + (probes ? button({ probe: 'red' }, 'Red probe') + button({ probe: 'black' }, 'Black probe') : '');
    $$('[data-pick]', root).forEach(x => { x.onclick = () => pick(JSON.parse(x.dataset.pick)); });
    if (focus) ($$('[data-pick]', root).find(x => x.dataset.pick === focus) || hole(at)).focus({ preventScroll: true });
    $('.bb-ask', root).textContent = ask();
    const hot = now.tripped ? (shortPath(now) || []).map(x => x.wire?.jumper).filter(Boolean) : [], legs = Object.entries(b().legs), half = legs.filter(([t]) => left.some(p => t.startsWith(p.id + '.')));
    $('[data-art]', root).innerHTML = boardArt() + contentsArt(now, { glow, hot })
      + loose(now).filter(p => p.damaged && isPlaced(now, p)).map(p => { const [x, y] = spot(b().legs[terminals(p)[0]]); return `<path class="bad" d="M${x - 9} ${y - 9}l18 18m0 -18l-18 18"/>`; }).join('');
    $('[data-pins]', root).innerHTML = half.map(([, h]) => pin(h, 'bb-pending')).join('') + (typeof hand?.jumper === 'string' ? pin(hand.jumper, 'bb-pending') : '')
      + ['red', 'black'].filter(c => probes && b().probe[c]).map(c => pin(b().probe[c], `bb-probe ${c}`)).join('');
    $$('[data-h]', root).forEach(x => {
      const h = x.dataset.h, it = inHole(now, h), p = ['red', 'black'].filter(c => b().probe[c] === h);
      x.tabIndex = h === at ? 0 : -1; x.setAttribute('aria-label', `Hole ${holeName(h)}${it ? `, ${it === 'jumper' ? 'a jumper' : legName(now, it)}` : ', empty'}${p.length ? `, ${p.join(' and ')} probe here` : ''}`);
    });
    const items = [...loose(now).filter(p => isPlaced(now, p)).map(p => [`${p.id}: ${terminals(p).map(t => `${{ a: { led: 'anode ', capacitor: 'plus ' }[p.type] || '', b: { led: 'cathode ', capacitor: 'minus ' }[p.type] || '' }[t.split('.')[1]] ?? `${t.split('.')[1]} `}${holeName(b().legs[t])}`).join(', ')}`, `part:${p.id}`, p.id]),
      ...b().jumpers.map((j, i) => [`Jumper: ${j.map(holeName).join(' to ')}`, `jumper:${i}`, `jumper ${j.map(holeName).join(' to ')}`])];
    $('ul', list).innerHTML = items.map(([text, id, name]) => `<li><span>${esc(text)}</span><button type="button" class="btn quiet" data-lift="${esc(id)}">Take out<span class="sr"> ${esc(name)}</span></button></li>`).join('') || '<li>Nothing yet.</li>';
    $$('[data-lift]', list).forEach(x => { x.onclick = () => { const [kind, id] = x.dataset.lift.split(':'); hand?.legs && drop(); if (kind === 'part') lift(board(), id); else { b().jumpers.splice(+id, 1); sync(board()); } say(''); onChange(); $('summary', list).focus(); }; });
  }
  return { paint };
}
