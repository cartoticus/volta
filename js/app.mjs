/* VOLTA: screens. The learning rules live in arc.mjs and the ARC engine in arc/; this file asks them
   which phase a module is in, draws that phase, and reports what the learner did. */
import * as arc from './arc.mjs';
import { $, $$, esc, markdown, toast, announce, plural, duration, DANGER, CAR_DANGER, PAPER_ONLY, GRID_DANGER, REPAIR_DANGER, AC_DANGER, CCTV_DANGER, MECH_DANGER, SERVICE_DANGER, masterDanger } from './ui.mjs';
import { mountTools } from './tools.mjs';
import { mountBench, mountCarBench, mountRepairBench } from './bench.mjs';
import { mountGateSystem } from './cctv-view.mjs';
import { GATE_CIRCUIT } from './circuit.mjs';
import { CAR_GATE } from './car-circuits.mjs';
import { REPAIR_GATE } from './repair-board.mjs';
import { LABS, labById, labFor } from './labs.mjs';
import { mountBread } from './bread-view.mjs';
import { compare, isPlaced, loose, makeBread } from './breadboard.mjs';
import { manualNote, walkGuide } from './service-view.mjs';
import { mountLab, labCards, resetLabs } from './lab-view.mjs';
import { mountMeter } from './meter-view.mjs';
import { mountKit } from './kit-view.mjs';
import { bandSVG, figure } from './figures.mjs';
import { FOCUS, focus, setFocus, inFocus, termInFocus, isTheory, theoryOn, isMech, isMaster, isService, hidingUnreviewed, setHiding, changesOnly } from './focus.mjs';
import { mountTracks } from './tracks.mjs';
import { changeBox, changeList, editionCard, mountEditions } from './editions.mjs';
import { VERSION, CHANGES } from './version.mjs';

const main = $('#main'), overlay = $('#overlay');
/** The learner's path: everything but the optional track, unless they added it. */
const onPath = () => arc.modules.filter(m => (!isTheory(m) || theoryOn()) && !arc.held(m));
const shown = () => { const list = onPath().filter(m => inFocus(m)); return focus() === 'mechanical' ? [...list.filter(isMech), ...list.filter(m => !isMech(m))] : list; };      // with that switch on, its own lessons come first
const title = id => arc.byId(id).content.title;
const getJSON = async url => { const r = await fetch(url); if (!r.ok) throw new Error(`${r.status} ${url}`); return r.json(); };

/* ================= status text ================= */
function status(id) {
  const s = phaseStatus(id);
  return arc.pendingUpdate(id) ? { ...s, text: `${s.text}. Lesson updated` } : s;
}
function phaseStatus(id) {
  const p = arc.phase(id);
  if (p === 'LOCKED') {
    const need = arc.missingPrereqs(id);
    if (!need.length) return { text: 'Ready to start', cls: 'active' };
    const waiting = need.map(n => arc.phase(n) === 'CONSOLIDATION_PENDING' ? `${title(n)} (${duration(arc.waitMs(n))} left)` : title(n));
    return { text: `Opens after ${waiting.join(' and ')}`, cls: '', wait: true };
  }
  if (p === 'CONSOLIDATION_PENDING') return { text: `Passed. First review in ${duration(arc.waitMs(id))}`, cls: 'passed', wait: true };
  if (p === 'NEEDS_RECALIBRATION') return { text: 'Slipped in review. Pass the gate again', cls: 'passed' };
  if (arc.reviewReady(id)) return { text: 'Review ready', cls: `passed${p === 'MASTERED' ? ' mastered' : ''}` };
  if (p === 'PHASE_4_SPACED_QUEUE' || p === 'MASTERED') {
    const d = Math.max(1, Math.ceil((Date.parse(arc.state.cards[id].due) - Date.now()) / 864e5));
    return { text: `${p === 'MASTERED' ? 'Mastered' : 'Passed'}. Next review in ${plural(d, 'day')}`, cls: `passed${p === 'MASTERED' ? ' mastered' : ''}`, wait: true };
  }
  return { text: p === 'PHASE_3_SYNTHESIS' ? 'Gate passed. One exercise left' : 'In progress', cls: p === 'PHASE_3_SYNTHESIS' ? 'passed active' : 'active' };
}

/* ================= views ================= */
let view = 'home', labId = '', part = '', meter = null, kit = null, glossary = null, reading = {}, rules = null, rulesField = null;
const VIEWS = { home, modules: modulesView, tracks: tracksView, bench: benchView, labs: labView, meter: meterView, glossary: glossaryView, rules: rulesView, kit: kitView, progress: progressView };
/** Where the address bar should point. A lab has its own address, such as #labs/light-a-lamp. */
const route = () => [view, view === 'labs' && labId, part].filter(Boolean).join('/');
function show(name, focus = true) {
  const [first, second = '', third = ''] = name.split('/');
  view = VIEWS[first] ? first : 'home';
  labId = view === 'labs' ? second : ''; part = view === 'labs' ? third : view === 'meter' ? second : '';      // part: one setting, in the meter guide or its labs
  if (view === 'labs' && !labById(labId)) { view = 'bench'; part = ''; }
  const tab = { rules: 'modules', kit: 'modules', tracks: 'modules', labs: 'bench', meter: 'bench' }[view] || view;
  $$('.tab').forEach(t => { if (t.dataset.view === tab) t.setAttribute('aria-current', 'page'); else t.removeAttribute('aria-current'); });
  if (location.hash.slice(1) !== route()) history.replaceState(null, '', '#' + route());
  refresh();
  if (focus) { scrollTo(0, 0); main.focus({ preventScroll: true }); }
}
function refresh() {
  arc.tick();
  const n = arc.state.streak.count;
  $('#streak').innerHTML = n ? `<b>${n}</b> day streak` : '';
  drawFocus();
  VIEWS[view]();
}

