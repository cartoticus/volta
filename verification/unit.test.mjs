import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { tidyNumber, withSynonyms } from '../js/numeric.mjs';
import { measure, lampLevel, practiceCircuit, decodeBands, encodeOhms, GATE_CIRCUIT } from '../js/circuit.mjs';
import { inFocus, AUTOMOTIVE_TERMS, AUTOMOTIVE_TOPICS } from '../js/focus.mjs';
import { labsUsing } from '../js/kit-view.mjs';
import { LABS } from '../js/labs.mjs';
import { FIGURE_IDS } from '../js/figures.mjs';
import { dialIcon } from '../js/meter-view.mjs';
import { labById } from '../js/labs.mjs';
import { missedIn } from '../js/arc.mjs';
import { scoreAccuracy, computeQ } from '../arc/engine/arc-core.mjs';

const root = new URL('..', import.meta.url);
const json = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const index = json('modules/index.json');
const mods = index.modules.map(e => ({ entry: e, m: json('modules/' + e.file) }));
const specs = mods.flatMap(({ m }) => [['gate', m.gate], ...m.drills.map(d => [d.id, d])].map(([site, o]) => ({ m, site, o, vp: o.validation_payload })));

test('numbers are tidied to the slot unit, and only numbers', () => {
  const same = [['4.50 V', 'V', '4.5'], ['0.02 A', 'mA', '20'], ['20 MA', 'mA', '20'], ['4.7k', 'Ω', '4700'], ['4,700 ohms', 'Ω', '4700'],
    ['1M', 'Ω', '1000000'], ['600 milliwatts', 'W', '0.6'], ['.6', 'W', '0.6'], ['±5 %', '%', '5'], ['0.0', 'V', '0'], ['400 mA', 'mA', '400']];
  for (const [raw, unit, want] of same) assert.deepEqual(tidyNumber(raw, unit), { ok: true, text: want }, raw);
  const mech = [['50 pounds', 'lb', '50'], ['12 Nm', 'N·m', '12'], ['12 newton-meters', 'N·m', '12'], ['25 ft-lbs', 'ft·lb', '25'], ['25 lb-ft', 'ft·lb', '25'], ['15 ksi', 'psi', '15000'], ['15,000 psi', 'psi', '15000'], ['300 mpa', 'Pa', '300000000'],
    ['80.5 millimeters', 'mm', '80.5'], ['500 g', 'kg', '0.5'], ['5 kilos', 'kg', '5'], ['1.5 kN', 'N', '1500'], ['300 RPM', 'rpm', '300'], ['0.04 inches', 'in', '0.04']];
  for (const [raw, unit, want] of mech) assert.deepEqual(tidyNumber(raw, unit), { ok: true, text: want }, raw);
  for (const raw of ['254', '254 °F', '254°F', '254 F', '254 deg F', '254 degrees Fahrenheit', '254 degrees']) assert.equal(tidyNumber(raw, '°F').text, '254', raw); assert.equal(tidyNumber('254 psi', '°F').text, '254 psi');
  for (const raw of ['4', '4 to 1', '4:1', '4 : 1', '4x', '4 to one']) assert.equal(tidyNumber(raw, '1').text, '4', raw); assert.equal(tidyNumber('3.5 turns', 'turns').text, '3.5'); assert.equal(tidyNumber('1 turn', 'turns').text, '1');
  assert.equal(tidyNumber('12 kg', 'N').text, '12 kg', 'a mass is not a force'); assert.equal(tidyNumber('50 N', 'lb').text, '50 N');
  for (const raw of ['', 'abc', 'five', '1e3', 'V']) assert.equal(tidyNumber(raw, 'V').ok, false, raw);
  assert.equal(tidyNumber('20 V', 'mA').text, '20 V', 'the wrong kind of unit stays wrong');
});

