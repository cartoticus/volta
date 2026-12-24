/* The ARC runtime: saved state, transitions, scoring and scheduling. No DOM.
   Every transition goes through arc-core's step(), and every score through its
   scoreAccuracy(). This file builds the inputs and keeps the record. */
import * as engine from '../arc/engine/arc-core.mjs';
import { fsrsNew, fsrsReview } from '../arc/engine/arc-fsrs6.mjs';
import { tidyNumber, withSynonyms } from './numeric.mjs';

export const KEY = 'volta.state.v1';
const DAY = 864e5, HOUR = 36e5;
const ATTEMPT_LIFE = HOUR;            // a gate left open longer than this starts a fresh attempt
const fresh = () => ({ v: 1, fsm: {}, cards: {}, ver: {}, attempt: {}, log: [], read: {}, bench: {}, focus: 'all', streak: { count: 0, last: null } });

let memory = null;                    // used when the browser refuses storage
export let state = load();
function load() {
  try { return { ...fresh(), ...JSON.parse(localStorage.getItem(KEY) || '{}') }; }
  catch { return memory || fresh(); }
}
export function save() {
  memory = state;
  try { localStorage.setItem(KEY, JSON.stringify(state)); return true; } catch { return false; }
}
export function reset() { state = fresh(); save(); dress(); }

export let modules = [];
let corpus = [], indexed = [], editions = { changes: [], wording: {} };       // the lessons as written, and what differs between code editions
export let loadProblem = '';
export const byId = id => modules.find(m => m.id === id);

/** Loads the corpus. A module that is broken, or whose prerequisite is missing, is left out. */
export async function loadModules(getJSON) {
  const index = await getJSON('./modules/index.json');
  editions = await getJSON('./data/editions.json').catch(() => ({ changes: [], wording: {} }));
  const got = await Promise.allSettled(index.modules.map(e => getJSON('./modules/' + e.file)));
  let ok = got.map((r, i) => (r.status === 'fulfilled' && engine.validateSemantics(r.value).length === 0
    ? { ...r.value, unit: index.modules[i].unit, summary: index.modules[i].summary, tracks: index.modules[i].tracks, edition: index.modules[i].edition, instead_of: index.modules[i].instead_of } : null)).filter(Boolean);
  for (let n = -1; n !== ok.length;) {
    n = ok.length;
    ok = ok.filter(m => m.prerequisites.every(p => ok.some(x => x.id === p)));
  }
  corpus = ok; indexed = index.modules; dress();
  applyUpdates();
  return modules;
}

/* ---- code editions ----
   A lesson whose test differs between the 2023 and 2026 codes comes twice, under two ids, so a pass in one is never
   taken for a pass in the other. Where only the wording differs there is one lesson, and its 2023 sentences are put in
   here. The words of a right answer may change that way, but never which answer is right. */
export const EDITIONS = ['2023', '2026'];
export const edition = () => (state.edition === '2023' && editions.changes.length ? '2023' : '2026');
export function setEdition(e) { if (EDITIONS.includes(e)) { state.edition = e; save(); dress(); } }
export const inEdition = m => !m.edition || m.edition === edition();
const lessonOf = m => m.instead_of || m.id;
export const changesFor = m => editions.changes.filter(c => c.lesson === lessonOf(m));
const reword = (x, pairs) => (typeof x === 'string' ? pairs.reduce((s, [was, is]) => s.replace(was, () => is), x)
  : Array.isArray(x) ? x.map(y => reword(y, pairs)) : x && typeof x === 'object' ? Object.fromEntries(Object.entries(x).map(([k, v]) => [k, reword(v, pairs)])) : x);
function dress() {
  modules = corpus.map(m => (edition() === '2023' && editions.wording[m.id] ? reword(m, editions.wording[m.id]) : m));
  const all = indexed.filter(inEdition).length, missing = all - corpus.filter(inEdition).length;       // counted as the learner sees them
  loadProblem = missing ? `${missing} of ${all} modules could not be loaded. Your progress is safe; reload the page when you are online.` : '';
}