/* The bar above the page that chooses the field. */
const NOTE = { electrical: 'All electrical topics.', automotive: 'Automotive topics and the shared electrical basics they build on.', mechanical: 'Mechanical topics first, then what they share with electrical.' };
const isCar = m => m.dag_branch.startsWith('ee.auto');
const OWN = {                              // does this field have lessons of its own yet?
  electrical: () => true,
  automotive: m => isCar(m) || isService(m),
  mechanical: isMech,
};
function drawFocus() {
  const bar = $('#focusBar'), on = focus() !== 'all', hidden = onPath().length - shown().length;
  bar.hidden = !['home', 'modules', 'bench', 'glossary', 'kit'].includes(view);
  const ready = arc.modules.some(m => OWN[focus()]?.(m));
  $('#focusNote').textContent = !on ? '' : view === 'kit' ? `Tools and materials for ${FOCUS[focus()].toLowerCase()} work, and the ones every field shares.` : `${NOTE[focus()]}${ready ? '' : ` ${FOCUS[focus()]} lessons are not built yet, so for now you will see the shared lessons and ${FOCUS[focus()].toLowerCase()} glossary terms.`}${hidden ? ` ${plural(hidden, 'lesson')} hidden.` : ''}`;
  $$('[data-focus]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.focus === focus())));
}
$('#focusSeg').innerHTML = Object.entries(FOCUS).map(([k, v]) => `<button data-focus="${k}" aria-pressed="false">${v}</button>`).join('');
$$('[data-focus]').forEach(b => { b.onclick = () => { setFocus(b.dataset.focus); rulesField = focus() === 'mechanical' ? 'mechanical' : 'electrical'; refresh(); announce(`Showing ${FOCUS[focus()]}`); }; });

function today() {
  const due = arc.due();
  if (due.length) return { h: `${plural(due.length, 'review')} ready`, p: `Start with ${title(due[0].id)}. Recalling it now, just as it begins to fade, is what makes it last.`, id: due[0].id, cta: 'Review now' };
  const mid = shown().find(m => /^PHASE_[0-3]_|NEEDS/.test(arc.phase(m.id)));
  if (mid) return { h: 'Pick up where you left off', p: `${title(mid.id)} is part-way through.`, id: mid.id, cta: 'Resume' };
  // Among everything, the mechanical set is an offer beside the other lessons, until the learner has started it or has no other lesson left to start.
  const ready = m => arc.phase(m.id) === 'LOCKED' && !arc.missingPrereqs(m.id).length, aside = focus() !== 'mechanical' && !arc.modules.some(m => isMech(m) && arc.phase(m.id) !== 'LOCKED') && shown().some(m => !isMech(m) && !isService(m) && arc.phase(m.id) === 'LOCKED');
  const next = shown().find(m => ready(m) && !(aside && isMech(m))), mech = aside && shown().find(m => isMech(m) && ready(m));
  if (next) {
    const begin = !arc.meters().passed, own = isMech(next), core = shown().filter(m => !isTheory(m) && !isMaster(m) && !isService(m) && isMech(m) === own);
    const other = (!isTheory(next) && shown().find(m => isTheory(m) && ready(m))) || mech;
    return { other, h: begin ? (own ? 'Start with a push and a pull' : 'Start with one loop and one battery') : `Next: ${title(next.id)}`,
      p: begin && own ? `${core.length} modules take you from "what is a force?" to reading a technical drawing. Each one ends in a gate: a task you have to get right. You need no electrical lesson and no kit.` : begin ? `${core.length} modules take you from "what is voltage?" to ${core.some(isCar) ? 'finding a fault in a car' : 'Ohm\'s law and safe habits'}. Each one ends in a gate: a task you have to get right. No kit is needed.` : next.summary, id: next.id, cta: begin ? 'Start the first module' : 'Start' };
  }
  const wait = arc.modules.filter(m => !arc.held(m) && arc.phase(m.id) === 'CONSOLIDATION_PENDING').map(m => arc.waitMs(m.id));
  if (wait.length) return { other: mech, h: 'Good work. Now let it settle', p: `Your next review opens in ${duration(Math.min(...wait))}. Until then, every lesson is open to read and the bench has fresh faults.`, view: 'bench', cta: 'Go to the bench' };
  return { other: mech, h: 'You are caught up', p: 'Reviews come back on their own schedule. The bench is a good place to stay sharp.', view: 'bench', cta: 'Go to the bench' };
}

function home() {
  const t = today(), m = arc.meters(shown()), pct = x => (m.n ? Math.round(x / m.n * 100) : 0);
  const bar = (name, x, note, cls = '') => `<div><div class="meter-top"><span>${name}</span><span>${x} of ${m.n}</span></div><div class="bar ${cls}"><i style="width:${pct(x)}%"></i></div><p>${note}</p></div>`;
  main.innerHTML = `<h1 class="sr">Home</h1>
    ${arc.loadProblem ? `<div class="note bad">${esc(arc.loadProblem)}</div>` : ''}
    <section class="today"><div><h2>${esc(t.h)}</h2><p>${esc(t.p)}</p></div><div class="today-go"><button class="btn" id="todayGo">${esc(t.cta)}</button>${t.other ? `<button class="btn quiet" id="todayOther">Or ${esc(title(t.other.id))}</button>` : ''}</div></section>
    <div class="home-grid"><section><h2>Your path</h2><ol class="trace">${shown().map(x => { const s = status(x.id); return `<li class="${s.cls}"><i class="pad" aria-hidden="true"></i><button data-status="${esc(x.id)}"><b>${esc(x.content.title)}</b><span class="st">${esc(s.text)}</span></button></li>`; }).join('')}</ol>${theoryOn() || !inFocus(TRACK) ? '' : '<p class="offer">Want the math behind it? College theory is an optional track. <button class="btn quiet" data-tracks>Choose your path</button></p>'}</section>
    <section><h2>Progress</h2><div class="meters">${bar('Read', m.read, 'Lessons you have finished reading.')}${bar('Gates passed', m.passed, 'You proved you understood it that day.')}${bar('Mastered', m.mastered, 'You kept recalling it over weeks: 60 days between reviews, or 30 for skill modules.', 'm')}</div></section></div>`;
  $('#todayGo').onclick = () => (t.id ? openModule(t.id) : show(t.view));
  if (t.other) $('#todayOther').onclick = () => openModule(t.other.id);
  openTracks();
  $$('[data-status]').forEach(b => { b.onclick = () => openStatus(b.dataset.status); });
}

const pct = (n, name) => `<div class="pct"><div class="bar${n === 100 ? ' m' : ''}" role="progressbar" aria-label="${esc(name)} completion" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${n}"><i style="width:${n}%"></i></div><span>${n}%</span></div>`;
function modulesView() {
  const master = shown().filter(isMaster), only = changesOnly() && master.length > 0;      // with the changes alone, nothing else is listed
  const list = only ? master.filter(m => arc.changesFor(m).length) : shown(), units = [...new Set(list.map(m => m.unit))];
  main.innerHTML = `<div class="view-head"><h1>Modules</h1><p>Every lesson is open to read at any time, and starts with one quick guess. Status shows your next step. Gates open in order, because later ones rely on earlier ones. Percentages come from gates and reviews, not from reading.</p></div>
    <article class="mod rules-card"><div><h3>OSHA and governance</h3><p>Who sets the safety rules for electrical and mechanical work, and what the main ones say.</p></div><button class="btn quiet" id="toRules">Read the rules</button></article>
    ${inFocus(GUIDE) ? `<article class="mod rules-card"><div><h3>How to use a multimeter</h3><p>Every setting on the dial: what it measures, what it is commonly used for, and how to connect it.</p></div><button class="btn quiet" data-meter>Open the guide</button></article>` : ''}
    <article class="mod rules-card"><div><h3>Tools and materials</h3><p>What common tools and materials are for, how to choose them, and how to use them safely.</p></div><button class="btn quiet" id="toKit">See tools and materials</button></article>
    ${inFocus(TRACK) ? `<article class="mod rules-card"><div><h3>College theory</h3><p>${theoryOn() ? 'This optional track is on your path. Its lessons are at the end of this page.' : 'An optional track of ten pencil-and-paper lessons, from Kirchhoff\'s laws to AC power.'}</p></div><button class="btn quiet" data-tracks>Choose your path</button></article>` : ''}
    ${inFocus(TRACK) && waiting().length ? `<article class="mod rules-card" id="masterCard"><div><h3>Master electrician theory</h3><p>${hidingUnreviewed() ? `${plural(waiting().length, 'lesson')} hidden on this device until an electrician has reviewed them.` : `${plural(waiting().length, 'lesson')} not yet reviewed by an electrician. You can hide them on this device until they are.`}</p></div><button class="btn quiet" id="masterHide">${hidingUnreviewed() ? 'Show them' : 'Hide until reviewed'}</button></article>` : ''}
    ${master.length ? editionCard(master.reduce((n, m) => n + arc.changesFor(m).length, 0)) : ''}
    ${units.map(u => `<section class="unit"><div class="unit-head"><h2>${esc(u)}</h2>${pct(arc.topicCompletion(shown().filter(m => m.unit === u)), u)}</div>${list.filter(m => m.unit === u).map(m => {
      const s = status(m.id);
      return `<article class="mod"><div><h3>${esc(m.content.title)}</h3><p>${esc(m.summary)}</p><p class="st${s.wait ? ' wait' : ''}">${esc(s.text)}</p>${pct(arc.completion(m.id), m.content.title)}</div>
        <div class="row"><button class="btn" data-status="${esc(m.id)}">Status<span class="sr">: ${esc(m.content.title)}</span></button><button class="btn quiet" data-read="${esc(m.id)}">Read<span class="sr">: ${esc(m.content.title)}</span></button>${labFor(m.id) ? `<button class="btn quiet" data-lab="${esc(labFor(m.id).id)}">Lab<span class="sr">: ${esc(labFor(m.id).title)}</span></button>` : ''}</div></article>${only ? changeList(m) : ''}`;
    }).join('')}</section>`).join('')}`;
  $$('[data-status]').forEach(b => { b.onclick = () => openStatus(b.dataset.status); });
  $$('[data-read]').forEach(b => { b.onclick = () => openReader(b.dataset.read); });
  openLabs(); openMeter(); openTracks();
  if ($('#masterHide')) $('#masterHide').onclick = () => { flipHiding(); modulesView(); $('#masterHide').focus({ preventScroll: true }); };
  mountEditions(main, text => { modulesView(); toast(text); });
  $('#toRules').onclick = () => show('rules');
  $('#toKit').onclick = () => show('kit');
}

/* The optional track goes with the electrical field. */
const TRACK = { tracks: ['electrical'] };
const openTracks = () => $$('[data-tracks]').forEach(b => { b.onclick = () => show('tracks'); });
/** The master electrician lessons that nobody qualified has signed off. */
const waiting = () => arc.modules.filter(m => arc.unreviewed(m) && arc.inEdition(m));
function flipHiding() {
  const on = !hidingUnreviewed(); setHiding(on);
  toast(on ? 'Hidden on this device until reviewed' : 'Master electrician lessons are showing');
}
function tracksView() {
  const theory = arc.modules.filter(isTheory), first = theory[0];
  mountTracks(main, { main: arc.modules.filter(m => !isTheory(m) && !isMaster(m) && !isMech(m) && !isService(m)), mech: arc.modules.filter(isMech), service: arc.modules.filter(isService), onService: () => { setFocus('automotive'); rulesField = 'electrical'; show('home'); announce('Showing Automotive'); }, onMech: () => { setFocus('mechanical'); rulesField = 'mechanical'; show('home'); announce('Showing Mechanical'); }, theory, master: arc.modules.filter(m => isMaster(m) && arc.inEdition(m)), waiting: waiting().length, onHide: () => { flipHiding(); tracksView(); $('#masterHide').focus({ preventScroll: true }); }, opensAfter: first ? first.prerequisites.map(title).join(' and ') : 'the basics',
    onRead: openReader, onEdition: text => { tracksView(); toast(text); }, onChange: on => { tracksView(); toast(on ? 'College theory is on your path' : 'College theory is off your path'); } });
}

/* A lab is listed wherever its lesson is. */
const labsShown = () => LABS.filter(l => { const m = arc.byId(l.module); return inFocus(m || l) && !(m && arc.held(m)); });
const openLabs = () => $$('[data-lab]').forEach(b => { b.onclick = () => show('labs/' + b.dataset.lab); });
function benchView() {
  mountTools(main, () => meter); loadMeter();
  $('.view-head', main).insertAdjacentHTML('afterend', `${inFocus(GUIDE) ? `<article class="mod rules-card"><div><h3>How to use a multimeter</h3><p>Every setting on the dial: what it measures, what it is commonly used for, and how to connect it.</p></div><button class="btn quiet" data-meter>Open the guide</button></article>` : ''}<section class="section labs"><h2>Labs</h2><p class="muted">${focus() === 'mechanical' ? 'One lab for each lesson listed here.' : `One lab for each lesson on the main path${labsShown().some(l => l.module?.startsWith('volta.mech.')) ? ' and in the mechanical starter set' : ''}, apart from the car lessons, and two for the multimeter.`}${labsShown().some(l => l.module?.startsWith('volta.master.')) ? ' Seven more go with master electrician theory.' : ''} ${labsShown().some(l => l.job) ? ' Each automotive service lesson has a job to walk through on the screen.' : ''} Do each step yourself and get told when it is right. Labs above 24 V are on the screen only. All are open now.</p>${labCards(labsShown())}</section><h2 class="block-h">Quick tools</h2>`);
  openLabs(); openMeter();
}
/* The multimeter guide goes with the multimeter lesson's fields. */
const GUIDE = { tracks: ['electrical', 'automotive'] };
const openMeter = () => $$('[data-meter]').forEach(b => { b.onclick = () => show('meter'); });
async function loadMeter() {
  if (!meter) { const from = route(); try { meter = await getJSON('./data/meter.json'); } catch { /* the screens below say so */ } if (route() !== from) return false; }
  return true;
}
async function meterView() {
  if (!meter) main.innerHTML = '<div class="view-head"><h1>How to use a multimeter</h1><p>Loading…</p></div>';
  if (!await loadMeter()) return;
  if (!meter) { $('.view-head p').textContent = 'This section could not be loaded. Try again when you are online.'; return; }
  mountMeter(main, { data: meter, at: part, onLab: r => show('labs/' + r), onBack: () => show('bench') });
}
const meterSources = id => (meter ? `<ul>${meter.settings.filter(s => s.lab === id).map(s => `<li>${esc(s.name)}: ${s.src.map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.t)}</a>`).join(' and ')}</li>`).join('')}</ul>` : '<p>The source list could not be loaded. Reload the page when you are online.</p>');
async function labView() {
  const hidden = arc.byId(labById(labId).module);
  if (hidden && arc.held(hidden)) { show('bench'); return; }      // a saved link to a lab whose lesson is hidden
  if ($('.lab', main)?.dataset.labOpen === labId) return;      // closing a lesson must not clear the board
  if (!meter) main.innerHTML = `<div class="view-head"><h1>${esc(labById(labId).title)}</h1><p>Loading…</p></div>`;
  if (!await loadMeter()) return;
  const lab = labById(labId), m = lab.module && arc.byId(lab.module), after = labsShown().find(l => LABS.indexOf(l) > LABS.indexOf(lab));
  mountLab(main, lab, { lessonTitle: m?.content.title, sources: lab.module ? sourceList({ id: lab.module }) : lab.guide ? meterSources(lab.id) : '', meter, next: after, start: part,
    onBack: () => show('bench'), onLesson: () => openReader(lab.module), onGuide: at => show(at ? `meter/${at}` : 'meter'), onNext: id => show('labs/' + id) });
}

async function glossaryView() {
  main.innerHTML = '<div class="view-head"><h1>Glossary</h1><p>Loading terms…</p></div>';
  try { glossary ||= Object.entries(await getJSON('./data/glossary.json')).map(([slug, g]) => ({ slug, ...g })).sort((a, b) => a.t.localeCompare(b.t)); }
  catch { if (view === 'glossary') $('.view-head p').textContent = 'The glossary could not be loaded. Try again when you are online.'; return; }
  if (view !== 'glossary') return;
  const terms = glossary.filter(g => termInFocus(g)), narrowed = focus() !== 'all';
  const fields = narrowed ? [] : [...new Set(terms.map(g => g.f))], groups = [...new Set(terms.map(g => g.d))].sort();
  const names = { electrical: 'Electrical', mechanical: 'Mechanical', both: 'Both' };
  main.innerHTML = `<div class="view-head"><h1>Glossary</h1><p>${plural(terms.length, 'term')} ${narrowed ? `under ${FOCUS[focus()]}` : 'from electrical and mechanical engineering'}, always open. Written and reviewed by AI, so check anything important elsewhere.</p></div>
    <div class="filters"><label class="small">Search<input type="search" id="gQ" autocomplete="off"></label>
      <label class="small">Topic<select id="gD"><option value="">All topics</option>${groups.map(d => `<option>${esc(d)}</option>`).join('')}</select></label>
      <label class="small"${fields.length > 1 ? '' : ' hidden'}>Field<select id="gF"><option value="">Both fields</option>${fields.filter(f => f !== 'both').map(f => `<option value="${esc(f)}"${f === 'electrical' ? ' selected' : ''}>${esc(names[f] || f)}</option>`).join('')}</select></label></div>
    <p class="small muted" id="gN" aria-live="polite"></p><div id="gList"></div>`;
  const draw = () => {
    const q = $('#gQ').value.trim().toLowerCase(), d = $('#gD').value, f = $('#gF').value;
    const rank = g => { const n = [g.t, ...(g.aka || [])].map(x => x.toLowerCase()); return n.includes(q) ? 0 : n.some(x => x.startsWith(q)) ? 1 : n.some(x => x.includes(q)) ? 2 : g.def.toLowerCase().includes(q) ? 3 : 9; };
    let hits = terms.filter(g => (!d || g.d === d) && (!f || g.f === f || g.f === 'both'));
    if (q) hits = hits.map(g => [rank(g), g]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    const cap = 80;
    $('#gN').textContent = hits.length > cap ? `Showing ${cap} of ${hits.length}. Search or pick a topic to narrow it.` : plural(hits.length, 'term');
    $('#gList').innerHTML = hits.slice(0, cap).map(g => `<article class="gl"><h3>${esc(g.t)}${g.sym ? ` <span class="sym">${esc(g.sym)}</span>` : ''}</h3>${g.theory ? DANGER : ''}${g.aka?.length ? `<p class="small">Related: ${esc(g.aka.join(', '))}</p>` : ''}<p>${esc(g.def)}</p>${g.why ? `<p>${esc(g.why)}</p>` : ''}${g.ex ? `<p><i>${esc(g.ex)}</i></p>` : ''}</article>`).join('') || '<p>No match. Try a shorter word.</p>';
  };
  $('#gQ').oninput = draw; $('#gD').onchange = draw; $('#gF').onchange = draw; draw();
}

async function rulesView() {
  if (!rules) {
    main.innerHTML = '<div class="view-head"><h1>OSHA and governance</h1><p>Loading…</p></div>';
    try { rules = await getJSON('./data/governance.json'); }
    catch { if (view === 'rules') $('.view-head p').textContent = 'This section could not be loaded. Try again when you are online.'; return; }
    if (view !== 'rules') return;
  }
  rulesField ||= focus() === 'mechanical' ? 'mechanical' : 'electrical';
  const f = rules.fields.find(x => x.id === rulesField), KIND = { law: 'The law', standard: 'Voluntary unless adopted' };
  const table = t => `<table class="log"><thead><tr>${t.head.map(h => `<th scope="col">${esc(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map(r => `<tr>${r.map(c => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
  main.innerHTML = `<div class="view-head"><h1>OSHA and governance</h1><p>${esc(f.lead)}</p></div>
    <div class="note bad ai-notice"><h3>Warning: written and reviewed by AI only</h3><p>This is a learning summary, not legal advice or a compliance guide. It leaves out exceptions, and rules change. Read the linked rule itself and ask a qualified person before you rely on any of it.</p><p>Sources checked ${esc(rules.checked)}.</p></div>
    <div class="seg fields" role="group" aria-label="Field">${rules.fields.map(x => `<button class="btn${x.id === f.id ? '' : ' quiet'}" data-field="${esc(x.id)}" aria-pressed="${x.id === f.id}">${esc(x.name)}</button>`).join('')}</div>
    ${f.sections.map(s => `<section class="section rules"><h2>${esc(s.h)}${s.kind ? ` <span class="kind">${KIND[s.kind]}</span>` : ''}</h2>${s.items.map(x => `<article class="gl"><h3>${esc(x.t)}</h3><p>${esc(x.p)}</p>${x.table ? table(x.table) : ''}<p class="small sources">${[x, x.also].filter(Boolean).map(l => `<a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.src)}</a>`).join(' and ')}</p></article>`).join('')}</section>`).join('')}`;
  $$('[data-field]').forEach(b => { b.onclick = () => { rulesField = b.dataset.field; rulesView(); $(`[data-field="${rulesField}"]`).focus(); }; });
}

async function kitView() {
  if (!kit) {
    main.innerHTML = '<div class="view-head"><h1>Tools and materials</h1><p>Loading…</p></div>';
    try { kit = await getJSON('./data/kit.json'); }
    catch { if (view === 'kit') $('.view-head p').textContent = 'This section could not be loaded. Try again when you are online.'; return; }
    if (view !== 'kit') return;
  }
  mountKit(main, kit, { items: kit.items.filter(i => inFocus(i)), labs: labsShown(), onLab: id => show('labs/' + id),
    guideLabel: 'How to use a multimeter', onGuide: () => show('meter') });
}

/** "2 of 3", for a result or a saved attempt. Set questions also say how many picks were wrong; attempts saved before 0.5.1 have no pick counts. */
const tally = (r, unit = '') => `${r.right_picks ?? r.correct_count} of ${r.item_count}${unit}${r.wrong_picks ? `, and ${plural(r.wrong_picks, 'wrong pick')}` : ''}`;
const CONF = { 1: 'Guessing', 2: 'Shaky', 3: 'Fairly sure', 4: 'Confident', 5: 'Certain' };
function progressView() {
  const log = arc.state.log.filter(e => arc.byId(e.module_id) && e.computed_q !== undefined).slice(-15).reverse();
  main.innerHTML = `<div class="view-head"><h1>Progress</h1><p>Saved in this browser only. Clearing site data erases it.</p></div>
    <section class="section"><h2>How progress works</h2>
      <p><b>The guess</b> comes before every lesson. It is never scored. Trying first, then finding out why, makes the reading stick.</p>
      <p><b>Reading</b> shows what you have covered. It earns no credit on its own. Labs and bench tools are practice, so they earn none either.</p>
      <p><b>A gate</b> is a task you have to get right. You record how sure you are before you see the result, so you find out when you only felt you knew it.</p>
      <p><b>Then you wait 24 hours</b> before the first review, and the next modules open. Recalling something after a night's sleep builds memory; repeating it the same afternoon mostly does not.</p>
      <p><b>Mastered</b> means your reviews have stretched to 60 days apart, or 30 for skill modules. If you forget, the module comes back sooner.</p>
      <p><b>The percentages</b> count proof only. Passing a gate gives a module 25%. Each review you get right moves it closer to 100%, which means mastered. A module that slips in review shows 0% until you pass its gate again. A topic is the average of its modules.</p>
      <p><b>If 3 reviews are due, or one is over 48 hours late,</b> new modules pause until you catch up. Reading and the bench stay open.</p></section>
    <section class="section"><h2>Recent attempts</h2>${log.length ? `<table class="log"><thead><tr><th>Module</th><th>Result</th><th>You said</th></tr></thead><tbody>${log.map(e => `<tr><td>${esc(title(e.module_id))}<br><span class="muted small">${e.site === 'gate' ? 'Gate' : 'Review'}, ${new Date(e.ts).toLocaleDateString()}</span></td><td>${tally(e)}</td><td>${e.predicted_confidence ? CONF[e.predicted_confidence] : '–'}</td></tr>`).join('')}</tbody></table>` : '<p class="muted">Your gate and review results will appear here.</p>'}</section>
    <section class="section"><h2>What's new</h2>${CHANGES.map(c => `<p><b>${c.v}</b>, ${c.date}</p><ul>${c.items.map(i => `<li>${esc(i)}</li>`).join('')}</ul>`).join('')}</section>
    <section class="section"><h2>Start over</h2><p>This erases your VOLTA progress on this device. It cannot be undone.</p><button class="btn danger" id="reset">Erase my progress</button></section>`;
  const b = $('#reset'); let armed = false;
  b.onclick = () => { if (!armed) { armed = true; b.textContent = 'Tap again to erase everything'; return; } arc.reset(); resetLabs(); toast('Progress erased'); show('home'); };
}

/* ================= review notice and sources =================
   Shown until a person signs the module off in provenance.reviewed_by. */
const SAFETY = 'ee.safety';
const sourceList = m => {
  const r = reading[m.id];
  if (!r) return '<p>The source list could not be loaded. Reload the page when you are online.</p>';
  return `<ul>${r.links.map(l => `<li><a href="${esc(l.url)}" target="_blank" rel="noopener">${esc(l.title)}</a>: ${esc(l.covers)}</li>`).join('')}</ul>${r.not_covered ? `<p>${esc(r.not_covered)}</p>` : ''}`;
};
function reviewNotice(m) {
  if (m.provenance.reviewed_by) return '';
  if (m.dag_branch === SAFETY) return `<div class="note bad ai-notice"><h3>Warning: reviewed by AI only</h3><p>No electrician, engineer or other qualified person has checked this safety lesson. It may contain mistakes, and a mistake about electricity can injure or kill.</p><p>Do not rely on it alone. Check it against the sources below, and ask a qualified person before doing electrical work.</p>${sourceList(m)}<p>For the workplace rules, see <b>OSHA and governance</b> on the Modules page.</p></div>`;
  return '<div class="note ai-notice"><b>Reviewed by AI only.</b> No qualified person has checked this lesson yet, so it may contain mistakes. The sources are listed at the end.</div>';
}
const lesson = (m, brief = false) => `${isCar(m) ? CAR_DANGER : ''}${m.dag_branch === 'ee.repair' ? REPAIR_DANGER : ''}${m.dag_branch === 'ee.ac' ? AC_DANGER : ''}${m.dag_branch === 'ee.cctv' ? CCTV_DANGER : ''}${isMech(m) ? MECH_DANGER : ''}${isService(m) ? manualNote() + SERVICE_DANGER : ''}${isMaster(m) ? masterDanger(arc.edition()) : ''}${m.dag_branch === 'ee.theory.ac' ? GRID_DANGER : ''}${isTheory(m) ? PAPER_ONLY : ''}${reviewNotice(m)}${changeBox(m, brief)}${brief ? '' : `<div class="read">${markdown(m.content.reading_markdown)}</div>${isService(m) ? walkGuide(labFor(m.id).job) : ''}`}${m.dag_branch === SAFETY && !m.provenance.reviewed_by ? '' : `<div class="read sources"><h3>Sources</h3>${sourceList(m)}</div>`}`;

/* ================= overlay ================= */
let open = null, back = null;           // open: {id, reader, draft, confidence, result, started, order}
function sheet(phase, heading, body) {
  overlay.innerHTML = `<div class="sheet"><div class="sheet-bar"><span class="phase">${esc(phase)}</span><button class="btn quiet" id="closeSheet">Close</button></div><h2 id="sheetTitle" tabindex="-1">${esc(heading)}</h2><div id="sheetBody">${body}</div></div>`;
  $('#closeSheet').onclick = closeSheet;
  if (overlay.hidden) { back = document.activeElement; overlay.hidden = false; $('#app').inert = true; document.body.style.overflow = 'hidden'; }
  overlay.scrollTop = 0; $('#sheetTitle').focus({ preventScroll: true });
}
function closeSheet() {
  overlay.hidden = true; overlay.innerHTML = ''; $('#app').inert = false; document.body.style.overflow = ''; open = null;
  const id = back?.dataset?.status || back?.dataset?.read, kind = back?.dataset?.status ? 'status' : 'read';
  refresh();
  (id && $$(`[data-${kind}]`).find(b => b.dataset[kind] === id) || main).focus({ preventScroll: true });
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !overlay.hidden) closeSheet(); });

