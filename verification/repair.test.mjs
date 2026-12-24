/* The soldering and repair lessons: the joint model, and every gate answer checked on the simulated board. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { look, makeBoard } from '../js/board.mjs';
import { BRIDGE, LIFTED, LITTLE, MOVED, MUCH, NO_LEG, NO_PAD, SOUND, VERDICTS, act, isLiquid, makeJoint, verdict } from '../js/solder.mjs';
import { PATH, REPAIR, REPAIR_GATE, repairGlow, repairMeasure } from '../js/repair-board.mjs';
import { GATE_JOINTS } from '../js/repair-figures.mjs';
import { liveWords } from '../js/solder-art.mjs';
import { figure } from '../js/figures.mjs';
import { context, labById } from '../js/labs.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const lessons = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.repair.')).map(e => json('modules/' + e.file));
const by = name => lessons.find(m => m.id === `volta.repair.${name}`);
const run = (does, j = makeJoint()) => { let said = ''; for (const d of does.split(' ')) said = act(j, d); return Object.assign(j, { said }); };
const SET = ' off wait wait wait wait wait';
const read = (c, mode, red, black, power) => { const m = repairMeasure(c, { mode, red, black, power }); return m.kind === 'value' ? m.value : m.kind; };

test('joint: each way of soldering ends in the joint it should', () => {
  for (const [does, want] of [
    ['iron-both wait feed feed' + SET, SOUND], ['iron-both wait feed feed feed' + SET, SOUND], ['iron-both wait feed' + SET, LITTLE], ['iron-both wait feed feed feed feed' + SET, MUCH],
    ['iron-leg wait feed feed' + SET, NO_PAD], ['iron-pad wait feed feed' + SET, NO_LEG], ['iron-both wait feed feed off hold wait wait wait wait', MOVED], ['iron-both' + ' wait'.repeat(9), LIFTED], ['iron-both feed', null],
  ]) assert.equal(verdict(run(does)), want, does);
});
test('joint: heat comes first, bad joints can be mended, and force lifts the pad', () => {
  assert.match(run('feed').said, /not hot enough/); assert.equal(run('feed feed feed').solder, 0);
  assert.equal(verdict(run('iron-both wait feed' + SET, run('iron-leg wait feed' + SET))), SOUND);
  assert.equal(verdict(run('iron-both wait wait wait' + SET, run('iron-leg wait feed feed' + SET))), NO_PAD, 'no fresh solder means no flux, so the pad does not take');
  assert.equal(verdict(run('iron-both wait wait' + SET, run('iron-both wait feed feed off hold wait wait wait wait hold'))), SOUND, 'melted again and held still');
  const good = () => run('iron-both wait feed feed' + SET);
  assert.equal(verdict(run('pull', good())), LIFTED); const out = run('braid pull', good()); assert.ok(out.out && !out.lifted); assert.match(out.said, /still flat/);
  const hot = run('iron-both wait feed'); assert.ok(isLiquid(hot)); assert.equal(verdict(hot), null, 'no verdict while it is liquid');
  assert.match(run('wait', good()).said, /Nothing changes/); assert.match(run('feed', run('pull', good())).said, /new pad/);
  for (const d of ['iron-both wait feed feed', 'iron-leg wait feed off wait wait wait', 'braid', 'pull']) assert.ok(liveWords(run(d)).length > 10, d);
});
test('lesson 1: the gate key is the kind of joint that is drawn, and the words under it do not name the answer', () => {
  const vp = by('solder-joints').gate.validation_payload; assert.deepEqual(vp.accept.map(a => a[0]), GATE_JOINTS.map(g => g[1])); assert.deepEqual(vp.slot_labels, GATE_JOINTS.map(g => `Joint ${g[0]}`));
  for (const o of vp.slot_options) assert.deepEqual(o, VERDICTS);
  for (const [id, , words] of GATE_JOINTS) for (const v of VERDICTS) assert.ok(!words.toLowerCase().includes(v.toLowerCase()), `${id}: ${v}`);
  assert.equal(figure('joint-kinds').match(/<li>/g).length, VERDICTS.length);
});
test('lesson 2: the power comes off first and goes back last, and the joint is proved before that', () => {
  const o = by('soldering').gate.validation_payload.correct, at = w => { const i = o.findIndex(s => s.startsWith(w)); assert.ok(i >= 0, w); return i; };
  const want = ['Take the battery out', 'Soak up', 'Lift the failed', 'Put the new', 'Hold the tip', 'Feed solder', 'Take the solder wire', 'Look at', 'Put the battery back'].map(at); assert.deepEqual(want, o.map((_, i) => i));
});
test('lesson 3: each in-place reading in the gate can or cannot come from a good part, as its answer says', () => {
  const { buckets } = by('testing-parts').gate.validation_payload, where = w => { const [b] = Object.entries(buckets).find(([, l]) => l.some(x => x.startsWith(w))) || []; assert.ok(b, w); return b; };
  const num = t => { const m = t.match(/([\d.]+) (kΩ|Ω)/g).map(x => parseFloat(x) * (x.includes('k') ? 1000 : 1)); return m; };
  for (const [b, list] of Object.entries(buckets)) for (const t of list.filter(x => /^R\d/.test(x))) {
    const [mark, seen] = num(t), free = /one leg lifted|no other path/.test(t);
    const goodCould = free ? Math.abs(seen / mark - 1) <= 0.05 : seen <= mark * 1.05;          // a second path only ever lowers a reading
    const badCould = free ? Math.abs(seen / mark - 1) > 0.05 : true;
    assert.equal(b, goodCould && badCould ? 'Unknown until a leg is lifted' : goodCould ? 'Good' : 'Bad', t);
  }
  const probe = (parts, wires, mode, red, black) => { const b = makeBoard({ parts, wires }); Object.assign(b.meter, { mode, red, black }); return look(b).meter; };
  assert.ok(probe([{ id: 'D4', type: 'diode' }, { id: 'M1', type: 'motor', ohms: 10 }], ['D4.a M1.a', 'D4.b M1.b'], 'diode', 'D4.a', 'D4.b').value < 0.05); assert.match(where('D4'), /Unknown/);
  assert.deepEqual(['D1', 'D2', 'D3', 'Fuse F1', 'Q1', 'C1'].map(where), ['Good', 'Bad', 'Bad', 'Bad', 'Good', 'Unknown until a leg is lifted']);
});
test('lesson 3: the numbers in the worked example and the picture are right', () => {
  const beside = (a, b) => 1 / (1 / a + 1 / b); assert.equal(Math.round(beside(1000, 4400)), 815); assert.equal(Math.round(beside(466, 390)), 212);
});
test('lesson 4: the gate key is what the simulated board shows, before and after the repair', () => {
  const vp = by('dead-board').gate.validation_payload, key = vp.accept.map(a => a[0]), near = (x, y, tol) => assert.ok(Math.abs(x - y) <= tol, `${x} is not ${y}`);
  near(read(REPAIR_GATE, 'volts', 3, 4, true), +key[0], 0.02); near(read(REPAIR_GATE, 'volts', 8, 6, true), +key[1], 0.02); near(read(REPAIR_GATE, 'volts', 4, 5, true), +key[2], 0.1);
  assert.ok(key[3].startsWith(REPAIR_GATE.fault.part)); near(read(REPAIR, 'volts', 4, 5, true), +key[5], 0.05); assert.ok(repairGlow(REPAIR, true) > 0.8); assert.ok(repairGlow(REPAIR_GATE, true) < 0.02);
  assert.equal(read(REPAIR_GATE, 'ohms', 4, 5, false), 'open'); assert.equal(read(REPAIR_GATE, 'ohms', 4, 5, true), 'live');
  assert.deepEqual(vp.slot_options[3].map(o => o.slice(0, 2)).sort(), Object.keys(PATH).sort());
});
test('lesson 4: no other part of the board could give the same readings', () => {
  const pairs = Object.values(PATH).concat([[8, 6], [1, 7]]), all = c => pairs.map(([a, b]) => { const v = read(c, 'volts', a, b, true); return typeof v === 'number' ? v.toFixed(1) : v; }).join();
  const seen = new Map(Object.keys(PATH).map(part => [all({ ...REPAIR, fault: { part, how: 'open' } }), part])); assert.equal(seen.size, Object.keys(PATH).length); assert.equal(seen.get(all(REPAIR_GATE)), 'J1');
});
test('nothing in these lessons is powered above 24 V, and each one points away from what plugs into the wall', () => {
  assert.equal(lessons.length, 4); for (const m of lessons) for (const [, v] of JSON.stringify(m).matchAll(/(\d+(?:\.\d+)?) V\b/g)) assert.ok(+v <= 24, `${m.id}: ${v} V`);
  assert.match(by('dead-board').content.reading_markdown, /Leave these alone:[\s\S]*plugs into the wall[\s\S]*Lithium/); assert.match(by('soldering').content.reading_markdown, /Never solder on anything that is live or plugged in/);
  for (const id of ['crack-and-bridge', 'solder-a-joint']) assert.match(labById(id).real.care + labById(id).real.note, /plug(s|ged) into the wall/);
});
test('labs: every fault on the dead board leaves the LED dark and shows on the meter', () => {
  const lab = labById('dead-board'), seen = new Map();
  for (let i = 0; i < 7; i++) {
    const b = lab.setup(() => (i + 0.5) / 7); assert.ok(look(b).part.D1.amps < 0.002, b.secret);
    const volts = b.parts.map(p => { const [r, k] = p.type === 'transistor' ? ['collector', 'emitter'] : ['a', 'b']; Object.assign(b.meter, { mode: 'volts', red: `${p.id}.${r}`, black: `${p.id}.${k}` }); return look(b).meter.value?.toFixed(1); });
    Object.assign(b.meter, { red: 'Q1.base', black: 'Q1.emitter' }); seen.set(volts.concat(look(b).meter.value?.toFixed(1)).join(), b.secret);
  }
  assert.equal(seen.size, 7);
});
test('labs: the bridge lab does not count a beep across a part that is not bridged', () => {
  const s = labById('crack-and-bridge').steps[3], b = s.board(), m = new Set(); b.closed = false;
  for (const id of ['R1', 'D1']) { Object.assign(b.meter, { mode: 'cont', red: `${id}.a`, black: `${id}.b` }); assert.equal(s.test(context(b, m)), id === 'D1', id); }
});