export const fsm = id => state.fsm[id] || engine.initialState('LOCKED');
export const phase = id => fsm(id).state;
/** The module's own timing and threshold overrides (ARC 5.3). Only declared ones: an undefined value would hide the default. */
const params = m => Object.fromEntries(['consolidation_hours', 'mastery_interval_days', 'remediation_threshold'].filter(k => m[k] != null).map(k => [k, m[k]]));
function step(id, event) {
  const m = byId(id);
  state.fsm[id] = engine.step(fsm(id), event, { profile: m.profile, now: Date.now(), has_prequestion: !!m.content.prequestion, params: params(m) });
  state.ver[id] = m.version;
  save();
  return state.fsm[id];
}
const record = entry => {
  const m = byId(entry.module_id);
  state.log.push({ ts: new Date().toISOString(), module_version: m.version, dag_branch: m.dag_branch, ...entry });
  save();
};

/* ---- lesson updates (ARC 3.5 row 18, 8.2) ----
   A module's version says what kind of change it was, and matches its invalidation_policy:
   1.0.1 a typo (PRESERVE), 1.1.0 a revision (REVIEW), 2.0.0 a corrected answer (INVALIDATE). */
const POLICIES = ['PRESERVE', 'REVIEW', 'INVALIDATE'];
/** What to do for a learner who last worked on version `from`, or null if there is nothing newer.
    The policy field covers only the latest change; the numbers cover any the learner skipped. */
function updatePolicy(m, from) {
  const was = from.split('.').map(Number), is = m.version.split('.').map(Number), at = is.findIndex((n, i) => n !== was[i]);
  return at >= 0 && is[at] > was[at] ? POLICIES[Math.max(2 - at, POLICIES.indexOf(m.invalidation_policy))] : null;
}
/** Tells the engine about every started module that has changed since the learner last worked on it. */
function applyUpdates() {
  for (const m of modules) {
    const id = m.id, was = state.fsm[id], from = state.ver[id] || '1.0.0', policy = was && updatePolicy(m, from);
    if (!policy) continue;
    step(id, { type: 'CONTENT_VERSION_CHANGE', invalidation_policy: policy });
    if (policy === 'PRESERVE' || was.state === 'LOCKED') continue;
    delete state.attempt[id];                                    // its hints and clock belonged to the old gate
    if (policy === 'INVALIDATE') { delete state.cards[id]; delete state.read[id]; }
    else if (phase(id) === 'PHASE_4_SPACED_QUEUE') state.cards[id] = { ...(state.cards[id] || fsrsNew()), due: new Date(Date.now() + DAY).toISOString() };
    record({ module_id: id, site: 'update', policy, from_version: from, state_after: phase(id) });
  }
}
const sinceUpdate = (id, policies) => { const all = state.log.filter(e => e.module_id === id); return all.slice(all.findLastIndex(e => e.site === 'update' && policies.includes(e.policy)) + 1); };
/** The update this learner still has to be told about, or null. A gate or review attempt settles it. */
export function pendingUpdate(id) {
  const u = state.log.findLast(e => e.module_id === id && e.site === 'update');
  if (!u || sinceUpdate(id, POLICIES).some(e => e.computed_q !== undefined)) return null;
  if (u.policy === 'INVALIDATE') return phase(id) === 'LOCKED' ? u : null;
  return ['PHASE_0_PREQUESTION', 'PHASE_1_CHUNK'].includes(u.state_after) ? null : u;      // they had not read it yet
}

/* ---- availability ---- */
const REVIEWABLE = ['PHASE_4_SPACED_QUEUE', 'MASTERED', 'NEEDS_RECALIBRATION'];
export const PASSED = ['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING', ...REVIEWABLE];
/** What still has to be passed first. Either edition of a lesson will do, and the one named is the one on the learner's list. */
export const missingPrereqs = id => byId(id).prerequisites.map(p => modules.filter(m => lessonOf(m) === lessonOf(byId(p))))
  .filter(same => !same.some(m => REVIEWABLE.includes(phase(m.id)))).map(same => (same.find(inEdition) || same[0]).id);