/** The lesson on its own. The guess still comes first, whichever button led here.
    A learner who asked for the changes alone gets those first, and the whole lesson on request. */
function openReader(id, fromStatus = false, whole = false) {
  open = { id, reader: true };
  if (arc.guessPending(id)) return drawGuess(id, () => { arc.guessSeen(id); openReader(id, fromStatus); });
  if (!whole && changesOnly() && arc.changesFor(arc.byId(id)).length) {
    sheet('What changed', title(id), `${lesson(arc.byId(id), true)}<div class="foot"><button class="btn" id="whole">Show the whole lesson</button></div>`);
    go('#whole', () => openReader(id, fromStatus, true)); return;
  }
  sheet('Lesson', title(id), `${lesson(arc.byId(id))}<div class="foot">${fromStatus ? '<button class="btn quiet" id="toStatus">Back to status</button>' : ''}<button class="btn quiet" id="readDone">Mark as read</button></div>`);
  $('#readDone').onclick = () => { arc.markRead(id); if (fromStatus) openStatus(id); else closeSheet(); };
  go('#toStatus', () => openStatus(id));
}
/** The next step itself. A module that is ready begins; one that is locked or paused shows why.
    A lesson updated since the learner's last attempt opens on its status page first, which says so. */
function openModule(id, told = false) { open = { id }; arc.tick(); if (!told && arc.pendingUpdate(id)) return drawStatus(arc.byId(id)); if (arc.phase(id) === 'LOCKED') arc.begin(id); draw(); }
/** Where the module stands. Looking changes nothing. */
function openStatus(id) { open = { id }; drawStatus(arc.byId(id)); }

