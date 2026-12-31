/* The walkthrough bench: a realistic picture, a tray of tools, and one thing to do at a time. The same pictures make the
   step-by-step guide in the lesson. The jobs are in service.mjs and the drawings in service-art.mjs. */
import { $, $$, esc } from './ui.mjs';
import { JOBS, MANUAL, spotsOf, stateOf, use } from './service.mjs';
import { sceneArt, toolArt } from './service-art.mjs';

export const manualNote = () => `<p class="danger manual-note"><b>Theory only. Check the factory repair manual.</b> ${esc(MANUAL)}</p>`;
const tag = ([name, x, y, r, low]) => { const w = name.length * 5.6 + 8, left = Math.max(2, Math.min(358 - w, x - w / 2)), under = y + r + 14 < 298, top = low ?? (under ? y + r + 2 : y - r - 14); return `<rect class="sv-tag" x="${left.toFixed(1)}" y="${top}" width="${w.toFixed(1)}" height="13" rx="4"/><text class="sv-tt" x="${(left + w / 2).toFixed(1)}" y="${top + 9.8}" text-anchor="middle">${esc(name)}</text>`; };
/** The nuts of a wheel are too close together for their own names, so they carry a number. */
const mark = (id, spot) => (/^n\d$/.test(id) ? `<text class="sv-num" x="${spot[1]}" y="${spot[2] + 4}" text-anchor="middle">${id[1]}</text>` : tag(spot));

const target = (id, spot) => `<circle class="hit" cx="${spot[1]}" cy="${spot[2]}" r="${/^n\d$/.test(id) ? 13 : 24}"/><circle class="ring" cx="${spot[1]}" cy="${spot[2]}" r="${spot[3]}"/>${mark(id, spot)}`;

export function mountWalk(root, { board, onChange, say }) {
  const job = () => JOBS[board().walk.job], j = job();
  root.innerHTML = `<svg class="sv-svg" viewBox="0 0 360 300" role="group" aria-label="${esc(j.name)}"><g id="svScene"></g><g id="svSpots">${Object.entries(j.spots).map(([id, spot]) => `<g class="sv-spot" data-spot="${id}" role="button" tabindex="0">${target(id, spot)}</g>`).join('')}</g></svg>
    <fieldset class="hs-set"><legend>Pick a tool, then tap where it goes</legend><div class="sv-tray">${Object.entries(j.tools).map(([id, name]) => `<button type="button" data-hold="${id}">${toolArt(id)}<span>${esc(name)}</span></button>`).join('')}</div></fieldset>`;
  const tap = spot => {
    const w = board().walk;
    if (!w.tool) { say('Pick a tool first.'); return; }
    const r = use(w, w.tool, spot), svg = $('.sv-svg', root); svg.classList.remove('no'); if (!r.ok) { void svg.getBoundingClientRect(); svg.classList.add('no'); }
    say(r.say); onChange();
  };
  $$('[data-hold]', root).forEach(b => { b.onclick = () => { board().walk.tool = b.dataset.hold; say(''); onChange(); }; });
  $$('[data-spot]', root).forEach(g => { g.onclick = () => tap(g.dataset.spot); g.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(g.dataset.spot); } }; });
  let drawn = '';
  return { paint() {
    const w = board().walk, s = stateOf(w), key = JSON.stringify(s), held = w.tool ? j.tools[w.tool] : '';
    if (key !== drawn) { drawn = key; $('#svScene', root).innerHTML = sceneArt(j.scene, s); for (const [id, spot] of Object.entries(spotsOf(board().walk.job, s))) $(`[data-spot="${id}"]`, root).innerHTML = target(id, spot); }
    $$('[data-hold]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.hold === w.tool)));
    $$('[data-spot]', root).forEach(g => g.setAttribute('aria-label', `${j.spots[g.dataset.spot][0]}${held ? `: use ${held.toLowerCase()} here` : ''}`));
  } };
}

/** The whole job as a row of pictures: each shows the car once its step is done, with the place ringed. */
export function walkGuide(id) {
  const j = JOBS[id];
  return `<div class="sv-steps"><h3>Step by step: ${esc(j.name.toLowerCase())}</h3><p class="small">A typical car, in pictures. The yellow ring shows where the step happens. The steps vary by make, model and year, so the factory repair manual comes first.</p><ol class="sv-guide">${j.steps.map((x, i) => {
    const spots = [...new Set(x.parts.map(p => p.spot.split('|')[0]))], tools = [...new Set(x.parts.map(p => p.tool))], s = stateOf({ job: id, at: i + 1 }), where = spotsOf(id, s);
    return `<li><svg class="sv-svg" viewBox="0 0 360 300" role="img" aria-label="${esc(`${x.title}. ${spots.map(k => j.spots[k][0]).join(', ')} ringed.`)}">${sceneArt(j.scene, s)}${spots.map(k => `<circle class="sv-ring" cx="${where[k][1]}" cy="${where[k][2]}" r="${where[k][3]}"/>`).join('')}</svg>
      <h4>${i + 1}. ${esc(x.title)}</h4><p>${esc(x.words)}</p><p class="sv-with small muted">${tools.map(t => `<span>${toolArt(t)}${esc(j.tools[t])}</span>`).join('')}</p></li>`;
  }).join('')}</ol></div>`;
}