/** The learner can hide master electrician lessons that no qualified person has reviewed. A hidden lesson keeps its
    progress and its dates, and is simply not asked for. Signing it off in provenance.reviewed_by brings it back. */
export const unreviewed = m => m.dag_branch === 'ee.master' && !m.provenance.reviewed_by;
export const concealed = m => state.hideUnreviewed === true && unreviewed(m);
/** Not on the learner's list now: hidden, or written for the other edition of the code. */
export const held = m => concealed(m) || !inEdition(m);
export function due(now = Date.now()) {
  return modules.filter(m => !held(m) && ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(phase(m.id)))
    .map(m => ({ id: m.id, late: now - (state.cards[m.id] ? Date.parse(state.cards[m.id].due) : now) }))
    .filter(x => x.late >= 0).sort((a, b) => b.late - a.late);
}
/** New modules wait when reviews pile up. Reading and the bench never do. */
export function newMaterialPaused() {
  const late = due().filter(x => state.cards[x.id]);
  if (late.length >= 3) return '3 or more reviews are due';
  if (late[0]?.late > 48 * HOUR) return 'a review is more than 48 hours late';
  return '';
}

/* ---- events ---- */
export function begin(id) {
  if (missingPrereqs(id).length || newMaterialPaused()) return fsm(id);
  return step(id, { type: 'PREREQ_RESOLVED' });
}

/* ---- the guess before the reading ----
   One per module, whichever route asks first, and the first answer stands. It is saved in the
   log and nowhere else, so it cannot reach a score, the streak or the review schedule. */
const question = id => byId(id).content.prequestion;
/** The saved guess, or null. Guesses made before 0.6.0 carry no prompt; they count unless the question has been reworded since. */
export function guessOf(id) {
  const q = question(id);
  return (q && state.log.find(e => e.module_id === id && e.site === 'prequestion' && (e.prompt !== undefined ? e.prompt === q.prompt : !q.reworded))) || null;
}
/** A guess is on record, but for an earlier wording of the question. */
export const guessOutdated = id => !guessOf(id) && state.log.some(e => e.module_id === id && e.site === 'prequestion');
export const guessExplained = id => { const q = question(id); return !!(q?.why && q.options?.[q.answer] !== undefined); };
/** Is there a guess to make, or an explanation not yet read, before this lesson may be shown? */
export function guessPending(id) {
  if (!question(id)?.options?.length || !['LOCKED', 'PHASE_0_PREQUESTION'].includes(phase(id))) return false;
  const g = guessOf(id);
  return !g || (!g.seen && guessExplained(id));
}
export function saveGuess(id, answer) { if (!guessOf(id)) record({ module_id: id, site: 'prequestion', answer, prompt: question(id).prompt }); }
export function guessSeen(id) { const g = guessOf(id); if (g) { g.seen = true; save(); } }
export const finishGuess = id => step(id, { type: 'PREQUESTION_DONE' });

export function finishReading(id, ms) {
  const words = byId(id).content.reading_markdown.trim().split(/\s+/).length;
  state.read[id] = true;
  return step(id, { type: 'CHUNK_DONE', reading_ratio: ms / (Math.ceil(words / 150) * 60000) });
}
export const markRead = id => { state.read[id] = true; save(); };
export const finishSynthesis = id => step(id, { type: 'REFLECTION_DONE' });
export function tick() {
  for (const m of modules) {
    if (phase(m.id) !== 'CONSOLIDATION_PENDING') continue;
    if (step(m.id, { type: 'CLOCK_TICK', now: Date.now() }).state !== 'CONSOLIDATION_PENDING') record({ module_id: m.id, site: 'consolidation' });
  }
}
export const waitMs = id => Math.max(0, (fsm(id).consolidation_until || 0) - Date.now());

/* ---- the open gate attempt ----
   Hints seen and the start time are saved, so closing and reopening a gate cannot
   wipe a hint or restart the clock on a skill gate. */
