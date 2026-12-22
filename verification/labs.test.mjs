/* Labs, checked without a browser: the simulated board against hand calculation, and every
   lab from start to finish with real wiring moves. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { makeBoard, look, stress, advance, replacePart, findWire, partOf, hot, glow } from '../js/board.mjs';
import { LABS, labById, context } from '../js/labs.mjs';
import { decodeBands } from '../js/circuit.mjs';
import { tidyNumber } from '../js/numeric.mjs';

const index = JSON.parse(readFileSync(new URL('../modules/index.json', import.meta.url)));
const close = (x, want, tol = 0.01) => assert.ok(Math.abs(x - want) <= Math.abs(want) * tol + 1e-9, `${x} is not ${want}`);
const BAT = { id: 'BAT1', type: 'battery', volts: 9 }, S = { id: 'S1', type: 'switch' }, R = (id, ohms) => ({ id, type: 'resistor', ohms });
const probe = (b, mode, red, black) => { Object.assign(b.meter, { mode, red, black }); return look(b).meter; };
/** Seeded random numbers, so a failure can be repeated. */
const seeded = n => () => ((n = (n * 1103515245 + 12345) % 2147483648) / 2147483648);

test('board: series divides voltage, parallel adds current', () => {
  const s = makeBoard({ parts: [BAT, R('R1', 1000), R('R2', 2000)], wires: ['BAT1.a R1.a', 'R1.b R2.a', 'R2.b BAT1.b'] });
  assert.equal(probe(s, 'volts', 'R2.a', 'R2.b').value, 6); assert.equal(probe(s, 'volts', 'R2.b', 'R2.a').value, -6);
  const p = makeBoard({ parts: [BAT, R('R1', 1000), R('R2', 2000)], wires: ['R1.a R2.a', 'R1.b R2.b', 'R2.b BAT1.b'] });
  close(probe(p, 'amps', 'BAT1.a', 'R1.a').value, 13.5); assert.deepEqual(stress(p), []);
});
test('board: ohms needs a dead circuit, and sees parallel paths', () => {
  const b = makeBoard({ parts: [BAT, S, R('R1', 1000), R('R2', 1000)], wires: ['BAT1.a S1.a', 'S1.b R1.a', 'R1.a R2.a', 'R1.b R2.b', 'R1.b BAT1.b'], closed: true });
  assert.equal(probe(b, 'ohms', 'R1.a', 'R1.b').kind, 'live');
  b.closed = false; assert.equal(probe(b, 'ohms', 'R1.a', 'R1.b').value, 500);
  b.wires.splice(findWire(b, 'R1.a', 'R2.a'), 1); assert.equal(probe(b, 'ohms', 'R1.a', 'R1.b').value, 1000);
  assert.equal(probe(b, 'ohms', 'S1.a', 'S1.b').kind, 'live', 'an open switch has the battery voltage across it');
});
test('board: too much current has consequences', () => {
  const short = makeBoard({ parts: [BAT], wires: ['BAT1.a BAT1.b'] });
  assert.match(stress(short).join(), /Short circuit/); assert.ok(short.tripped);
  const meter = makeBoard({ parts: [BAT] }); Object.assign(meter.meter, { mode: 'amps', red: 'BAT1.a', black: 'BAT1.b' });
  assert.match(stress(meter).join(), /fuse inside the meter/); assert.ok(meter.meter.blown); assert.equal(meter.tripped, false); assert.equal(look(meter).meter.kind, 'blown');
  const led = ohms => makeBoard({ parts: [BAT, { id: 'D1', type: 'led' }, R('R1', ohms)], wires: ['BAT1.a R1.a', 'R1.b D1.a', 'D1.b BAT1.b'] });
  const bad = led(100); assert.match(stress(bad).join(), /burned out/); assert.equal(look(bad).part.R1.amps < 1e-6, true);
  replacePart(bad, 'D1'); assert.equal(partOf(bad, 'D1').fault, undefined);
  const good = led(470); assert.deepEqual(stress(good), []); close(look(good).part.D1.amps, 7.2 / 480);
  assert.equal(hot(led(150), look(led(150))).length, 1, 'a 150 ohm resistor here is over a quarter watt');
});
test('board: a capacitor drains at the rate of its RC time', () => {
  const b = makeBoard({ parts: [{ id: 'C1', type: 'capacitor', farads: 1e-3 }, R('R1', 4700)], wires: ['C1.a R1.a', 'C1.b R1.b'], charge: { C1: 9 } });
  for (let i = 0; i < 470; i++) advance(b, 0.01);
  close(b.charge.C1, 9 / Math.E, 0.01);
  const back = makeBoard({ parts: [BAT, { id: 'C1', type: 'capacitor', farads: 1e-3 }, R('R1', 1000)], wires: ['BAT1.a R1.a', 'R1.b C1.b', 'C1.a BAT1.b'] });
  for (let i = 0; i < 100; i++) advance(back, 0.01);
  assert.match(stress(back).join(), /backward/);
});

