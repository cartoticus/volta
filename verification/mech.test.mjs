/* The mechanical starter set: every gate and worked example worked out again from its own words and numbers, and the models
   behind the labs checked by a second method. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { BOLT, JOBS, K, LB, MATERIALS, PROOF, SCENES, SIDE, SIZES, TORQUES, badSize, barView, boltView, brackets, clampOf, fits, gearsOut, holdForce, leverEffort, limitsOf, makeBar, makeBeam, makeBolt, makeJob, makeMachine, makePart, makeScale, makeScene, ropePull, scaleReads, sceneFault, tipOf } from '../js/mech.mjs';
import { arrow } from '../js/mech-art.mjs';
import { figure } from '../js/figures.mjs';
import { LABS, labById } from '../js/labs.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules, by = slug => json('modules/' + index.find(m => m.id === 'volta.mech.' + slug).file), SLUGS = ['force', 'fbd', 'torque', 'machines', 'stress', 'materials', 'fasteners', 'drawings'];
const near = (x, want, tol = 0.01, note = '') => assert.ok(Math.abs(x - want) <= Math.abs(want) * tol + 1e-9, `${note} ${x} is not ${want}`);
function gate(slug, want, tol = 0.001) {
  const { accept, slot_labels: labels } = by(slug).gate.validation_payload; assert.equal(accept.length, want.length, slug);
  accept.forEach((keys, i) => { for (const k of keys) typeof want[i] === 'string' ? assert.equal(k, want[i], labels[i]) : near(Number(k), want[i], tol, labels[i]); });
}
const example = slug => by(slug).content.reading_markdown.split('## Worked example')[1];
/** Each number has to be in the worked example, in this order. */
function says(slug, ...values) { let from = 0; const text = example(slug); for (const v of values) { const at = text.indexOf(String(v), from); assert.ok(at >= 0, `${slug}: ${v} is not in the example, or is out of order`); from = at; } }