/** Runs an action only if the click belongs to the module still on screen. */
const go = (sel, fn) => { const b = $(sel, overlay); if (b) b.onclick = fn; };

function draw() {
  const id = open.id, m = arc.byId(id), p = arc.phase(id);
  if (open.result) return drawGateResult(m);
  if (p === 'PHASE_0_PREQUESTION') return drawGuess(id, () => { arc.guessSeen(id); arc.finishGuess(id); draw(); });
  if (p === 'PHASE_1_CHUNK') {
    const t0 = Date.now();
    sheet('Read', title(id), `${sentBack(m)}${lesson(m)}${m.profile === 'SKILL' ? `<div class="note">Next is a <b>skill gate</b>. The clock starts when you open it, and you get ${Math.round(m.gate.expected_duration_s / 60)} minutes. Have paper ready.</div>` : ''}<div class="foot"><button class="btn" id="toGate">Go to the gate</button></div>`);
    go('#toGate', () => { arc.finishReading(id, Date.now() - t0); draw(); });
    return;
  }
  if (p === 'PHASE_2_GATE' || p === 'NEEDS_RECALIBRATION') return drawGate(m);
  if (p === 'PHASE_3_SYNTHESIS') {
    const a = m.analog_synthesis;
    sheet('Away from the screen', title(id), `<p class="ask">${esc(a.prompt)}</p><div class="note"><b>When you have done it, ask yourself:</b> ${esc(a.calibration_question)}</div><p class="small muted"><b>Another way to do this:</b> ${esc(a.accessible_equivalent)}</p><div class="foot"><button class="btn" id="didIt">I have done it</button></div>`);
    go('#didIt', () => { arc.finishSynthesis(id); draw(); });
    return;
  }
  if (arc.reviewReady(id)) return drawReview(m);
  drawStatus(m);
}

