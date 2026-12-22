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
export function reset() { state = fresh(); save(); }

export let modules = [];
export let loadProblem = '';
export const byId = id => modules.find(m => m.id === id);

/** Loads the corpus. A module that is broken, or whose prerequisite is missing, is left out. */
export async function loadModules(getJSON) {
  const index = await getJSON('./modules/index.json');
  const got = await Promise.allSettled(index.modules.map(e => getJSON('./modules/' + e.file)));
  let ok = got.map((r, i) => (r.status === 'fulfilled' && engine.validateSemantics(r.value).length === 0
    ? { ...r.value, unit: index.modules[i].unit, summary: index.modules[i].summary, tracks: index.modules[i].tracks } : null)).filter(Boolean);
  for (let n = -1; n !== ok.length;) {
    n = ok.length;
    ok = ok.filter(m => m.prerequisites.every(p => ok.some(x => x.id === p)));
  }
  modules = ok;
  const missing = index.modules.length - ok.length;
  loadProblem = missing ? `${missing} of ${index.modules.length} modules could not be loaded. Your progress is safe; reload the page when you are online.` : '';
  return modules;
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

/* ---- availability ---- */
const REVIEWABLE = ['PHASE_4_SPACED_QUEUE', 'MASTERED', 'NEEDS_RECALIBRATION'];
export const PASSED = ['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING', ...REVIEWABLE];
export const missingPrereqs = id => byId(id).prerequisites.filter(p => !REVIEWABLE.includes(phase(p)));

export function due(now = Date.now()) {
  return modules.filter(m => ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(phase(m.id)))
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
export function answerPrequestion(id, answer) {
  record({ module_id: id, site: 'prequestion', answer });
  return step(id, { type: 'PREQUESTION_DONE' });
}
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

/* ---- answers ---- */
/** Checks a draft and shapes it for the engine: {error} or {submission}. */
export function prepare(spec, draft) {
  const vp = spec.validation_payload, norm = vp.normalisation;
  switch (vp.accuracy_metric) {
    case 'correct_slot_ratio': {
      const response = [];
      for (let i = 0; i < vp.accept.length; i++) {
        const raw = String(draft?.[i] ?? '').trim(), unit = vp.slot_units?.[i];
        if (!raw) return { error: 'Fill in every blank.' };
        const t = unit ? tidyNumber(raw, unit) : { ok: true, text: raw };
        if (!t.ok) return { error: `"${raw}" does not read as a number. Try a plain number in ${unit}.` };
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
function score(spec, draft) {
  const p = prepare(spec, draft);
  if (p.error) return p;
  try { return { scored: { ...engine.scoreAccuracy(spec.validation_payload.accuracy_metric, p.submission), ...picks(p.submission) } }; }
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
  if (before.state === 'NEEDS_RECALIBRATION' && after.state === 'PHASE_4_SPACED_QUEUE')
    state.cards[id].due = new Date(Date.now() + DAY).toISOString();      // back in the queue at day 1
  const passed = engine.isPassed(r.scored, gate.pass_threshold);
  const alert = engine.calibration(confidence, q).alert;
  record({ module_id: id, site: 'gate', ...r.scored, passed, computed_q: q, hints_used, latency_ms,
    cumulative_attempts: after.cumulative_attempts, predicted_confidence: confidence, calibration_alert: alert, state_after: after.state });
  bumpStreak();
  return { scored: r.scored, passed, q, alert, hints_used, latency_ms, before: before.state, state: after.state,
    cleared: ['PHASE_3_SYNTHESIS', 'PHASE_4_SPACED_QUEUE'].includes(after.state) };
}

/* ---- reviews ---- */
export function drillFor(id) {
  const c = state.cards[id], m = byId(id);
  const days = c?.last_review ? Math.round((Date.parse(c.due) - Date.parse(c.last_review)) / DAY) : 0;
  return m.drills.find(d => d.interval_tier === engine.tierForInterval(days)) || m.drills[0];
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
  const m = byId(id), p = phase(id);
  if (p === 'MASTERED') return 100;
  if (!['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING', 'PHASE_4_SPACED_QUEUE'].includes(p)) return 0;
  const goal = m.mastery_interval_days ?? engine.PROFILE_DEFAULTS[m.profile].mastery_interval_days;
  return Math.min(99, 25 + Math.floor(75 * (fsm(id).interval_days || 0) / goal));
}
export const topicCompletion = list => (list.length ? Math.floor(list.reduce((s, m) => s + completion(m.id), 0) / list.length) : 0);
const localDay = d => `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
export function bumpStreak() {
  const now = new Date(), today = localDay(now);
  if (state.streak.last === today) return;
  const yesterday = localDay(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1));
  state.streak = { count: state.streak.last === yesterday ? state.streak.count + 1 : 1, last: today };
  save();
}
