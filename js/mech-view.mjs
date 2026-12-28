/* The benches for the mechanical labs. Each has the same shape as the others: mount(root, {board, onChange, say}) returns {paint}. */
import { $, $$ } from './ui.mjs';
import { barArt, beamArt, boltArt, gaugeArt, jobArt, machineArt, scaleArt, sceneArt } from './mech-art.mjs';
import { JOBS, LEVER, MATERIALS, METALS, SCENES, SIDE, SIZES, TORQUES, barView, boltView, brackets, comma, fits, gearsOut, leverEffort, ropePull, round, scaleReads, sceneFault, tipOf } from './mech.mjs';

const shell = (h, controls) => `<svg class="hs-svg" viewBox="0 0 340 ${h}" role="img"></svg><p class="small hs-words" role="status"></p>${controls}`;
const group = (title, key, list, cls = 'seg') => `<fieldset class="hs-set" data-group="${key}"><legend>${title}</legend><div class="${cls}">${list.map(([k, name]) => `<button type="button"${cls === 'seg' ? '' : ' class="btn quiet"'} data-set="${key}" data-to="${k}">${name}</button>`).join('')}</div></fieldset>`;
/** Buttons that each set one value of the model. */
function wire(root, model, after) { $$('[data-set]', root).forEach(b => { b.onclick = () => { const m = model(), k = b.dataset.set; m[k] = typeof m[k] === 'number' ? +b.dataset.to : typeof m[k] === 'boolean' ? b.dataset.to === 'true' : b.dataset.to; after(m, k); }; }); }
function put(root, model, art, words) {
  const svg = $('.hs-svg', root), p = $('.hs-words', root); svg.innerHTML = art; svg.setAttribute('aria-label', words); if (p.textContent !== words) p.textContent = words;
  $$('[data-set]', root).forEach(b => b.setAttribute('aria-pressed', String(String(model[b.dataset.set]) === b.dataset.to)));
}
/** Shows only the named groups of buttons. */
const only = (root, keys) => $$('[data-group]', root).forEach(g => { g.hidden = !keys.includes(g.dataset.group); });
const YESNO = (a, b) => [['false', a], ['true', b]];

export function mountScale(root, { board, onChange, say }) {
  root.innerHTML = shell(200, group('Place', 'place', [['earth', 'Earth'], ['moon', 'Moon']]) + group('Scale', 'tool', [['spring', 'Spring scale'], ['balance', 'Balance']]));
  wire(root, () => board().scale, () => { say(''); onChange(); });
  return { paint() {
    const s = board().scale, r = scaleReads(s); only(root, s.fixed ? [] : ['place', 'tool']);
    put(root, s, scaleArt(s), `${s.hide ? 'A box' : `A box of ${s.mass} kg`} on a ${s.tool === 'balance' ? 'balance' : 'spring scale'}, on the ${s.place === 'moon' ? 'Moon' : 'Earth'}. ${s.ask ? 'What the scale shows is for you to work out.' : `The scale shows ${r.value} ${r.unit}.`}`);
  } };
}

export function mountScene(root, { board, onChange, say }) {
  root.innerHTML = shell(204, '<fieldset class="hs-set"><legend>Arrows in the diagram</legend><div class="hs-tools" id="meForces"></div></fieldset><div class="row"><button type="button" class="btn" id="meCheck">Check my diagram</button></div>');
  let drawn = '';
  $('#meCheck', root).onclick = () => { const s = board().scene; s.checked = true; const fault = sceneFault(s); say(fault); onChange(); };
  return { paint() {
    const s = board().scene, { forces, words } = SCENES[s.scene];
    if (drawn !== s.scene) {
      drawn = s.scene; $('#meForces', root).innerHTML = Object.entries(forces).map(([id, [name]]) => `<button type="button" class="btn quiet" data-force="${id}">${name}</button>`).join('');
      $$('[data-force]', root).forEach(b => { b.onclick = () => { const now = board().scene, id = b.dataset.force; now.on = now.on.includes(id) ? now.on.filter(x => x !== id) : [...now.on, id]; now.checked = false; say(''); onChange(); }; });
    }
    $$('[data-force]', root).forEach(b => b.setAttribute('aria-pressed', String(s.on.includes(b.dataset.force))));
    put(root, s, sceneArt(s), `${words} ${s.on.length ? `Arrows so far: ${s.on.map(id => forces[id][0]).join('; ')}.` : 'No arrows yet.'}`);
  } };
}