/* ---- the guess, then why ---- */
function drawGuess(id, next) {
  const m = arc.byId(id), q = m.content.prequestion, g = arc.guessOf(id);
  if (!q?.options?.length || (g && !arc.guessExplained(id))) return next();
  if (!g) {
    sheet('Guess first', title(id), `<p class="muted">Commit to an answer before you read. A wrong guess costs nothing and is never scored.</p><p class="ask">${esc(q.prompt)}</p>${q.options.map((o, i) => `<button class="choice" data-i="${i}">${esc(o)}</button>`).join('')}`);
    $$('.choice', overlay).forEach(b => { b.onclick = () => { arc.saveGuess(id, +b.dataset.i); drawGuess(id, next); }; });
    return;
  }
  const mine = g.answer, right = q.answer, whyNot = q.why_not?.[mine], last = q.options.length - 1;
  const mark = i => (i === right ? (i === mine ? 'Your guess, and right' : 'Answer') : i === mine ? 'Your guess' : '');
  sheet('Your guess', title(id), `<p class="ask">${esc(q.prompt)}</p>
    <ul class="guess">${q.options.map((o, i) => (i === last && i !== mine ? '' : `<li class="${i === right ? 'right' : i === mine && whyNot ? 'wrong' : ''}"><span>${esc(o)}</span>${mark(i) ? `<b>${mark(i)}</b>` : ''}</li>`)).join('')}</ul>
    ${whyNot ? `<div class="note bad" id="whyNot"><h3>Why your guess does not fit</h3><p>${esc(whyNot)}</p></div>` : ''}
    <div class="note good" id="whyRight"><h3>Why this is the answer</h3><p>${esc(q.why)}</p></div>
    ${m.provenance.reviewed_by ? '' : '<p class="small muted">Reviewed by AI only. The lesson links to its sources.</p>'}
    <div class="foot"><button class="btn" id="toLesson">Now read the lesson</button></div>`);
  go('#toLesson', next);
}