export function attempt(id) {
  const a = state.attempt[id];
  if (a && Date.now() - a.started < ATTEMPT_LIFE) return a;
  state.attempt[id] = { started: Date.now(), hints: 0 };
  save();
  return state.attempt[id];
}
export function useHint(id) {
  const a = attempt(id), hints = byId(id).gate.hints || [];
  if (a.hints < hints.length) { a.hints++; save(); }
  return hints.slice(0, a.hints);
}

/** The attempt that is open now, if any. Unlike attempt(), looking does not start one. */
export const openAttempt = id => { const a = state.attempt[id]; return a && Date.now() - a.started < ATTEMPT_LIFE ? a : null; };

/* ---- answers ---- */
/** Checks a draft and shapes it for the engine: {error} or {submission}. */
export function prepare(spec, draft) {
  const vp = spec.validation_payload, norm = vp.normalisation;
  switch (vp.accuracy_metric) {
    case 'correct_slot_ratio': {
      const response = [];
      for (let i = 0; i < vp.accept.length; i++) {
        const raw = String(draft?.[i] ?? '').trim(), unit = vp.slot_units?.[i];
        if (!raw) return { error: spec.workspace === 'breadboard' ? 'Put every part on the board first.' : 'Fill in every blank.' };
        const t = unit ? tidyNumber(raw, unit) : { ok: true, text: raw };
        if (!t.ok) return { error: `"${raw}" does not read as a number. Try a plain number${unit === '1' ? '' : ` in ${unit}`}.` };
        response.push(t.text);
      }
      return { submission: { response, accept: vp.accept, normalisation: norm } };
    }
    case 'bucket_assignment': {
      const items = Object.values(vp.buckets).flat();
      if (!items.every(it => vp.buckets[draft?.[it]])) return { error: 'Every line needs a category.' };
      return { submission: { assignment: Object.fromEntries(items.map(it => [it, draft[it]])), buckets: vp.buckets, normalisation: norm } };
    }
    case 'set_f1': {
      const legal = [...vp.correct_set, ...vp.distractors];
      if (!draft?.length) return { error: 'Select at least one.' };
      if (!draft.every(x => legal.includes(x))) return { error: 'That selection is not one of the options.' };
      return { submission: { selected: [...draft], correct_set: vp.correct_set, normalisation: norm } };
    }
    case 'kendall_tau': {
      const ok = draft?.length === vp.correct.length && new Set(draft).size === draft.length && draft.every(x => vp.correct.includes(x));
      return ok ? { submission: { response: [...draft], correct: vp.correct } } : { error: 'Place every step once.' };
    }
    case 'keyword_density':
      if (String(draft || '').trim().length < 20) return { error: 'Write a fuller answer first.' };
      return { submission: { response: withSynonyms(draft, vp.keyword_synonyms), required_keywords: vp.required_keywords, normalisation: norm } };
    default: return { error: 'This question type is not supported.' };
  }
}
/** Right and wrong picks on a "select all" question. The engine's correct_count is right minus wrong (ARC D16), so it cannot be shown as the number right. */
function picks({ selected, correct_set }) {
  if (!selected) return {};
  const right_picks = selected.filter(x => correct_set.includes(x)).length;
  return { right_picks, wrong_picks: selected.length - right_picks };
}
/** What an attempt got wrong and what the learner chose. For display only: it is worked out from the answer, after scoring. */
export function missedIn(spec, draft, { response, selected }) {
  const vp = spec.validation_payload, norm = x => engine.normalise(x, vp.normalisation);
  switch (vp.accuracy_metric) {
    case 'bucket_assignment': return Object.entries(vp.buckets).flatMap(([b, items]) => items.filter(it => draft[it] !== b).map(item => ({ item, chose: draft[item] })));
    case 'correct_slot_ratio': return vp.accept.flatMap((keys, slot) => (keys.some(k => norm(k) === norm(response[slot])) ? [] : [{ slot, chose: String(draft[slot]) }]));
    case 'set_f1': return [...selected.filter(x => !vp.correct_set.includes(x)).map(item => ({ item, extra: true })), ...vp.correct_set.filter(x => !selected.includes(x)).map(item => ({ item, extra: false }))];
    case 'kendall_tau': return vp.correct.every((x, i) => response[i] === x) ? [] : [{ order: [...response] }];
    default: return [];
  }
}
function score(spec, draft) {
  const p = prepare(spec, draft);
  if (p.error) return p;
  try { return { submission: p.submission, scored: { ...engine.scoreAccuracy(spec.validation_payload.accuracy_metric, p.submission), ...picks(p.submission) } }; }
  catch { return { error: 'That answer could not be scored, so nothing was recorded. Please try again.' }; }
}