test('force: twelve lines, the mistakes really are mistakes, and the example agrees both ways', () => {
  const b = by('force').gate.validation_payload.buckets, all = Object.values(b).flat(); assert.equal(new Set(all).size, 12); assert.ok(Object.values(b).every(x => x.length === 3));
  assert.ok(Math.abs(10 * 9.8 / 10 - 1) > 5, 'a 10 kg box is nowhere near 10 N'); assert.ok(40 * 4.448222 > 4 * 40); assert.equal(25 * 25.4 > 25, true);
  says('force', (12 * 9.8).toFixed(1), (12 * 9.8 / 4.45).toFixed(1), (12 * 2.2).toFixed(1)); near(4.45, 4.448222, 0.001); near(9.8 / 4.448222, 2.2, 0.01);
  near(scaleReads(makeScale({ place: 'moon' })).value / scaleReads(makeScale()).value, 1.62 / 9.8, 0.02); assert.equal(scaleReads(makeScale({ place: 'moon', tool: 'balance' })).value, 5);
});
test('free-body diagrams: the gate picture shows exactly the forces that each object has', () => {
  const words = Object.fromEntries([...figure('gate-fbd').matchAll(/<li>([A-I]): ([^<]*)\.<\/li>/g)].map(m => [m[1], m[2]])); assert.equal(Object.keys(words).length, 9); assert.equal(new Set(Object.values(words)).size, 9);
  const has = (...need) => Object.keys(words).filter(k => need.every(r => r.test(words[k])) && words[k].split(', ').length === need.length), W = /weight down/, up = /push of the floor up/;
  gate('fbd', [has(W, up), has(W, /pull of the rope up/), has(W, up, /pull of the rope to the right/, /friction to the left/), has(W, /right angle/, /friction up along the ramp/), Object.keys(words).filter(k => /^weight down, and nothing else/.test(words[k])), has(W, up, /friction to the left/), has(W, up, /box on top down/)].map(x => { assert.equal(x.length, 1); return x[0]; }));
  const drawn = figure('gate-fbd').split('me-cell').slice(1); assert.equal(drawn.length, 9);
  Object.values(words).forEach((w, i) => assert.equal((drawn[i].match(/me-arrow/g) || []).length, /nothing else/.test(w) ? 1 : w.split(', ').length, `${Object.keys(words)[i]}: as many arrows as words`));
});
test('free-body diagrams: in each lab scene, only the full set of real forces passes', () => {
  for (const [id, { forces }] of Object.entries(SCENES)) {
    const ids = Object.keys(forces), right = ids.filter(f => forces[f][1]); let passes = 0;
    for (let n = 0; n < 2 ** ids.length; n++) { const on = ids.filter((_, i) => n >> i & 1); if (!sceneFault(makeScene(id, { on }))) { passes++; assert.deepEqual(on, right); } }
    assert.equal(passes, 1, id); for (const f of ids) assert.equal(!!forces[f][2], !forces[f][1], `${id} ${f}: a wrong arrow has a reason`);
    const sum = right.reduce((s, f) => [s[0] + Math.sign(forces[f][5]), s[1] + Math.sign(forces[f][6])], [0, 0]); assert.deepEqual(sum, id === 'sled' ? [-1, 0] : [0, 0], `${id}: what is at rest is in balance`);
  }
});
test('torque: the gate and the example, by moments about the other end', () => {
  const right = 120 - 120 * 1.5 / 2; gate('torque', [30 * 0.4 / 0.6, 30 + 30 * 0.4 / 0.6, right, 120 * 1.5 / 2, 60, 'None']);
  const words = figure('gate-beam'); for (const n of ['30 N', '0.4 m', '0.6 m', '2.0 m', '120 N', '0.5 m']) assert.ok(words.split(n).length > 2, `${n} is in the drawing and in its words`);
  says('torque', '18,000', '20 N', '40 N'); assert.deepEqual(brackets({ load: 60, at: 300, span: 900 }), { left: 40, right: 20 });
  for (let at = 0; at <= 600; at += 150) { const { left, right: r } = brackets({ load: 80, at, span: 600 }); near(left + r, 80); near(left * at, r * (600 - at), 0.01); }
  assert.equal(tipOf(makeBeam({ coins: 2, mark: 6 })), 0); near(holdForce({ left: 80, leftArm: 0.3, rightArm: 0.6 }), 40);
});
test('machines: the gate and the example, and work in equals work out', () => {
  gate('machines', [480 * 0.4 / 1.2, 200 / 4, 2 * 4, 900 * 15 / 45, 4 * 45 / 15, 'Only its direction', 'more than the sum says']);
  says('machines', '50 N', '30 lb', '3 ft', '2.5', '400 rpm', '5 N·m');
  for (const pivot of [0.2, 0.4, 0.5, 1]) { const m = makeMachine('lever', { pivot }), hand = 2 - pivot; near(leverEffort(m) * hand, m.load * pivot); }
  for (const parts of [1, 2, 3, 6]) near(ropePull(makeMachine('pulley', { parts })) * parts, 120);
  for (const driven of [12, 24, 36, 48]) for (const idler of [false, true]) { const m = makeMachine('gears', { driven, idler }), o = gearsOut(m); near(o.rpm * o.torque, m.rpm * m.torque); near(o.rpm * driven, m.rpm * m.teeth); assert.equal(o.same, idler); }
});
test('stress: the gate and the example, straight from stretch = P × L ÷ (A × E)', () => {
  const stretch = (P, L, A, E) => P * L / (A * E); gate('stress', [3000 / 0.2, stretch(3000, 80, 0.2, 30e6) / 80, stretch(3000, 80, 0.2, 30e6), stretch(3000, 80, 0.2, 10e6), 3000 / 0.4, 'go back to 80 in', 'about the same']); assert.ok(3000 / 0.2 < 36000);
  says('stress', '40 MPa', '0.0002', '0.3 mm'); near(stretch(2000, 1500, 50, 200000), 0.3); near(stretch(4000, 50, 0.5, 10e6), 0.04); near(stretch(100, 200, 0.01, 10e6), 0.2, 0.01, 'the handbook\'s own example');
  near(barView(makeBar({ metal: 'aluminum', load: 2000 })).stretch, stretch(2000, 100, 0.2, 10e6)); assert.equal(barView(makeBar({ load: 7000 })).kept, 0); assert.ok(barView(makeBar({ load: 0, worst: 40000 })).stretch > 0.1, 'what has yielded stays longer');
  const safe = [0.2, 0.4, 0.6, 0.8].filter(area => barView(makeBar({ load: 10000, area })).factor >= 2); assert.equal(safe[0], 0.6);
});
test('materials: the gate from its own table, and one answer for each lab job', () => {
  const rows = Object.fromEntries([...figure('gate-materials').matchAll(/<li>([P-T]): density ([\d.]+) g\/cm³, stiffness ([\d.]+) GPa, (.*?)\.<\/li>/g)].map(m => [m[1], { density: +m[2], stiff: +m[3], text: m[4], yields: +(m[4].match(/yields at (\d+)/) || [])[1] || 0 }]));
  const top = f => Object.keys(rows).sort((a, b) => f(rows[b]) - f(rows[a]))[0]; assert.equal(Object.keys(rows).length, 5);
  gate('materials', [top(r => r.yields / r.density), top(r => r.stiff), Object.keys(rows).filter(k => rows[k].density < 1 && rows[k].yields).join(), Object.keys(rows).find(k => /springs back/.test(rows[k].text)), Object.keys(rows).find(k => /shatters/.test(rows[k].text)), 'About three times as far', 'A thicker bar of P']); near(rows.P.stiff / rows.Q.stiff, 3);
  for (const [job, { best }] of Object.entries(JOBS)) assert.deepEqual(Object.keys(MATERIALS).filter(pick => fits(makeJob(job, { pick }))), [best], job);
});
test('fasteners: the gate and the example, and the lab window', () => {
  gate('fasteners', ['B', 0.2 * 0.375 * 4000 / 12, 'The bolt, stretched a little, pulls them together', 'friction', 'higher than planned', 'A nut with a nylon ring', 'Aluminum rivets in a large stainless plate']);
  assert.match(figure('gate-heads'), /B: three lines/); says('fasteners', 0.2 * 0.25 * 1500, 75 / 12, '2,000 lb'); near(75 / (0.15 * 0.25), 2000);
  near(clampOf(makeBolt({ torque: 75 })), 9045, 0.01, 'the supplier\'s own example'); assert.equal(PROOF[5], 85000); assert.equal(BOLT.area, 0.1419); assert.ok(K.oiled < K.dry);
  const good = TORQUES.filter(torque => { const v = boltView(makeBolt({ torque })); return !v.slides && !v.spoiled; }); assert.equal(good[0], 75);
  assert.equal(boltView(makeBolt({ torque: 75, grade: 2 })).spoiled, true); assert.equal(boltView(makeBolt({ torque: 75, oiled: true })).spoiled, false); near(9000 * 0.2, 1800); assert.ok(1800 > SIDE);
});
test('drawings: the gate from the drawing in its words, and every part in the lab has a clear verdict', () => {
  const words = [...figure('gate-drawing').matchAll(/<li>([^<]*)<\/li>/g)].map(m => m[1]).join(' '), n = re => words.match(re).slice(1).map(parseFloat), [w, wt] = n(/Width: ([\d.]+) ± ([\d.]+)/), [h, up] = n(/⌀([\d.]+) \+([\d.]+)/), [t, tt] = n(/Thickness: ([\d.]+) ± ([\d.]+)/), [x] = n(/hole: ([\d.]+), with no/), [bt] = n(/± ([\d.]+) unless/);
  const LIM = { width: [w - wt, w + wt], 'hole size': [h, h + up], thickness: [t - tt, t + tt], 'hole position': [x - bt, x + bt] };
  const plates = [...by('drawings').gate.prompt.matchAll(/width ([\d.]+), hole ([\d.]+), thickness ([\d.]+), hole position ([\d.]+)/g)].map(m => { const bad = Object.keys(LIM).filter((k, i) => parseFloat(m[i + 1]) < LIM[k][0] - 1e-9 || parseFloat(m[i + 1]) > LIM[k][1] + 1e-9); assert.ok(bad.length < 2); return bad.length ? `Reject, for its ${bad[0]}` : 'Accept'; }); assert.equal(plates.length, 3);
  gate('drawings', [LIM.width[1], LIM['hole size'][0], LIM['hole position'][1], ...plates, 'the edges of the hole, hidden inside the plate']);
  says('drawings', '11.9 to 12.1', '12.2 to 12.3', '0.1 mm', '0.4 mm'); near(12.2 - 12.1, 0.1); near(12.3 - 11.9, 0.4);
  for (const bad of ['', ...Object.keys(SIZES)]) for (let i = 0; i < 12; i++) { const p = makePart(bad, () => i / 12); assert.equal(badSize(p), bad); for (const k of Object.keys(SIZES)) if (k !== bad) { const [low, high] = limitsOf(k); assert.ok(p.sizes[k] >= low && p.sizes[k] <= high); } }
  for (const k of ['width', 'hole', 'thick', 'place']) { const [name, size, under, over] = SIZES[k], shown = figure('mech-drawing'); assert.ok(shown.includes(String(size)), name); assert.ok(shown.includes(String(over)) && (under === over || under === 0)); }
});
test('answers in the labs: the working shown ends in the answer that is accepted', () => {
  let n = 0;
  for (const lab of LABS.filter(l => l.module?.startsWith('volta.mech.'))) for (let i = 0; i < 24; i++) { let b = lab.setup(() => i / 24); for (const [k, s] of lab.steps.entries()) { if (s.board && k) b = s.board(() => i / 24); if (s.kind === 'answer') { n++; near(Number(s.work(b).split('= ').at(-1).replace(/,/g, '').match(/^[\d.]+/)[0]), s.want(b), Math.max(s.tol, 0.006), `${lab.id} ${k}`); } } }
  assert.ok(n > 200);
});
test('an arrow ends where it is said to', () => { assert.match(arrow(0, 0, 0, 40), /tip" d="M0 40L/); assert.match(arrow(5, 5, -30, 0), /tip" d="M-25 5L/); });
test('safety and form: AI review only, own track, no electrical lesson needed, no voltage, and real versions with light things', () => {
  const mine = index.filter(m => m.id.startsWith('volta.mech.')); assert.deepEqual(mine.map(m => m.id.split('.')[2]), SLUGS);
  for (const s of SLUGS) {
    const m = by(s), text = JSON.stringify(m); assert.ok(!m.provenance.reviewed_by && !m.provenance.reviewed_at, s); assert.match(m.dag_branch, /^me\./); assert.deepEqual(index.find(x => x.id === m.id).tracks, ['mechanical']);
    assert.ok(m.prerequisites.every(p => p.startsWith('volta.mech.')), s); assert.doesNotMatch(text, /\d V\b/); assert.ok(m.content.reading_markdown.split(/\s+/).length <= 1200);
    for (const [, f] of m.content.reading_markdown.matchAll(/!\[fig:([\w-]+)\]/g)) assert.ok(figure(f), f); if (m.gate.diagram) assert.ok(figure(m.gate.diagram));
  }
  const labs = LABS.filter(l => l.module?.startsWith('volta.mech.')); assert.equal(labs.length, 8);
  for (const l of labs) { assert.ok(l.real && !l.theory, l.id); assert.ok(l.real.care, `${l.id} has its own care line, not the one about batteries`); assert.doesNotMatch(`${l.real.need} ${l.real.steps}`, /drill|saw\b|jack\b|hoist|ladder/i); }
  for (const id of ['stretch-a-bar', 'pick-the-material']) assert.match(labById(id).real.care, /safety glasses/); assert.equal(LB, 4.45);
});
