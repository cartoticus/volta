/* The two editions of the electrical code: the switch between them, and what changed from one to the other.
   Which lessons and which wording an edition gets is decided in arc.mjs; this file only draws. */
import { $, $$, esc, plural } from './ui.mjs';
import { edition, EDITIONS, changesFor, setEdition } from './arc.mjs';
import { changesOnly, setChangesOnly } from './focus.mjs';

const change = c => `<article class="change"><h4>${esc(c.t)}</h4><dl><div><dt>2023</dt><dd>${esc(c.was)}</dd></div><div class="now"><dt>2026</dt><dd>${esc(c.now)}</dd></div></dl><p class="small sources">${c.src.map(s => `<a href="${esc(s.url)}" target="_blank" rel="noopener">${esc(s.t)}</a>`).join('<br>')}</p></article>`;
export const changeList = m => changesFor(m).map(change).join('');
/** In a lesson: the changes, folded away unless the learner asked to see only them. */
export const changeBox = (m, open) => (changesFor(m).length ? `<details class="changes"${open ? ' open' : ''}><summary>What changed from 2023 to 2026 (${changesFor(m).length})</summary>${changeList(m)}</details>` : '');

export const editionSwitch = () => `<div class="seg" role="group" aria-label="Electrical code edition">${EDITIONS.map(e => `<button data-edition="${e}" aria-pressed="${e === edition()}">${e} code</button>`).join('')}</div>`;
export const editionCard = count => `<section class="note" id="editionCard"><h3>Electrical code edition</h3><p>For the master electrician lessons. Pick the edition your area or your exam uses.</p>${editionSwitch()}
  <label class="check"><input type="checkbox" id="changesOnly"${changesOnly() ? ' checked' : ''}><span>Show only what changed from 2023 to 2026</span></label>
  <p class="small muted">${changesOnly() ? `${plural(count, 'change')} to the subjects these lessons cover. The full list of changes to the code is much longer.` : 'Three lessons have their own 2023 version, with its own test and progress. In the others, a pass counts for both editions.'}</p></section>`;

/** Hooks up whatever of the above is on the page. again() draws the page once more, and says what happened. */
export function mountEditions(root, again) {
  const redo = (sel, text) => { again(text); $(sel, root)?.focus({ preventScroll: true }); };
  $$('[data-edition]', root).forEach(b => { b.onclick = () => { setEdition(b.dataset.edition); redo(`[data-edition="${b.dataset.edition}"]`, `Lessons now follow the ${b.dataset.edition} code`); }; });
  const only = $('#changesOnly', root);
  if (only) only.onchange = () => { setChangesOnly(only.checked); redo('#changesOnly', only.checked ? 'Showing only what changed' : 'Showing every lesson'); };
}