export function submitGate(id, draft, confidence) {
  if (!['PHASE_2_GATE', 'NEEDS_RECALIBRATION'].includes(phase(id))) return { error: 'This gate is not open.' };
  if (!(confidence >= 1 && confidence <= 5)) return { error: 'Record your confidence first.' };
  const gate = byId(id).gate, r = score(gate, draft);
  if (r.error) return r;
  const a = attempt(id), latency_ms = Date.now() - a.started, hints_used = a.hints, before = fsm(id);
  const q = engine.computeQ({ scoring_class: gate.scoring_class, raw_accuracy: r.scored.raw_accuracy,
    cumulative_attempts: before.cumulative_attempts + 1, hints_used, latency_ms, expected_duration_s: gate.expected_duration_s });
  const after = step(id, { type: 'GATE_SUBMIT', submission: { ...r.scored, hints_used, latency_ms }, gate });
  delete state.attempt[id];
  const missed = missedIn(gate, draft, r.submission);
  if (before.state === 'NEEDS_RECALIBRATION' && after.state === 'PHASE_4_SPACED_QUEUE')
    state.cards[id].due = new Date(Date.now() + DAY).toISOString();      // back in the queue at day 1
  const passed = engine.isPassed(r.scored, gate.pass_threshold);
  const alert = engine.calibration(confidence, q).alert;
  record({ module_id: id, site: 'gate', ...r.scored, passed, computed_q: q, hints_used, latency_ms,
    cumulative_attempts: after.cumulative_attempts, predicted_confidence: confidence, calibration_alert: alert, state_after: after.state, missed });
  bumpStreak();
  return { scored: r.scored, missed, passed, q, alert, hints_used, latency_ms, before: before.state, state: after.state,
    cleared: ['PHASE_3_SYNTHESIS', 'PHASE_4_SPACED_QUEUE'].includes(after.state) };
}

/** Missed questions and right answers show only while the gate stands passed. A slip in review reopens it, so it hides them again. */
export const answersOpen = id => PASSED.includes(phase(id)) && phase(id) !== 'NEEDS_RECALIBRATION';
/** Gate attempts that still count: none from before a corrected answer. */
export const gateLog = id => sinceUpdate(id, ['INVALIDATE']).filter(e => e.site === 'gate');
/** Attempts at the gate as it is now. Older ones cannot be matched to its questions. */
const currentGateLog = id => sinceUpdate(id, POLICIES).filter(e => e.site === 'gate');
export const hasOutdatedAttempts = id => state.log.filter(e => e.module_id === id && e.site === 'gate').length > currentGateLog(id).length;
/** Misses made readable: {q, chose, right}, or {order: [{text, at}]} for a sequence. Anything the gate no longer contains is dropped. */
export function explainMisses(id, missed) {
  const vp = byId(id).gate.validation_payload;
  return missed.flatMap(x => {
    if (x.order) return vp.correct ? [{ order: vp.correct.map(text => ({ text, at: x.order.indexOf(text) + 1 })) }] : [];
    if (x.slot !== undefined) { const u = vp.slot_units?.[x.slot]; return vp.accept?.[x.slot] ? [{ q: vp.slot_labels[x.slot], chose: x.chose, right: vp.accept[x.slot][0] + (u && u !== '1' ? ` ${u}` : '') }] : []; }
    if (x.extra !== undefined) return [{ q: x.item, chose: x.extra ? 'Selected' : 'Left out', right: x.extra ? 'Leave it out' : 'Select it' }];
    const b = Object.keys(vp.buckets || {}).find(k => vp.buckets[k].includes(x.item));
    return b ? [{ q: x.item, chose: x.chose, right: b }] : [];
  });
}
/** Every question missed on the way to a pass, each with the latest wrong answer to it. */
export function missesSoFar(id) {
  const seen = new Map();
  for (const e of currentGateLog(id)) for (const x of e.missed || []) seen.set(x.order ? 'order' : x.item ?? x.slot, x);
  return [...seen.values()];
}