const at = (c, mode, red, black, power, switchClosed = true) => measure(c, { mode, red, black, power, switchClosed });
test('bench: a healthy loop divides the supply', () => {
  const c = { volts: 12, r1: 470, l1: 730, fault: null };
  assert.equal(at(c, 'volts', 3, 4, true).value, 4.7);
  assert.equal(at(c, 'volts', 4, 5, true).value, 7.3);
  assert.equal(at(c, 'volts', 5, 4, true).value, -7.3);
  assert.equal(at(c, 'ohms', 1, 6, false).value, 1200);
  assert.equal(at(c, 'volts', 1, 6, false).value, 0);
  assert.equal(at(c, 'ohms', 3, 4, true).kind, 'live');
  assert.equal(Math.round(lampLevel(c, true) * 100), 100);
});
test('bench: every fault shows the signature the lesson teaches', () => {
  const base = { volts: 12, r1: 470, l1: 730 }, ends = { F1: [1, 2], S1: [2, 3], R1: [3, 4], L1: [4, 5], W1: [5, 6] };
  for (const [part, [a, b]] of Object.entries(ends)) {
    const c = { ...base, fault: { part, how: 'open' } };
    assert.equal(at(c, 'volts', a, b, true).value, 12, `${part} open takes the whole supply`);
    assert.equal(at(c, 'ohms', a, b, false).kind, 'open');
    assert.equal(lampLevel(c, true), 0);
  }
  const shorted = { ...base, fault: { part: 'R1', how: 'short' } };
  assert.equal(at(shorted, 'volts', 3, 4, true).value, 0);
  assert.equal(at(shorted, 'volts', 4, 5, true).value, 12);
  assert.ok(lampLevel(shorted, true) > 1.3);
});
test('fault gate: its answer key is what the bench really reads, and voltage alone cannot settle it', () => {
  const key = mods.find(x => x.m.id.endsWith('fault-finding')).m.gate.validation_payload.accept.map(a => a[0]);
  const read = [at(GATE_CIRCUIT, 'volts', 3, 4, true), at(GATE_CIRCUIT, 'volts', 4, 5, true), at(GATE_CIRCUIT, 'ohms', 3, 4, false), at(GATE_CIRCUIT, 'ohms', 4, 5, false)];
  assert.deepEqual(read.map(r => String(r.value)), key.slice(0, 4));
  assert.equal(lampLevel(GATE_CIRCUIT, true), 0);
  const r1Open = { ...GATE_CIRCUIT, fault: { part: 'R1', how: 'open' } };
  for (const [a, b] of [[3, 4], [4, 5]]) assert.equal(at(r1Open, 'volts', a, b, true).value, at(GATE_CIRCUIT, 'volts', a, b, true).value);
});
test('practice faults are always findable', () => {
  for (let i = 0; i < 400; i++) {
    const c = practiceCircuit(), healthy = { ...c, fault: null };
    const seen = [[1, 2], [2, 3], [3, 4], [4, 5], [5, 6]].some(([a, b]) => JSON.stringify(at(c, 'ohms', a, b, false)) !== JSON.stringify(at(healthy, 'ohms', a, b, false)));
    assert.ok(seen, JSON.stringify(c));
  }
});
test('resistor bands decode and encode', () => {
  assert.deepEqual(decodeBands(['red', 'violet', 'gold', 'gold']), { ohms: 2.7, tolerance: 5 });
  assert.deepEqual(decodeBands(['brown', 'black', 'black', 'red', 'brown']), { ohms: 10000, tolerance: 1 });
  for (const n of [1, 2.7, 10, 56, 220, 4700, 10000, 1e6]) assert.equal(decodeBands(encodeOhms(n)).ohms, n);
});
test('a right answer in other words is recalled, an empty one is not', () => {
  const answers = {
    safety: "How much current and for how long. Breakers protect cables and equipment; a GFCI protects people. Switch off, unplug, let the charge drain, check for zero volts.",
    'fault-finding': 'An open part has the whole battery voltage across it, a shorted part has 0 V, a wrong value takes the wrong share. Work out expected readings, check the battery, measure, then power off and use ohms.',
    'color-code': 'The first two bands are the numbers, the third is how many zeros to put after them, and the last is the tolerance, gold for 5% and silver for 10%. Black there means you do not add any zeros.',
  };
  for (const [slug, text] of Object.entries(answers)) {
    const d = mods.find(x => x.m.id.endsWith(slug)).m.drills.find(x => x.type === 'FREE_RECALL'), vp = d.validation_payload;
    const at = t => scoreAccuracy('keyword_density', { response: withSynonyms(t, vp.keyword_synonyms), required_keywords: vp.required_keywords }).correct_count;
    assert.ok(at(text) >= d.pass_threshold.min_correct, `${slug}: ${at(text)}`);
    assert.ok(at('It is about electricity and being careful with things.') < 2, slug);
  }
  assert.equal(withSynonyms('shortly', { zero: ['short'] }), 'shortly', 'whole words only');
});

test('color code gate: the picture and the key agree', () => {
  const g = mods.find(x => x.m.id.endsWith('color-code')).m.gate, [a, b, c] = g.bands.map(x => decodeBands(x.colors));
  assert.deepEqual([a.ohms, a.tolerance, b.ohms, c.ohms].map(String), g.validation_payload.accept.map(x => x[0]));
});

