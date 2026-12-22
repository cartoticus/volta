/* Tools and materials: what each one is for, how to choose it, and how to use it safely.
   The words are in data/kit.json. Lab links are worked out from each lab's own parts list,
   so a new lab shows up here without editing that file. */
import { $, $$, esc, plural } from './ui.mjs';

const KIND = { tools: 'Tools', materials: 'Materials' };
let kind = 'tools';
const opened = new Set();                 // stays open when the learner comes back from a lab

/** The labs whose real-parts list names this item. */
export const labsUsing = (item, labs) => (item.need ? labs.filter(l => l.real?.need.some(n => new RegExp(`\\b${item.need}`, 'i').test(n))) : []);

/** data: data/kit.json. items and labs: only those in the chosen field. */
export function mountKit(root, data, { items, labs, guideLabel, onGuide, onLab }) {
  const kindOf = Object.fromEntries(data.groups.map(g => [g.id, g.kind]));
  const uses = new Map(items.map(i => [i.id, labsUsing(i, labs)]));
  const starter = items.filter(i => uses.get(i.id).length);
  const card = i => {
    const used = uses.get(i.id);
    return `<details class="kit" id="kit-${esc(i.id)}"${opened.has(i.id) ? ' open' : ''}><summary>${esc(i.name)}</summary>
      <p>${esc(i.use)}</p><h4>How to choose</h4><p>${esc(i.choose)}</p><h4>Use it safely</h4><p>${esc(i.safe)}</p>
      ${i.guide || used.length ? `<div class="row">${i.guide ? `<button class="btn" data-guide>${esc(guideLabel)}</button>` : ''}${used.map(l => `<button class="btn quiet" data-kit-lab="${esc(l.id)}">Lab: ${esc(l.title)}</button>`).join('')}</div>` : ''}
      <p class="small sources">Sources: ${i.src.map(s => `<a href="${esc(data.sources[s].url)}" target="_blank" rel="noopener">${esc(data.sources[s].title)}</a>`).join('; ')}.${i.own ? ` Not from these links: ${esc(i.own[0].toLowerCase() + i.own.slice(1))}` : ''}</p></details>`;
  };
  root.innerHTML = `<div class="view-head"><h1>Tools and materials</h1><p>What each one is for, how to choose it, and how to use it safely. You need none of it to take the course.</p></div>
    <div class="note bad ai-notice"><h3>Warning: written and reviewed by AI only</h3><p>No qualified person has checked this section, and it may contain mistakes. Follow the maker's instructions for the tool in your hand, and ask someone qualified if you are unsure.</p><p>Hands-on work in VOLTA stays at 24 V DC or below. Tools for building wiring are left out on purpose, because that work belongs to an electrician. Stay away from the high-voltage parts of hybrid and electric cars, which often have orange cables.</p><p>Sources checked ${esc(data.checked)}. Each entry says which advice did not come from its links.</p></div>
    ${starter.length ? `<section class="section kit-start"><h2>What the labs use</h2><p class="muted">Only for the optional real-parts versions. The on-screen labs need nothing.</p><ul>${starter.map(i => `<li><button class="btn quiet" data-kit-go="${esc(i.id)}">${esc(i.name)}<span class="muted small">${plural(uses.get(i.id).length, 'lab')}</span></button></li>`).join('')}</ul></section>` : ''}
    <div class="seg fields" role="group" aria-label="Tools or materials">${Object.entries(KIND).map(([k, v]) => `<button data-kind="${k}" aria-pressed="false">${v}</button>`).join('')}</div>
    <div id="kitList"></div>`;
  const draw = () => {
    $$('[data-kind]', root).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.kind === kind)));
    $('#kitList', root).innerHTML = data.groups.filter(g => g.kind === kind).map(g => [g, items.filter(i => i.group === g.id)]).filter(([, list]) => list.length)
      .map(([g, list]) => `<section class="section"><h2>${esc(g.name)}</h2>${list.map(card).join('')}</section>`).join('');
    $$('.kit', root).forEach(d => { d.ontoggle = () => (d.open ? opened.add(d.id.slice(4)) : opened.delete(d.id.slice(4))); });
    $$('[data-kit-lab]', root).forEach(b => { b.onclick = () => onLab(b.dataset.kitLab); });
    $$('[data-guide]', root).forEach(b => { b.onclick = onGuide; });
  };
  $$('[data-kind]', root).forEach(b => { b.onclick = () => { kind = b.dataset.kind; draw(); }; });
  $$('[data-kit-go]', root).forEach(b => { b.onclick = () => {
    const id = b.dataset.kitGo; opened.add(id); kind = kindOf[items.find(i => i.id === id).group]; draw();
    const d = $('#kit-' + id, root); d.scrollIntoView({ block: 'start' }); $('summary', d).focus({ preventScroll: true });
  }; });
  draw();
}