export function mountBeam(root, { board, onChange, say }) {
  const n = k => [1, 2, 3, 4, 5, 6].map(i => [i, k === 'at' ? `${i * 100}` : `${i}`]);
  root.innerHTML = shell(214, group('Coins on the right', 'coins', n()) + group('Their mark', 'mark', n()) + group('Load, in mm from the left bracket', 'at', [0, 150, 300, 450, 600].map(x => [x, `${x}`])));
  wire(root, () => board().beam, () => { say(''); onChange(); });
  return { paint() {
    const b = board().beam, t = tipOf(b); only(root, b.controls || []); $('.hs-svg', root).setAttribute('viewBox', `0 0 340 ${b.mode === 'shelf' ? 214 : 164}`);
    const two = b.mode === 'shelf' ? brackets(b) : null;
    put(root, b, beamArt(b), b.mode === 'shelf' ? `A shelf on two brackets, ${b.span} mm apart. A load of ${b.load} N stands ${b.at} mm from the left bracket. ${b.ask ? '' : `The left bracket pushes up with ${round(two.left, 1)} N, and the right one with ${round(two.right, 1)} N.`}`
      : b.mode === 'forces' ? `A level bar on one pivot. ${b.left} N presses down ${b.leftArm} m to the left of it. ${b.ask ? 'An unknown force' : `${b.right} N`} presses down ${b.rightArm} m to the right of it.`
        : `Left: ${b.leftCoins} coin${b.leftCoins > 1 ? 's' : ''} at mark ${b.leftMark}. Right: ${b.coins} coin${b.coins > 1 ? 's' : ''} at mark ${b.mark}. ${t ? `The ${t > 0 ? 'right' : 'left'} side goes down.` : 'The bar is level.'}`);
  } };
}

export function mountMachine(root, { board, onChange, say }) {
  root.innerHTML = shell(214, group('Pivot, in m from the load', 'pivot', [0.2, 0.4, 0.5, 1].map(x => [x, `${x}`])) + group('Rope parts that hold the load', 'parts', [1, 2, 3, 4, 5, 6].map(x => [x, `${x}`])) + group('Teeth on the driven gear', 'driven', [12, 24, 36, 48].map(x => [x, `${x}`])) + group('Between the gears', 'idler', YESNO('Nothing', 'An idler')));
  wire(root, () => board().machine, () => { say(''); onChange(); });
  return { paint() {
    const m = board().machine, g = m.kind === 'gears' ? gearsOut(m) : null; $('.hs-svg', root).setAttribute('viewBox', `0 0 340 ${m.kind === 'lever' ? 164 : 214}`); only(root, m.fixed ? [] : { lever: ['pivot'], pulley: ['parts'], gears: ['driven', 'idler'] }[m.kind]);
    put(root, m, machineArt(m), m.kind === 'lever' ? `A lever ${LEVER} m long. The load of ${m.load} N is ${m.pivot} m from the pivot, and the push is ${round(LEVER - m.pivot, 1)} m from it. ${m.ask ? '' : `The push is ${round(leverEffort(m), 1)} N.`}`
      : m.kind === 'pulley' ? `${m.parts} rope part${m.parts > 1 ? 's hold' : ' holds'} a load of ${m.load} lb. ${m.ask ? '' : `The pull on the rope is ${round(ropePull(m), 1)} lb.`}`
        : `A motor gear with ${m.teeth} teeth turns at ${m.rpm} rpm with ${m.torque} N·m. ${m.idler ? 'An idler passes the turn on. ' : ''}The driven gear has ${m.driven} teeth. ${m.ask ? '' : `It turns at ${round(g.rpm)} rpm with ${round(g.torque, 1)} N·m, `}${m.ask ? 'It turns ' : ''}in ${g.same ? 'the same' : 'the opposite'} direction.`);
  } };
}

