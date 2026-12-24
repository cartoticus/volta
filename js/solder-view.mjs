/* The soldering bench on screen: one joint, and a button for each thing you can do to it.
   The joint itself is in solder.mjs. Each press is about a second, so it needs no quick hands. */
import { $, $$, esc } from './ui.mjs';
import { act, makeJoint } from './solder.mjs';
import { liveArt, liveWords } from './solder-art.mjs';

const TOOLS = [['iron-both', 'Iron on pad and leg'], ['iron-pad', 'Iron on pad only'], ['iron-leg', 'Iron on leg only'], ['feed', 'Feed solder'], ['off', 'Take the iron away'], ['wait', 'Wait a second'], ['hold', ''], ['braid', 'Braid and iron'], ['pull', 'Pull the leg out']];

/** board(): the lab's board now, whose joint is drawn. onChange(): something happened. say(text). Returns {paint}. */
export function mountSolder(root, { board, onChange, say }) {
  root.innerHTML = `<svg class="sj-svg" viewBox="-70 -72 140 112" role="img"></svg><p class="small sj-words"></p>
    <div class="sj-tools" role="group" aria-label="What to do next">${TOOLS.map(([id, name]) => `<button type="button" class="btn quiet" data-act="${id}">${name}</button>`).join('')}<button type="button" class="btn quiet" data-act="new">New pad and part</button></div>`;
  $$('[data-act]', root).forEach(b => { b.onclick = () => {
    const now = board();
    if (b.dataset.act === 'new') { now.joint = makeJoint(); say('A clean new pad, with a new part held in place.'); } else say(act(now.joint, b.dataset.act));
    onChange();
  }; });
  return { paint() {
    const j = board().joint, words = liveWords(j);
    $('.sj-svg', root).innerHTML = liveArt(j); $('.sj-svg', root).setAttribute('aria-label', words); $('.sj-words', root).innerHTML = esc(words);
    $('[data-act=hold]', root).textContent = j.held ? 'Let go of the part' : 'Hold the part still';
  } };
}