test('the module index matches the modules', () => {
  assert.equal(readdirSync(new URL('modules/', root)).filter(f => f.includes('arc-module')).length, mods.length);
  for (const { entry, m } of mods) {
    assert.equal(entry.id, m.id); assert.equal(entry.title, m.content.title); assert.deepEqual(entry.prerequisites, m.prerequisites);
  }
});
test('no view ever hides a lesson that a listed one needs, and the automotive glossary picks exist', () => {
  for (const view of ['electrical', 'automotive', 'mechanical']) for (const m of index.modules) {
    const listed = index.modules.filter(x => inFocus(x, view)).map(x => x.id);
    assert.ok(listed.length > 0, view);
    assert.ok(m.tracks.length && m.tracks.every(t => ['shared', 'electrical', 'automotive', 'mechanical'].includes(t)), m.id);
    if (listed.includes(m.id)) for (const p of m.prerequisites) assert.ok(listed.includes(p), `${m.id} needs ${p}`);
  }
  const g = json('data/glossary.json'), topics = new Set(Object.values(g).map(t => t.d));
  for (const s of AUTOMOTIVE_TERMS) assert.ok(g[s], s);
  for (const t of AUTOMOTIVE_TOPICS) assert.ok(topics.has(t), t);
});
test('master electrician terms are all marked as theory', () => {
  const terms = Object.entries(json('data/glossary.json')).filter(([, t]) => t.d === 'Master electrician theory');
  assert.ok(terms.length >= 62); for (const [slug, t] of terms) assert.equal(t.theory, true, slug);
});
test('tools and materials: every entry is complete and sourced, and the lab links match the labs', () => {
  const { items, groups, sources } = json('data/kit.json'), ids = items.map(i => i.id);
  assert.equal(new Set(ids).size, ids.length);
  for (const i of items) {
    assert.ok(groups.some(g => g.id === i.group), i.id);
    assert.ok(i.tracks.length && i.tracks.every(t => ['shared', 'electrical', 'automotive', 'mechanical'].includes(t)), i.id);
    for (const k of ['use', 'choose', 'safe']) assert.match(i[k], /^[A-Z0-9].*\.$/, `${i.id} ${k}`);
    assert.ok(i.src.length && i.src.every(s => sources[s]), i.id);
    if (i.need) assert.ok(labsUsing(i, LABS).length, `${i.id} is in no lab`);
    for (const [, v] of `${i.use} ${i.choose} ${i.safe}`.matchAll(/(\d+) V\b/g)) assert.ok(+v <= 24, `${i.id}: ${v} V`);
  }
  for (const s of Object.values(sources)) assert.match(s.url, /^https:/);
  const count = id => labsUsing(items.find(i => i.id === id), LABS).length, real = LABS.filter(l => l.real);
  assert.equal(count('multimeter'), real.filter(l => l.id !== 'place-a-camera' && !l.module?.startsWith('volta.mech.')).length, 'every electrical bench needs a meter; a camera view needs a tape measure, and mechanics needs none'); assert.ok(count('leds') >= 2 && count('leds') < real.length);
  for (const f of ['electrical', 'automotive', 'mechanical']) for (const kind of ['tools', 'materials'])
    assert.ok(items.some(i => inFocus(i, f) && groups.find(g => g.id === i.group).kind === kind), `${f} ${kind}`);
});
test('sources and figures resolve', () => {
  const known = new Set(json('docs/sources-registry.json').sources.map(s => s.id));
  for (const { m } of mods) {
    assert.ok(m.provenance.sources.length >= 2, m.id);
    for (const s of m.provenance.sources) assert.ok(known.has(s), `${m.id}: ${s}`);
    const { links } = json('docs/sources-registry.json').reading[m.id];
    for (const l of links) { assert.ok(m.provenance.sources.includes(l.source), `${m.id}: ${l.source}`); assert.match(l.url, /^https:/); }
    for (const [, f] of m.content.reading_markdown.matchAll(/!\[fig:([\w-]+)\]/g)) assert.ok(FIGURE_IDS.includes(f), f);
  }
});
test('selecting everything never counts as recalled', () => {
  for (const { site, o, vp } of specs.filter(s => s.vp.accuracy_metric === 'set_f1')) {
    assert.equal(o.pass_threshold.ratio, 1, site);
    const s = scoreAccuracy('set_f1', { selected: [...vp.correct_set, ...vp.distractors], correct_set: vp.correct_set });
    assert.ok(computeQ({ scoring_class: 'B', raw_accuracy: s.raw_accuracy, cumulative_attempts: 1, hints_used: 0, latency_ms: 0, expected_duration_s: 60 }) < 3, site);
  }
});
test('meter guide: every setting has a use, a source, a drawing and a station in a lab', () => {
  const d = json('data/meter.json'), ids = d.settings.map(s => s.id); assert.equal(new Set(ids).size, ids.length);
  for (const s of d.settings) {
    assert.ok(s.uses.length && s.why && s.watch && s.place && s.jack && s.what, s.id); assert.ok(s.src.length && s.src.every(l => /^https:/.test(l.url)), s.id);
    assert.doesNotMatch(dialIcon(s.id), /undefined/); const lab = labById(s.lab);
    assert.equal(!!lab.theory, !!s.theory, `${s.id}: the warning in the guide and in the lab agree`); assert.equal(lab.steps.filter(x => x.at === s.id && x.board).length, 1, s.id);
  }
  for (const id of ['every-setting', 'ac-settings']) for (const x of labById(id).steps) if (x.at) assert.ok(ids.includes(x.at), x.at);
});
test('ordering questions do not start in the right order', () => {
  for (const { site, vp } of specs.filter(s => s.vp.accuracy_metric === 'kendall_tau'))
    assert.notDeepEqual(vp.correct.slice().sort((x, y) => x.length - y.length || x.localeCompare(y)), vp.correct, site);
});
test('numeric keys are already in the form the tidier produces, and option keys are on the list', () => {
  for (const { site, vp } of specs.filter(s => s.vp.accept)) vp.accept.forEach((keys, i) => {
    if (vp.slot_units?.[i]) assert.equal(tidyNumber(keys[0], vp.slot_units[i]).text, keys[0], site);
    if (vp.slot_options?.[i]) assert.ok(vp.slot_options[i].includes(keys[0]), site);
  });
});
test('each recall explanation would itself score as recalled', () => {
  for (const { site, o, vp } of specs.filter(s => s.vp.accuracy_metric === 'keyword_density')) {
    const s = scoreAccuracy('keyword_density', { response: withSynonyms(o.explanation, vp.keyword_synonyms), required_keywords: vp.required_keywords });
    assert.ok(s.raw_accuracy >= 0.6, `${site}: ${s.correct_count}/${s.item_count}`);
  }
});
test('every guess is complete, short, ends in "Not sure", and quotes nothing from its gate', () => {
  const plain = t => t.toLowerCase().replace(/^before reading: /, '').replace(/[^a-z0-9 ]/g, '').trim(), words = t => t.trim().split(/\s+/).length;
  for (const { m } of mods) {
    const { prompt, options, answer, why, why_not } = m.content.prequestion, vp = m.gate.validation_payload;
    assert.equal(options.at(-1), 'Not sure', m.id); assert.equal(why_not.length, options.length, m.id); assert.ok(answer >= 0 && answer < options.length - 1, m.id);
    options.forEach((o, i) => assert.equal(why_not[i] === null, i === answer || i === options.length - 1, `${m.id}: ${o}`));
    for (const t of [why, ...why_not.filter(Boolean)]) assert.ok(words(t) <= 60, `${m.id}: ${t}`);
    const said = plain([prompt, ...options, why, ...why_not.filter(Boolean)].join(' ')), items = [...Object.values(vp.buckets || {}).flat(), ...(vp.correct || []), ...(vp.slot_labels || [])];
    assert.equal(typeof m.gate.revisit, 'string', `${m.id}: one line, the same whatever was missed`);
    for (const it of items) { assert.ok(!said.includes(plain(it)), `${m.id}: ${it}`); assert.ok(!plain(m.gate.revisit).includes(plain(it)), `${m.id}: ${it}`); }
  }
});
test('what is recorded as missed agrees with the engine\'s own count', () => {
  for (const { m, vp } of specs.filter(s => s.site === 'gate')) for (let n = 0; n <= 4; n++) {
    let draft, sub, k = 0;
    if (vp.buckets) { const names = Object.keys(vp.buckets); draft = Object.fromEntries(names.flatMap(b => vp.buckets[b].map(it => [it, k++ < n ? names.find(x => x !== b) : b]))); sub = { assignment: draft, buckets: vp.buckets }; }
    else if (vp.accept) { draft = vp.accept.map((a, i) => (i < n ? 'nope' : ` ${a[0].toUpperCase()} `)); sub = { response: draft, accept: vp.accept }; }
    else { draft = n ? vp.correct.slice().reverse() : vp.correct; sub = { response: draft, correct: vp.correct }; }
    const s = scoreAccuracy(vp.accuracy_metric, sub), missed = missedIn(m.gate, draft, sub);
    if (vp.correct) assert.equal(missed.length === 0, s.raw_accuracy === 1, m.id); else assert.equal(missed.length, s.item_count - s.correct_count, `${m.id}: ${n} wrong`);
  }
  const set = { validation_payload: { accuracy_metric: 'set_f1', correct_set: ['a', 'b'], distractors: ['c'] } };
  assert.deepEqual(missedIn(set, ['a', 'c'], { selected: ['a', 'c'] }), [{ item: 'c', extra: true }, { item: 'b', extra: false }]);
});