/* ---- each lab, start to finish ---- */
const wire = (b, ...list) => list.forEach(w => { const [a, z] = w.split(' '); b.wires.push({ a, b: z }); });
const cut = (b, w) => { const [a, z] = w.split(' '), i = findWire(b, a, z); assert.ok(i >= 0, w); b.wires.splice(i, 1); };
const put = (b, mode, red, black) => Object.assign(b.meter, { mode, red, black });
const on = (b, id) => put(b, b.meter.mode, `${id}.a`, `${id}.b`);
/* One move per "do" step, as the step text describes it. */
const MOVES = {
  'light-a-lamp': [b => { wire(b, 'BAT1.a S1.a', 'S1.b L1.a', 'L1.b BAT1.b'); b.closed = true; }, b => put(b, 'volts', 'L1.a', 'L1.b'), b => { b.closed = false; put(b, 'volts', 'S1.a', 'S1.b'); }],
  'prove-it-dead': [b => put(b, 'volts', 'BAT1.a', 'BAT1.b'), b => { b.closed = false; cut(b, 'BAT1.a S1.a'); }, b => { on(b, 'C1'); for (let i = 0; i < 200; i++) advance(b, 0.1); }, b => on(b, 'BAT1'), b => put(b, 'ohms', 'R1.a', 'R1.b')],
  'hidden-resistor': [b => { wire(b, 'BAT1.a S1.a', 'S1.b RX.a', 'RX.b BAT1.b'); b.closed = true; put(b, 'volts', 'RX.a', 'RX.b'); }, b => { cut(b, 'RX.b BAT1.b'); put(b, 'amps', 'RX.b', 'BAT1.b'); }],
  'light-an-led': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R2.a', 'R2.b D1.a', 'D1.b BAT1.b'); b.closed = true; }, b => put(b, 'volts', 'R2.a', 'R2.b'), b => { cut(b, 'R2.b D1.a'); cut(b, 'D1.b BAT1.b'); wire(b, 'R2.b D1.b', 'D1.a BAT1.b'); }],
  'series-and-parallel': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R1.a', 'R1.b R2.a', 'R2.b BAT1.b'); b.closed = true; put(b, 'volts', 'R2.a', 'R2.b'); }, b => { cut(b, 'R1.b R2.a'); cut(b, 'S1.b R1.a'); wire(b, 'R1.a R2.a', 'R1.b R2.b'); put(b, 'amps', 'S1.b', 'R1.a'); }],
  'odd-one-out': [(b, look4) => ['R1', 'R2', 'R3', 'R4'].forEach(id => { put(b, 'ohms', `${id}.a`, `${id}.b`); look4(); })],
  'three-measurements': [b => put(b, 'volts', 'R1.a', 'R1.b'), b => { cut(b, 'R1.b BAT1.b'); put(b, 'amps', 'R1.b', 'BAT1.b'); }, b => { b.meter.mode = 'volts'; wire(b, 'R1.b BAT1.b'); }, b => { b.closed = false; put(b, 'ohms', 'R1.a', 'R1.b'); }],
  'find-and-fix': [b => { b.closed = false; const i = b.wires.findIndex(w => w.broken); if (i >= 0) { const [w] = b.wires.splice(i, 1); b.wires.push({ a: w.a, b: w.b }); } else replacePart(b, b.secret); }, b => { b.closed = true; put(b, 'volts', 'L1.a', 'L1.b'); }],
};
for (const lab of LABS.filter(l => l.steps.length)) test(`lab can be finished, and no step is done before its move: ${lab.title}`, () => {
  for (let seed = 1; seed <= 60; seed++) {
    const board = lab.setup(seeded(seed * 7919)), measured = new Set(), moves = MOVES[lab.id].slice();
    if (lab.modes) board.meter.mode = lab.modes[0];
    assert.deepEqual(stress(board), [], 'the board starts healthy');
    for (const s of lab.steps) {
      const where = `${lab.id} seed ${seed}: ${s.text.slice(0, 50)}`;
      if (s.kind === 'do') {
        assert.equal(s.test(context(board, measured)), false, `already done: ${where}`);
        moves.shift()(board, () => context(board, measured));
        assert.deepEqual(stress(board), [], where);
        assert.equal(s.test(context(board, measured)), true, where);
      } else if (s.kind === 'answer') {
        const want = s.want(board); assert.ok(want > 0, where);
        const shown = s.work(board).match(/([\d.]+) (?:V|mA|mW|Ω|kΩ)(?!.*[\d.]+ (?:V|mA|mW|Ω|kΩ))/);
        assert.ok(shown || lab.id === 'odd-one-out', where);
        close(Number(tidyNumber(String(want), s.unit).text), want, s.tol);
      } else { assert.ok(s.options(board).includes(s.want(board)), where); assert.equal(new Set(s.options(board)).size, s.options(board).length); }
      if (s.kind !== 'do') assert.ok(s.hint && s.text, where);
    }
    assert.equal(moves.length, 0);
    assert.deepEqual(hot(board, look(board)), [], `${lab.id}: nothing runs over a quarter watt`);
  }
});
test('odd one out: exactly one resistor is out of tolerance, and the bands match the key', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const { parts } = labById('odd-one-out').setup(seeded(seed * 104729));
    assert.equal(parts.filter(p => Math.abs(p.actual / p.ohms - 1) > 0.05).length, 1);
    for (const p of parts) { assert.equal(decodeBands(p.bands).ohms, p.ohms); assert.ok(Math.abs(Math.abs(p.actual / p.ohms - 1) - 0.05) > 0.01, 'not a close call'); }
  }
});
test('find and fix: every fault shows on the meter and is cured only by replacing the right part', () => {
  const lab = labById('find-and-fix'), seen = new Set();
  for (let seed = 1; seed <= 300; seed++) {
    const make = () => lab.setup(seeded(seed * 7919)), b = make(); seen.add(b.secret);
    assert.ok(glow(b, look(b), 'L1') < 0.5, `${b.secret}: the lamp looks wrong`);
    for (const p of b.parts) if (p.id !== b.secret && p.type !== 'battery') { const c = make(); c.closed = false; replacePart(c, p.id); assert.equal(lab.steps[1].test(context(c)), false, `${p.id} for ${b.secret}`); }
  }
  assert.deepEqual([...seen].sort(), ['F1', 'L1', 'R1', 'S1', 'wire']);
});
/* Wayne's rule, 2026-12-22: hands-on practice stays at 24 V DC or below. A lab above that may only
   be theory on the screen: no real-parts section, and a prominent voltage warning. */
test('every module has one lab, and no lab goes over 24 V DC', () => {
  assert.deepEqual(LABS.map(l => l.module).filter(Boolean).sort(), index.modules.map(m => m.id).sort());
  for (const l of LABS) for (const p of l.setup(seeded(5)).parts) if (p.volts) assert.ok(p.volts <= 24, l.id);
});