/* ---- reviews ---- */
export function drillFor(id) {
  const { drills } = byId(id), tier = engine.tierForInterval(fsm(id).interval_days);
  return drills.find(d => d.interval_tier === tier) || drills[0];
}
export const reviewReady = id => ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(phase(id))
  && (!state.cards[id] || Date.parse(state.cards[id].due) <= Date.now());

export function submitDrill(id, draft, latency_ms) {
  if (!reviewReady(id)) return { error: 'This review is not due yet.' };
  const drill = drillFor(id), r = score(drill, draft);
  if (r.error) return r;
  const q = engine.computeQ({ scoring_class: drill.scoring_class, raw_accuracy: r.scored.raw_accuracy, cumulative_attempts: 1,
    hints_used: 0, latency_ms, expected_duration_s: drill.expected_duration_s });
  const now = new Date(), card = state.cards[id] || fsrsNew(now);
  state.cards[id] = fsrsReview(card, q < 3 ? 1 : q < 4 ? 2 : q < 4.5 ? 3 : 4, now);
  const days = Math.max(1, Math.round((Date.parse(card.due) - now) / DAY));
  const after = step(id, { type: 'DRILL', q, next_interval_days: days });
  record({ module_id: id, site: drill.id, ...r.scored, passed: engine.isPassed(r.scored, drill.pass_threshold), computed_q: q,
    latency_ms, interval_days: days, scheduler_version: 'fsrs-6', state_after: after.state });
  bumpStreak();
  return { scored: r.scored, q, days, state: after.state, drill, recalled: q >= 3 };
}

/* ---- progress ---- */
export function meters(list = modules) {
  const n = list.length, count = f => list.filter(f).length;
  return { n, read: count(m => state.read[m.id]), passed: count(m => PASSED.includes(phase(m.id))), mastered: count(m => phase(m.id) === 'MASTERED') };
}
/** Completion, 0 to 100. Only proof counts (ARC 3.1): nothing for reading, 25 for passing the gate,
    and the rest as successful reviews stretch the interval toward the mastery interval.
    A module that slips in review has no current proof, so it reads 0 until the gate is passed again. */
export function completion(id) {
  const p = phase(id);
  if (p === 'MASTERED') return 100;
  if (!['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING', 'PHASE_4_SPACED_QUEUE'].includes(p)) return 0;
  const goal = timing(id).mastery_interval_days;
  return Math.min(99, 25 + Math.floor(75 * (fsm(id).interval_days || 0) / goal));
}
/** A module's own timing: hours to wait, days between reviews that count as mastered, misses in a row before rereading. */
export const timing = id => ({ ...engine.PROFILE_DEFAULTS[byId(id).profile], ...params(byId(id)) });
export const reviewLog = id => { const sites = byId(id).drills.map(d => d.id); return state.log.filter(e => e.module_id === id && sites.includes(e.site)); };
export const topicCompletion = list => (list.length ? Math.floor(list.reduce((s, m) => s + completion(m.id), 0) / list.length) : 0);
const localDay = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function bumpStreak() {
  const now = new Date(), today = localDay(now);
  if (state.streak.last === today) return;
  const yesterday = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  state.streak = { count: state.streak.last === yesterday ? state.streak.count + 1 : 1, last: today };
  save();
}