/* ================= module status ================= */
/** Before a pass: the same line whatever was missed, so it cannot say which answers were wrong. */
const ideas = m => (m.gate.revisit ? `<p class="ideas"><b>Ideas to go back over:</b> ${esc(m.gate.revisit)}.</p>` : '');
const row = (a, b) => `<div class="st-row"><span>${esc(a)}</span><span>${esc(b)}</span></div>`;
const missList = (id, missed) => arc.explainMisses(id, missed).map(x => `<div class="miss">${x.order
  ? `<b>The right order</b><ol>${x.order.map((s, i) => `<li>${esc(s.text)}${s.at === i + 1 ? '' : ` <span class="muted">(you put it ${s.at})</span>`}</li>`).join('')}</ol>`
  : `<b>${esc(x.q)}</b>${row('Your answer', x.chose)}${row('Right answer', x.right)}`}</div>`).join('');
function sentBack(m) {
  const last = arc.gateLog(m.id).at(-1);
  return last?.state_after === 'PHASE_1_CHUNK' ? `<div class="note" id="sentBack"><b>Back to the lesson after ${arc.timing(m.id).remediation_threshold} misses in a row.</b> The gate opens again when you have read it.${ideas(m)}</div>` : '';
}

/** The one next step: {h, p, cta, go}. No cta means there is nothing to press. */
function nextStep(m) {
  const id = m.id, p = arc.phase(id), f = arc.fsm(id), on = () => openModule(id, true);
  if (p === 'LOCKED') {
    const need = arc.missingPrereqs(id).filter(n => !(arc.phase(n) === 'CONSOLIDATION_PENDING' && !arc.waitMs(n)));
    if (need.length) {
      const first = need.find(n => arc.phase(n) !== 'CONSOLIDATION_PENDING') || need[0];
      return { h: `Locked until ${need.map(title).join(' and ')} ${need.length > 1 ? 'are' : 'is'} in review`,
        p: `To unlock it, pass the gate there and finish the ${arc.timing(first).consolidation_hours}-hour wait. You can read this lesson now.`,
        list: need.map(n => `${title(n)}: ${status(n).text}`), cta: `Open ${title(first)}`, go: () => openStatus(first) };
    }
    const pause = arc.newMaterialPaused(), late = pause && arc.due()[0];
    if (pause) return { h: 'New modules are paused', p: `This is because ${pause}. Clear your reviews first. Reading and the bench stay open.`, cta: `Review ${title(late.id)}`, go: () => openModule(late.id) };
    return { h: 'Ready to start', p: arc.guessOf(id) ? 'Your guess is in. See why, then read.' : `${m.summary} It opens with one quick guess.`, cta: 'Begin', go: on };
  }
  if (p === 'PHASE_0_PREQUESTION') return arc.guessOf(id) ? { h: 'Next: see why, then read', p: 'Your guess is in.', cta: 'See why', go: on } : { h: 'Next: make your guess', p: 'One question before the lesson. It is never scored.', cta: 'Make your guess', go: on };
  if (p === 'PHASE_1_CHUNK') return { h: 'Next: read the lesson', p: 'The gate opens when you have read it.', cta: 'Read the lesson', go: on };
  if (p === 'PHASE_2_GATE' || p === 'NEEDS_RECALIBRATION') {
    const again = p === 'NEEDS_RECALIBRATION', miss = f.consecutive_failures, left = arc.timing(id).remediation_threshold - miss, live = arc.openAttempt(id);
    return { h: again ? 'Next: pass the gate again' : miss ? 'Next: try the gate again' : 'Next: pass the gate',
      p: [again ? 'A review slipped, so prove it once more.' : '', miss ? `${plural(miss, 'miss', 'misses')} in a row so far. ${left === 1 ? 'One more sends' : `${left} more send`} you back to the lesson.` : again ? '' : 'A task you have to get right.', live ? 'You have an attempt open, and its clock is running.' : ''].filter(Boolean).join(' '),
      cta: live ? 'Continue the gate' : 'Start the gate', go: on };
  }
  if (p === 'PHASE_3_SYNTHESIS') return { h: 'Next: do it on paper', p: 'You passed the gate. Now do it once away from the screen.', cta: 'See the exercise', go: on };
  if (p === 'CONSOLIDATION_PENDING' && arc.waitMs(id)) return { h: 'Passed. Your first review opens in', count: duration(arc.waitMs(id)), p: 'The wait is part of the method. Recalling this tomorrow will do far more than repeating it today. Modules that depend on it open then too.', wait: true };
  if (p === 'CONSOLIDATION_PENDING' || arc.reviewReady(id)) return { h: 'Your review is ready', p: 'Answer it from memory.', cta: 'Start the review', go: on };
  const other = arc.due().find(x => x.id !== id);
  return { h: phaseStatus(id).text, p: 'Nothing is due here today.', cta: other ? `Review ${title(other.id)}` : '', go: () => openModule(other.id) };
}
const AT = { PHASE_1_CHUNK: 2, PHASE_2_GATE: 3, NEEDS_RECALIBRATION: 3, PHASE_3_SYNTHESIS: 4, CONSOLIDATION_PENDING: 5, PHASE_4_SPACED_QUEUE: 6, MASTERED: 7 };
function stepList(m) {
  const id = m.id, p = arc.phase(id), g = arc.guessOf(id), early = !(p in AT), at = early ? (g?.seen ? 2 : g ? 1 : 0) : AT[p];
  const names = ['Guess', 'See why', 'Read the lesson', 'Pass the gate', 'Do it on paper', `Wait ${arc.timing(id).consolidation_hours} hours`, 'Reviews', 'Mastered'];
  return `<ol class="steps">${names.map((n, i) => {
    const done = i < at || p === 'MASTERED', now = !done && i === at && p !== 'LOCKED';
    return `<li class="${done ? 'done' : now ? 'now' : ''}"${now ? ' aria-current="step"' : ''}><i aria-hidden="true">${done ? '✓' : ''}</i><span>${n}</span>${done ? '<span class="sr">Done</span>' : now ? '<em>You are here</em>' : ''}</li>`;
  }).join('')}</ol>`;
}
function reviewsHTML(m) {
  const id = m.id, past = arc.reviewLog(id), goal = arc.timing(id).mastery_interval_days, p = arc.phase(id), queued = ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(p), card = arc.state.cards[id];
  const next = !queued ? '' : row('Next review', arc.reviewReady(id) ? 'Ready now' : new Date(card.due).toLocaleDateString());
  const gap = arc.fsm(id).interval_days || 0;
  return `${next}${past.slice(-5).reverse().map((e, i) => row(`Review ${past.length - i}, ${new Date(e.ts).toLocaleDateString()}`, `${e.computed_q >= 3 ? 'Recalled' : 'Slipped'}, ${tally(e)}`)).join('')}
    ${!past.length ? `<p>Reviews start after the gate, the exercise and the ${arc.timing(id).consolidation_hours}-hour wait.</p>` : ''}
    <p>${p === 'MASTERED' ? `Mastered: the gap between reviews reached ${plural(goal, 'day')}. It still comes back, just rarely.` : `It counts as mastered when the gap between reviews reaches ${plural(goal, 'day')}.${queued && past.length ? ` It is ${plural(gap, 'day')} now.` : ''}`}</p>`;
}
function updateNote(m) {
  const u = arc.pendingUpdate(m.id); if (!u) return '';
  const on = new Date(u.ts).toLocaleDateString(), queued = u.state_after === 'PHASE_4_SPACED_QUEUE';
  const [h, p] = u.policy === 'INVALIDATE' ? ['An answer in this lesson was corrected', `So the module starts again from the beginning, and any earlier pass no longer counts. VOLTA found the correction on ${on}.`]
    : ['This lesson was updated', `${queued ? 'Reread it before your next review. The gap between reviews starts again at one day, so the percentage may be lower for now.' : 'It changed after you read it, so reread it before you go on. Your place is kept.'} VOLTA found the update on ${on}.`];
  return `<div class="note" id="updated"><h3>${h}</h3><p>${p}</p></div>`;
}
function wrongHTML(m) {
  const id = m.id, log = arc.gateLog(id), last = log.at(-1), old = log.some(e => !e.missed) ? '<p>Details were not recorded for attempts made before version 0.6.0.</p>' : '';
  const outdated = arc.hasOutdatedAttempts(id) ? '<p>What you missed before the lesson was updated is not shown.</p>' : '';
  if (!last) return `<p>No gate attempts yet.</p>${outdated}`;
  const slow = last.passed && last.state_after === 'PHASE_2_GATE';     // all right, but not fluent
  if (!arc.answersOpen(id)) return `${row('Latest gate attempt', gateTally(m, last))}${slow ? '<p>All right, but a skill gate also needs no hints and has a time limit.</p>' : `${ideas(m)}<p>You will see each question you missed, and its answer, once the gate is passed.</p>`}${outdated || old}`;
  const list = missList(id, arc.missesSoFar(id));
  return `${row('Gate passed', gateTally(m, last))}${list ? `<p>Missed along the way:</p>${list}<p>These are hidden again if a slipped review reopens the gate.</p>` : old || outdated ? '' : '<p>Nothing. You got every part right.</p>'}${outdated || old}`;
}
const gateTally = (m, e) => tally(e, m.gate.type === 'ORDER_SEQUENCE' ? ' pairs in order' : '');
function guessHTML(m) {
  const q = m.content.prequestion, g = arc.guessOf(m.id);
  if (!g) return `<p>${arc.guessOutdated(m.id) ? 'You answered an earlier version of this question, so that guess is not shown.' : arc.phase(m.id) in AT ? 'None on record.' : 'Not made yet.'}</p>`;
  return `<p>${esc(q.prompt)}</p>${row('You said', q.options[g.answer] ?? '')}${arc.guessExplained(m.id) ? row('Answer', q.options[q.answer]) : ''}`;
}
function drawStatus(m) {
  const id = m.id, n = nextStep(m), p = arc.phase(id), offerLesson = !['PHASE_0_PREQUESTION', 'PHASE_1_CHUNK'].includes(p);
  const part = (key, h, body) => `<section class="st-part" data-part="${key}"><h3>${h}</h3>${body}</section>`;
  sheet('Module status', title(id), `${updateNote(m)}<div class="next-step"><h3>${esc(n.h)}</h3>${n.count ? `<p class="count">${n.count}</p>` : ''}<p>${esc(n.p)}</p>${n.list ? `<ul>${n.list.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="row">${n.cta ? `<button class="btn" id="stGo">${esc(n.cta)}</button>` : ''}${offerLesson ? `<button class="btn quiet" id="reread">${p === 'LOCKED' ? 'Read the lesson' : 'Reread the lesson'}</button>` : ''}${n.wait ? '<button class="btn quiet" id="toBench">Practice on the bench</button>' : ''}</div></div>
    ${part('steps', 'Where you are', stepList(m))}
    ${part('reviews', 'Reviews', reviewsHTML(m))}
    ${part('wrong', 'What you got wrong', wrongHTML(m))}
    ${part('guess', 'Your first guess', guessHTML(m))}`);
  go('#stGo', n.go); go('#reread', () => openReader(id, true)); go('#toBench', () => { closeSheet(); show('bench'); });
}

/* ---- answer widgets, shared by gates and reviews ---- */
function widget(root, spec, onChange) {
  const vp = spec.validation_payload, metric = vp.accuracy_metric;
  const byLength = a => a.slice().sort((x, y) => x.length - y.length || x.localeCompare(y));   // an order that gives nothing away
  if (metric === 'bucket_assignment') {
    const items = byLength(Object.values(vp.buckets).flat()), names = Object.keys(vp.buckets).sort();
    open.draft ||= {};
    root.innerHTML = items.map((it, i) => `<label class="item"><span>${esc(it)}</span><select data-i="${i}"><option value="">Choose</option>${names.map(n => `<option${open.draft[it] === n ? ' selected' : ''}>${esc(n)}</option>`).join('')}</select></label>`).join('');
    $$('select', root).forEach(s => { s.onchange = () => { open.draft[items[+s.dataset.i]] = s.value; onChange(); }; });
  } else if (metric === 'correct_slot_ratio') {
    open.draft ||= vp.accept.map(() => '');
    root.innerHTML = vp.accept.map((_, i) => {
      const opts = vp.slot_options?.[i], v = open.draft[i];
      return `<label class="slot"><span>${esc(vp.slot_labels[i])}</span>${opts ? `<select data-i="${i}"><option value="">Choose</option>${opts.map(o => `<option${o === v ? ' selected' : ''}>${esc(o)}</option>`).join('')}</select>` : `<input type="text" data-i="${i}" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" value="${esc(v)}">`}</label>`;
    }).join('');
    $$('[data-i]', root).forEach(el => { el.oninput = () => { open.draft[+el.dataset.i] = el.value; onChange(); }; });
  } else if (metric === 'set_f1') {
    open.draft ||= [];
    const all = [...vp.correct_set, ...vp.distractors].sort();
    root.innerHTML = all.map((it, i) => `<label class="check"><input type="checkbox" data-i="${i}"${open.draft.includes(it) ? ' checked' : ''}><span>${esc(it)}</span></label>`).join('');
    $$('input', root).forEach(c => { c.onchange = () => { const it = all[+c.dataset.i]; open.draft = open.draft.filter(x => x !== it); if (c.checked) open.draft.push(it); onChange(); }; });
  } else if (metric === 'kendall_tau') {
    open.draft ||= byLength(vp.correct);
    const paint = focus => {
      const n = open.draft.length;
      root.innerHTML = `<ol class="order">${open.draft.map((s, i) => `<li><span>${esc(s)}</span><span class="mv"><button type="button" data-m="${i},-1" aria-label="Move up: ${esc(s)}"${i ? '' : ' disabled'}>↑</button><button type="button" data-m="${i},1" aria-label="Move down: ${esc(s)}"${i < n - 1 ? '' : ' disabled'}>↓</button></span></li>`).join('')}</ol>`;
      $$('[data-m]', root).forEach(b => { b.onclick = () => {
        const [i, d] = b.dataset.m.split(',').map(Number), j = i + d;
        [open.draft[i], open.draft[j]] = [open.draft[j], open.draft[i]];
        paint([j, d]); announce(`Now step ${j + 1} of ${n}`); onChange();
      }; });
      if (focus) { const pick = d => $(`[data-m="${focus[0]},${d}"]:not(:disabled)`, root); (pick(focus[1]) || pick(-focus[1]))?.focus(); }
    };
    paint();
  } else {
    open.draft ||= '';
    root.innerHTML = `<label><span class="sr">Your answer</span><textarea placeholder="Write it from memory, in full sentences">${esc(open.draft)}</textarea></label>`;
    $('textarea', root).oninput = e => { open.draft = e.target.value; onChange(); };
  }
}

/** A gate answered by building. The draft holds how each joint of the diagram came out, and stays blank until every part is on the board. */
function buildOn(root, gate, onChange) {
  const board = open.board ||= makeBread({ parts: gate.parts });
  root.innerHTML = '<div class="bench" id="gateBread"></div><p class="lab-say" id="breadSay" role="status"></p>';
  const say = text => { $('#breadSay', root).textContent = text; };
  const view = mountBread($('#gateBread', root), { board: () => board, say, onChange: () => { update(); onChange(); } });
  const update = () => { open.draft = loose(board).every(p => isPlaced(board, p)) ? compare(board, gate.joints) : null; view.paint(); };
  update();
}

function drawGate(m) {
  const id = m.id, gate = m.gate, skill = m.profile === 'SKILL', retake = arc.phase(id) === 'NEEDS_RECALIBRATION';
  const a = arc.attempt(id), hints = gate.hints || [], mins = Math.round(gate.expected_duration_s / 60);
  sheet(retake ? 'Gate, again' : 'Gate', title(id), `
    ${retake ? '<div class="note">You missed this in review, so prove it once more. It then goes back into your reviews tomorrow.</div>' : ''}
    <p class="ask">${esc(gate.prompt)}</p>
    ${skill && !retake ? `<div class="note"><b>Skill gate.</b> It clears only with all ${gate.pass_threshold.item_count} right, no hint, and within ${mins} minutes. Closing it does not stop the clock.</div>` : ''}
    ${gate.workspace === 'bands' ? `<div class="band-row">${gate.bands.map(b => `<div class="band-one"><b>Resistor ${esc(b.label)}</b>${bandSVG(b.colors, b.label)}<p>${esc(b.colors.join(', '))}</p></div>`).join('')}</div>` : ''}
    ${gate.diagram ? figure(gate.diagram) : ''}
    ${['meter-bench', 'car-bench', 'repair-bench', 'cctv-bench'].includes(gate.workspace) ? '<div id="gateBench"></div>' : ''}
    <div id="answer"></div>
    ${hints.length ? `<div style="margin-top:20px"><button class="btn quiet" id="hint">${skill && !retake ? 'Show a hint (this attempt then cannot clear)' : 'Show a hint (lowers your score, not your pass)'}</button><div id="hints" aria-live="polite" style="margin-top:12px"></div></div>` : ''}
    <fieldset class="conf"><legend>How sure are you? Say before you see the result.</legend><div class="row">${[1, 2, 3, 4, 5].map(v => `<button type="button" data-c="${v}" aria-pressed="${open.confidence === v}">${CONF[v]}</button>`).join('')}</div></fieldset>
    <div class="foot"><span class="why" id="why" role="status"></span><button class="btn" id="submit">Submit</button></div>`);
  if (gate.workspace === 'meter-bench') mountBench($('#gateBench'), GATE_CIRCUIT);
  if (gate.workspace === 'car-bench') mountCarBench($('#gateBench'), CAR_GATE);
  if (gate.workspace === 'repair-bench') mountRepairBench($('#gateBench'), REPAIR_GATE);
  if (gate.workspace === 'cctv-bench') mountGateSystem($('#gateBench'));
  const showHints = list => { $('#hints').innerHTML = list.map(h => `<div class="note">${esc(h)}</div>`).join(''); $('#hint').disabled = list.length >= hints.length; };
  if (hints.length) { showHints(hints.slice(0, a.hints)); go('#hint', () => showHints(arc.useHint(id))); }
  const ready = () => { $('#why').textContent = ''; };
  if (gate.workspace === 'breadboard') buildOn($('#answer'), gate, ready); else widget($('#answer'), gate, ready);
  $$('[data-c]', overlay).forEach(b => { b.onclick = () => { open.confidence = +b.dataset.c; $$('[data-c]', overlay).forEach(x => x.setAttribute('aria-pressed', String(x === b))); ready(); }; });
  go('#submit', () => {
    const r = arc.submitGate(id, open.draft, open.confidence);
    if (r.error) { $('#why').textContent = r.error; return; }
    open = { id, result: r, confidence: open.confidence }; draw();
  });
}

function drawGateResult(m) {
  const r = open.result, gate = m.gate, set = gate.pass_threshold, skillMiss = r.passed && !r.cleared;
  const what = gate.type === 'ORDER_SEQUENCE'
    ? (r.cleared ? 'Every step is in the right place.' : `${r.scored.correct_count} of ${r.scored.item_count} pairs of steps are in the right order. All of them must be.`)
    : `${tally(r.scored, ' right')}. This gate needs ${set.min_correct ?? r.scored.item_count}.${r.scored.wrong_picks ? ' Each wrong pick cancels a right one.' : ''}`;
  const why = [r.hints_used ? 'used a hint' : '', r.latency_ms > gate.expected_duration_s * 1000 ? `took ${duration(r.latency_ms)}` : ''].filter(Boolean).join(' and ');
  const again = r.state === 'PHASE_1_CHUNK';
  sheet(r.cleared ? 'Gate passed' : 'Not yet', title(m.id), `<div class="note ${r.cleared ? 'good' : 'bad'}"><h3>${r.cleared ? 'You passed' : 'Not yet'}</h3>${esc(what)}
      ${skillMiss ? ` But this attempt ${esc(why)}, and a skill gate needs no hints and at most ${Math.round(gate.expected_duration_s / 60)} minutes.` : ''}
      ${again ? ' That is too many misses in a row, so read the lesson again before the next try.' : r.cleared ? '' : ' Your next try is a fresh attempt.'}${r.cleared || !r.missed.length ? '' : ideas(m)}</div>
    ${r.cleared && r.missed.length ? `<h3 class="miss-h">What you missed</h3>${missList(m.id, r.missed)}` : ''}
    ${r.alert === 'OVERCONFIDENCE' ? `<div class="note"><b>You said "${CONF[open.confidence].toLowerCase()}", but it did not hold up.</b> That gap is worth more attention than the score: it shows where knowing and feeling sure have come apart.</div>` : ''}
    ${r.alert === 'UNDERCONFIDENCE' ? '<div class="note"><b>You knew this better than you thought.</b></div>' : ''}
    <div class="foot"><button class="btn quiet" id="toStatus">Module status</button><button class="btn" id="next">${again ? 'Read again' : r.cleared ? 'Continue' : 'Try again'}</button></div>`);
  go('#toStatus', () => openStatus(m.id));
  go('#next', () => { open = { id: m.id }; draw(); });
}

function drawReview(m) {
  const id = m.id, drill = arc.drillFor(id), started = Date.now();
  sheet('Review', title(id), `<p class="ask">${esc(drill.prompt)}</p><div id="answer"></div><div class="foot"><span class="why" id="why" role="status"></span><button class="btn" id="submit">Submit</button></div>`);
  widget($('#answer'), drill, () => { $('#why').textContent = ''; });
  go('#submit', () => {
    const r = arc.submitDrill(id, open.draft, Date.now() - started);
    if (r.error) { $('#why').textContent = r.error; return; }
    const slipped = !r.recalled, next = arc.due()[0];
    sheet('Review result', title(id), `<div class="note ${slipped ? 'bad' : 'good'}"><h3>${slipped ? 'It slipped' : r.state === 'MASTERED' ? 'Mastered' : 'You recalled it'}</h3>${tally(r.scored, drill.type === 'FREE_RECALL' ? ' key ideas mentioned' : drill.type === 'ORDER_SEQUENCE' ? ' pairs in order' : ' right')}. ${esc(drill.explanation)}</div>
      <p>${slipped ? 'Pass the gate once more to put this back into your reviews.' : `Next review in ${plural(r.days, 'day')}.`}</p>
      <div class="foot"><button class="btn quiet" id="reread">Read the lesson</button>${slipped ? '<button class="btn" id="next">Retake the gate</button>' : next ? `<button class="btn" id="next">Next review: ${esc(title(next.id))}</button>` : ''}</div>`);
    go('#reread', () => openReader(id));
    go('#next', () => openModule(slipped ? id : next.id));
  });
}

/* ================= boot ================= */
$('#ver').textContent = VERSION;
$$('.tab').forEach(t => { t.onclick = () => show(t.dataset.view); });
addEventListener('hashchange', () => { if (location.hash.slice(1) !== route()) show(location.hash.slice(1)); });
document.addEventListener('visibilitychange', () => { if (!document.hidden && overlay.hidden && ['home', 'modules'].includes(view) && arc.modules.length) refresh(); });
try {
  [reading] = await Promise.all([getJSON('./docs/sources-registry.json').then(r => r.reading, () => ({})), arc.loadModules(getJSON)]);
  show(location.hash.slice(1) || 'home', false);
  if (!arc.save()) toast('This browser is not saving data, so progress will be lost when you close the page.');
} catch {
  main.innerHTML = '<div class="note bad"><h3>The course could not be loaded</h3>Check your connection and reload the page. Any saved progress is safe.</div>';
}

if ('serviceWorker' in navigator) {
  const hadWorker = !!navigator.serviceWorker.controller;
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!hadWorker || reloaded) return;               // first install: nothing to refresh
    if (overlay.hidden) { reloaded = true; location.reload(); } else toast('VOLTA was updated. Reload when you finish here.');
  });
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready)
    .then(r => { if (navigator.onLine) r.active?.postMessage('ensure'); }).catch(() => {});
}
