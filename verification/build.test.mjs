/* The circuit-building lessons: every gate, picture and review checked by building it on the simulated board. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeBoard, look, nets, stress, partOf, terminals, replacePart, NAME } from '../js/board.mjs';
import { HOLES, JOINED, APART, EXTRA, compare, inHole, isPlaced, legName, lift, loose, makeBread, readHole, stripOf, sync } from '../js/breadboard.mjs';
import { PICTURED } from '../js/build-figures.mjs';
import { figure } from '../js/figures.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const lessons = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.build.')).map(e => json('modules/' + e.file));
const by = name => lessons.find(m => m.id === `volta.build.${name}`), drill = (name, n) => by(name).drills[n];
const near = (x, want, tol, note = '') => assert.ok(Math.abs(x - want) <= Math.abs(want) * tol + 1e-9, `${note}: ${x} is not ${want}`);
const keyOf = (o, label) => { const vp = o.validation_payload, i = vp.slot_labels.findIndex(l => l.startsWith(label)); assert.ok(i >= 0, label); return vp.accept[i][0]; };
const R = (id, ohms) => ({ id, type: 'resistor', ohms }), BAT = volts => ({ id: 'BAT1', type: 'battery', volts });
const meter = (b, mode, red, black) => { Object.assign(b.meter, { mode, red, black }); return look(b).meter; };

test('breadboard: a strip is five holes or a whole rail, and nothing else is joined', () => {
  const b = makeBread({ parts: [] }), net = nets(b), joined = (x, y) => net[stripOf(x)] === net[stripOf(y)];
  assert.equal(HOLES.length, 14 * 12); for (const h of HOLES) assert.ok(net[stripOf(h)], h);
  for (const x of HOLES) for (const y of HOLES) {
    const rail = /[+-]/, want = rail.test(x[0]) || rail.test(y[0]) ? x[0] === y[0] : x.slice(1) === y.slice(1) && (x[0] <= 'e') === (y[0] <= 'e');
    assert.equal(joined(x, y), want, `${x} ${y}`);
  }
  assert.deepEqual(['B7', ' + 3', '−14', 'a15', 'k1', '+0', ''].map(readHole), ['b7', '+3', '-14', null, null, null, null]);
  assert.deepEqual([b.pointName('5a-e'), b.pointName('12f-j'), b.pointName('minus')], ['row 5, a to e', 'row 12, f to j', 'the − rail']);
});
test('breadboard: parts work through the strips, come out again, and a short names its jumper', () => {
  const b = PICTURED['bread-example'](); assert.deepEqual(stress(b), []); near(look(b).part.D1.amps, 0.015, 0.03);
  assert.equal(inHole(b, 'd2'), 'R1.a'); assert.equal(inHole(b, 'a9'), 'jumper'); assert.equal(inHole(b, 'j1'), null); assert.match(legName(b, 'D1.a'), /anode, the long leg/);
  lift(b, 'D1'); assert.ok(!isPlaced(b, partOf(b, 'D1'))); assert.ok(look(b).part.R1.amps < 1e-9);
  b.bread.jumpers.push(['+5', '-5']); sync(b); assert.match(stress(b).join(), /Short circuit/); assert.match(b.short.why, /^Current could run straight from the \+ side of the battery pack to its − side through the jumper from \+5 to −5\./); assert.match(b.short.fix, /Turn the battery pack off, then remove the jumper/); assert.doesNotMatch(b.short.why + b.short.fix, /BAT1|S1/); assert.ok(b.tripped);
});
test('lesson 1: the pictures do what the lesson and the gate say', () => {
  const gate = by('breadboard').gate, make = PICTURED['gate-bread'], amps = b => { b.closed = true; assert.deepEqual(stress(b), []); return look(b).part.D1.amps; };
  const same = (x, y) => (nets(makeBread({ parts: [] }))[stripOf(x)] === nets(makeBread({ parts: [] }))[stripOf(y)] ? 'Joined' : 'Not joined');
  for (const [label, x, y] of [['Holes a3 and e3', 'a3', 'e3'], ['Holes e6 and f6', 'e6', 'f6'], ['The top hole', '+1', '+14'], ['Holes a4 and a5', 'a4', 'a5'], ['Holes g11 and j11', 'g11', 'j11']]) assert.equal(keyOf(gate, label), same(x, y), label);
  assert.equal(+keyOf(gate, 'How many'), HOLES.filter(h => h !== 'c8' && stripOf(h) === stripOf('c8')).length);
  assert.ok(amps(make()) < 1e-6, 'dark as drawn');
  /* each change on offer, made for real: only the keyed one lights it */
  const move = (from, to) => b => { b.bread.jumpers = b.bread.jumpers.map(j => j.map(h => (h === from ? to : h))); return sync(b); }, turn = b => { const l = b.bread.legs; [l['D1.a'], l['D1.b']] = [l['D1.b'], l['D1.a']]; return sync(b); };
  const change = { 'Move the end of J1 from a3 to a8': move('a3', 'a8'), 'Move the end of J2 from h11 to a11': move('h11', 'a11'), 'Turn the LED around': turn, 'Move the end of J2 from h11 to h8': move('h11', 'h8') };
  const i = gate.validation_payload.slot_labels.findIndex(l => l.startsWith('The one change')), options = gate.validation_payload.slot_options[i];
  assert.deepEqual(options.slice().sort(), Object.keys(change).sort()); assert.deepEqual(options.filter(o => amps(change[o](make())) > 0.01), [gate.validation_payload.accept[i][0]]);
  const net = nets(make()), meets = (x, y) => net[stripOf(x)] === net[stripOf(y)]; assert.deepEqual([meets('a3', 'c3'), meets('c8', 'd8'), meets('d11', 'h11'), meets('-14', '-1')], [true, true, false, true], 'the break is between D1 and J2');
  /* the worked example's mistake, and the review */
  const ex = PICTURED['bread-example'](); ex.bread.legs['D1.b'] = 'c10'; assert.ok(amps(sync(ex)) < 1e-6);
  const works = t => { const [, x, y] = t.match(/(?:from|to) (?:(\+ rail hole \d+|\w\d+) to (?:the )?(− rail|\+ rail hole \d+|\w\d+))/) || []; const h = s => s.replace(/([+−]) rail(?: hole (\d+))?/, (_, r, n) => (r === '+' ? '+' : '-') + (n || 1)); return stripOf(h(x)) !== stripOf(h(y)); };
  const vp = drill('breadboard', 1).validation_payload; for (const t of vp.correct_set) assert.ok(works(t), t); for (const t of vp.distractors) assert.ok(!works(t), t);
});
test('lesson 2: time constants and percentages', () => {
  const said = by('capacitor').content.reading_markdown; near(22e3 * 100e-6, 2.2, 1e-9); near(5 * (1 - Math.exp(-1)), 3.2, 0.015); near(5 / 22e3 * 1e3, 0.23, 0.02);
  for (const t of ['**2.2 s**', '**3.2 V**', '**11 s**', '**0.23 mA**', '147 µF', '63%']) assert.ok(said.includes(t), t);
  for (const [n, p] of [[1, 63], [2, 86], [3, 95], [4, 98]]) { assert.equal(Math.round(100 * (1 - Math.exp(-n))), p); assert.match(figure('charge-curve'), new RegExp(`${p}%`)); }
  assert.equal(keyOf(drill('capacitor', 0), 'The time constant of'), String(1000 * 1000e-6)); near(330e-6 * 10e3, 3.3, 1e-9);
});
test('lesson 3: every number, solved on the board as well as by hand', () => {
  const run = (volts, ohms, ...vf) => { const ids = vf.map((_, i) => `D${i + 1}`), b = makeBoard({ parts: [BAT(volts), R('R1', ohms), ...vf.map((v, i) => ({ id: ids[i], type: 'led', vf: v }))], wires: [`BAT1.a R1.a`, ...['R1.b', ...ids.map(d => `${d}.b`)].map((t, i) => `${t} ${ids[i] ? `${ids[i]}.a` : 'BAT1.b'}`)] }); return look(b).part; };
  const k = Object.fromEntries(['Circuit 1: voltage', 'Circuit 1: resistance', 'Circuit 2: resistance', 'Circuit 3: current', 'Circuit 3: heat'].map(l => [l, +keyOf(by('diodes-leds').gate, l)]));
  const one = run(12, k['Circuit 1: resistance'], 2); near(one.R1.volts, k['Circuit 1: voltage'], 0.02); near(one.R1.amps, 0.02, 0.02);
  near(run(9, k['Circuit 2: resistance'], 2.1, 2.1).R1.amps, 0.012, 0.02); const three = run(5, 120, 3.2).R1; near(three.amps * 1000, k['Circuit 3: current'], 0.05); near(three.volts * three.amps * 1000, k['Circuit 3: heat'], 0.1);
  assert.deepEqual([10 / 0.02, (9 - 4.2) / 0.012, (5 - 3.2) / 120 * 1000, 1.8 * 15].map(x => +x.toFixed(6)), [500, 400, 15, 27]);
  near(run(6, 470, 1.8).R1.amps, 8.9e-3, 0.02); near(run(10, 200, 2.2, 2.2, 2.2).R1.amps, 0.017, 0.07); near(run(12, 680, 3.2).R1.amps, 0.013, 0.02); near(8.8 * 8.8 / 680, 0.114, 0.01);
});
test('lesson 4: every case in the transistor gate, built and switched on', () => {
  const lit = 'The LED lights', dark = 'The LED stays dark', dead = 'A part is likely to be damaged';
  const outcome = text => {
    const parts = [BAT(9), R('R1', 10000), R('R2', 470), { id: 'D1', type: 'led' }, { id: 'Q1', type: 'transistor' }, R('R9', 10000)], wires = new Set(['BAT1.a R2.a', 'R2.b D1.a', 'D1.b Q1.collector', 'Q1.emitter BAT1.b', 'R1.b Q1.base']);
    const EDIT = { 'X is joined to battery plus': () => wires.add('R1.a BAT1.a'), 'X is joined to battery minus': () => wires.add('R1.a BAT1.b'), 'X is joined to nothing': () => {}, 'R1 is 1 kΩ': () => { parts[1].ohms = 1000; },
      'a 10 kΩ resistor is added from base to emitter': () => wires.add('R9.a Q1.base').add('R9.b Q1.emitter'), 'a wire joins the collector to the emitter': () => wires.add('Q1.collector Q1.emitter'), 'a wire joins the base to the emitter': () => wires.add('Q1.base Q1.emitter'),
      'R2 has come loose at one end': () => wires.delete('R2.b D1.a'), "the emitter's wire has come loose": () => wires.delete('Q1.emitter BAT1.b'), 'R1 is replaced by a wire': () => wires.add('R1.a R1.b'), 'R2 is replaced by a wire': () => wires.add('R2.a R2.b') };
    for (const part of text.split(', and ')) { assert.ok(EDIT[part], part); EDIT[part](); }
    const b = makeBoard({ parts, wires: [...wires] }); if (stress(b).length) return dead; const mA = look(b).part.D1.amps * 1000; assert.ok(mA < 0.01 || mA > 10, `${text}: ${mA} mA is not clearly lit or dark`); return mA > 10 ? lit : dark;
  };
  const { buckets } = by('transistor-switch').gate.validation_payload; assert.deepEqual(Object.keys(buckets).sort(), [dead, lit, dark].sort());
  for (const [name, items] of Object.entries(buckets)) for (const it of items) assert.equal(outcome(it), name, it);
  /* the worked example: a 50 mA lamp on 9 V, switched by 5 V */
  near((5 - 0.7) / 1000 * 1000, 4.3, 1e-9); assert.ok(4.3 >= 50 / 20 && 4.3 <= 50 / 10); near((5 - 0.7) / 1e5 * 1000, 0.043, 1e-9); near(4.3 / 820 * 1000, 5.2, 0.01, 'review'); near(5.2 / 60, 1 / 11, 0.06, 'review');
});
test('transistor on the meter: two diodes from the base, nothing across, and it can be replaced after it fails', () => {
  const b = makeBoard({ parts: [{ id: 'Q1', type: 'transistor' }] }), [base, collector, emitter] = terminals(b.parts[0]); assert.equal(NAME.transistor, 'transistor');
  assert.equal(meter(b, 'diode', base, emitter).value, 0.65); assert.equal(meter(b, 'diode', base, collector).value, 0.55);
  for (const [r, k] of [[emitter, base], [collector, base], [collector, emitter], [emitter, collector]]) assert.equal(meter(b, 'diode', r, k).kind, 'open', `${r} ${k}`);
  const on = ohms => makeBoard({ parts: [BAT(9), R('R1', ohms), R('R2', 470), { id: 'Q1', type: 'transistor' }], wires: ['BAT1.a R1.a', 'BAT1.a R2.a', 'R1.b Q1.base', 'R2.b Q1.collector', 'Q1.emitter BAT1.b'] });
  assert.ok(look(on(10000)).part.Q1.volts < 0.2, 'fully on'); const weak = look(on(1e6)).part.Q1; assert.ok(weak.volts > 2 && weak.amps / weak.base > 100, 'partly on, so the gain decides');
  const v = look(on(10000)); near(v.part.Q1.amps + v.part.Q1.base, -v.part.BAT1.amps - v.part.R1.amps + v.part.Q1.base, 0.01, 'what goes in comes out');
  const bad = on(10); assert.match(stress(bad).join(), /base needs a resistor/); assert.ok(partOf(bad, 'Q1').damaged); replacePart(bad, 'Q1'); assert.equal(partOf(bad, 'Q1').fault, undefined);
});
test('lesson 5: the build gate takes any right layout, and names each joint that is wrong', () => {
  const { gate } = by('schematic-to-board'), good = { 'R1.a': 'b1', 'R1.b': 'b5', 'R2.a': 'c1', 'R2.b': 'c8', 'D1.a': 'd8', 'D1.b': 'd11', 'Q1.base': 'a5', 'Q1.collector': 'a11', 'Q1.emitter': 'a13', 'S2.a': 'd5', 'S2.b': 'd13' }, wires = ['+1 a1', 'b13 -13'];
  const built = (legs, jumpers = wires) => compare(makeBread({ parts: gate.parts, legs: { ...good, ...legs }, jumpers }), gate.joints), all = Array(5).fill(JOINED);
  assert.deepEqual(gate.validation_payload.accept, all.map(x => [x])); assert.deepEqual(gate.validation_payload.slot_options[0], [JOINED, APART, EXTRA]); assert.deepEqual(gate.parts.map(p => p.id).sort(), [...new Set(gate.joints.flat().map(x => x.split('.')[0]).filter(x => x.length > 1))].sort());
  assert.deepEqual(built({}), all); assert.deepEqual(built({ 'R1.a': 'b5', 'R1.b': 'b1', 'S2.a': 'd13', 'S2.b': 'd5' }), all, 'resistors and buttons work either way round');
  assert.deepEqual(built({ 'R1.a': '+3', 'R2.a': '+4', 'Q1.emitter': '-2', 'S2.b': '-9' }, []), all, 'straight into the rails'); assert.deepEqual(built({ 'Q1.collector': 'f11' }, [...wires, 'e11 g11']), all, 'over the gap');
  assert.deepEqual(built({ 'D1.a': 'd11', 'D1.b': 'd8' }), [JOINED, JOINED, APART, APART, JOINED], 'LED backward'); assert.ok(built({ 'Q1.collector': 'a13', 'Q1.emitter': 'a11' }).includes(APART), 'transistor backward');
  assert.deepEqual(built({}, [...wires, 'e8 e11']), [JOINED, JOINED, EXTRA, EXTRA, JOINED]); assert.deepEqual(built({}, wires.slice(1)), [APART, JOINED, JOINED, JOINED, JOINED]); assert.deepEqual(built({ 'Q1.base': 'f5' }), [JOINED, APART, JOINED, JOINED, JOINED], 'wrong side of the gap');
  assert.deepEqual(built({}, ['+1 a1', 'b13 +13']), [EXTRA, JOINED, JOINED, JOINED, APART], 'wrong rail');
  /* the diagram is worth building: on until the button is pressed */
  const b = makeBread({ parts: gate.parts, legs: good, jumpers: wires, closed: true }); assert.deepEqual(stress(b), []); assert.ok(look(b).part.D1.amps > 0.01); partOf(b, 'S2').pressed = true; assert.deepEqual(stress(b), []); assert.ok(look(b).part.D1.amps < 1e-6);
  /* and the worked example's board matches its joint list */
  assert.deepEqual(compare(PICTURED['build-board'](), [['+', 'S2'], ['S2', 'R1'], ['R1', 'D1.a'], ['D1.b', '-']]), Array(4).fill(JOINED));
});
test('the five lessons stay at 24 V or below, name every part in words, and give each drawing in words', () => {
  assert.equal(lessons.length, 5);
  for (const m of lessons) {
    const figs = [...m.content.reading_markdown.matchAll(/!\[fig:([\w-]+)\]/g)].map(x => x[1]).concat(m.gate.diagram || []);
    for (const f of figs) assert.match(figure(f), /<svg[\s\S]*The same diagram in words[\s\S]*<li>/, f);
    assert.equal(m.provenance.reviewed_by, null); const said = JSON.stringify(m) + figs.map(figure).join('');
    for (const [, v] of said.matchAll(/(\d+(?:\.\d+)?)[*]* V\b/g)) assert.ok(+v <= 24, `${m.id}: ${v} V`);
  }
  /* the words under each breadboard name the same holes as the picture */
  for (const [id, make] of Object.entries(PICTURED)) { const words = figure(id).split('<ul>')[1], b = make(); for (const h of [...Object.values(b.bread.legs), ...b.bread.jumpers.flat()]) assert.match(words, h[0] === '+' || h[0] === '-' ? new RegExp(`${h[0] === '+' ? '\\+' : '−'} rail hole ${h.slice(1)}\\b`) : new RegExp(`\\b${h}\\b`), `${id}: ${h}`); assert.equal(loose(b).every(p => isPlaced(b, p)), true); }
});