export function mountBar(root, { board, onChange, say }) {
  root.innerHTML = shell(218, group('Load, in lb', 'load', [0, 2000, 4000, 6000, 8000, 10000].map(x => [x, comma(x)]), 'hs-tools three') + group('Area, in square inches', 'area', [0.2, 0.4, 0.6, 0.8].map(x => [x, `${x}`])) + '<div class="row"><button type="button" class="btn quiet" id="meNew">Put in a new bar</button></div>');
  const fresh = b => { b.worst = 0; b.load = b.hold || 0; };
  wire(root, () => board().bar, (b, k) => { say(''); if (k === 'area') b.worst = 0; b.worst = Math.max(b.worst, b.load / b.area); onChange(); });
  $('#meNew', root).onclick = () => { fresh(board().bar); say('A new bar is in the machine.'); onChange(); };
  return { paint() {
    const b = board().bar, v = barView(b); only(root, b.controls || []); $('#meNew', root).hidden = !(b.controls || []).includes('load');
    put(root, b, barArt(b), `${METALS[b.metal].name} bar, 100 in long, with an area of ${b.area} in². The load is ${comma(b.load)} lb. ${b.ask ? '' : `The stress is ${comma(round(v.stress))} psi, and the bar is ${round(v.stretch, 3)} in longer than at the start. `}${v.yielded ? `It has yielded: ${round(v.kept, 3)} in of that will stay.` : 'It has not yielded.'}`);
  } };
}

export function mountJob(root, { board, onChange, say }) {
  root.innerHTML = shell(196, group('Material', 'pick', Object.entries(MATERIALS).map(([k, m]) => [k, m.name]), 'hs-tools'));
  wire(root, () => board().job, () => { say(''); onChange(); });
  return { paint() {
    const j = board().job, m = MATERIALS[j.pick]; only(root, j.fixed ? [] : ['pick']);
    put(root, j, jobArt(j), `${j.fixed ? '' : `${JOBS[j.job].words} `}${m ? `${m.name}: density ${m.density} g/cm³, stiffness ${m.stiff} GPa, ${m.yields ? `yields at ${m.yields} MPa` : 'breaks without yielding'}.${j.fixed ? '' : fits(j) ? ' It meets every need.' : ' It fails at least one need.'}` : 'No material chosen yet.'}`);
  } };
}

export function mountBolt(root, { board, onChange, say }) {
  root.innerHTML = shell(210, group('Torque, in ft·lb', 'torque', TORQUES.map(t => [t, `${t}`])) + group('Threads', 'oiled', YESNO('Dry', 'Oiled')) + group('Bolt', 'grade', [2, 5, 8].map(g => [g, `Grade ${g}`])));
  wire(root, () => board().bolt, () => { say(''); onChange(); });
  return { paint() {
    const b = board().bolt, v = boltView(b); only(root, b.controls || []);
    put(root, b, boltArt(b), `A 1/2 inch Grade ${b.grade} bolt with ${b.oiled ? 'oiled' : 'dry'} threads, tightened to ${b.torque} ft·lb. ${b.ask ? '' : `The clamp force is ${comma(round(v.clamp))} lb. `}The plates are pushed sideways with ${comma(SIDE)} lb, and they ${v.slides ? 'slide' : 'hold'}.${v.spoiled ? ' But the bolt is past its limit, and stays stretched.' : ''}`);
  } };
}

export function mountGauge(root, { board, onChange, say }) {
  root.innerHTML = shell(288, group('Caliper on the part', 'at', Object.entries(SIZES).map(([k, [name]]) => [k, name]), 'hs-tools'));
  wire(root, () => board().gauge, () => { say(''); onChange(); });
  return { paint() { const p = board().gauge; put(root, p, gaugeArt(p), `The drawing asks for: width 60 ± 0.3, hole ⌀8 +0.2 / −0, thickness 5 ± 0.1, hole position 20. The title block says ± 0.2 unless noted, in mm. ${p.at ? `${SIZES[p.at][0]} of the real part: ${p.sizes[p.at].toFixed(2)} mm.` : 'Nothing measured yet.'}`); } };
}
