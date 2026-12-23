/* The car circuits and the car lessons, checked against hand calculation. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CAR_IDS, CAR_GATE, HOW, carCircuit, carMeasure, carParts, carWays, loadLevel, practiceCar, relayOn, symptom, unplug } from '../js/car-circuits.mjs';
import { figure } from '../js/figures.mjs';
import { CAR_DANGER } from '../js/ui.mjs';
import { tidyNumber } from '../js/numeric.mjs';

const root = new URL('..', import.meta.url), json = f => JSON.parse(readFileSync(new URL(f, root), 'utf8'));
const cars = json('modules/index.json').modules.filter(m => m.id.startsWith('volta.auto.')).map(e => json('modules/' + e.file));
const read = (c, mode, red, black, power = mode === 'volts') => { const r = carMeasure(c, { mode, red, black, power }); return r.value ?? r.kind; };
const withFault = (id, [part, how, ohms]) => carCircuit(id, { part, how, ohms });

test('car bench: healthy circuits give the load everything', () => {
  for (const id of ['lamp', 'fan']) {
    const c = carCircuit(id), load = c.parts.find(p => p.id === c.load);
    assert.equal(read(c, 'volts', load.a, load.b), 12.6); assert.equal(loadLevel(c, true), 1); assert.equal(loadLevel(c, false), 0);
    for (const p of c.parts.filter(p => !p.ohms)) assert.equal(read(c, 'volts', p.a, p.b), 0, `${id} ${p.id} loses nothing`);
    assert.equal(read(c, 'ohms', load.a, load.b, true), 'live');
  }
  assert.equal(read(carCircuit('sensor'), 'volts', 1, 4), 2.5, 'two equal resistors share 5 V');
  assert.deepEqual([relayOn(carCircuit('fan'), true), relayOn(carCircuit('fan'), false)], [true, false]);
});
test('car bench: an open takes the whole supply, and added resistance takes its share', () => {
  for (const id of ['lamp', 'fan']) {
    const c = carCircuit(id), load = c.parts.find(p => p.id === c.load);
    for (const f of c.faults) {
      const p = c.parts.find(x => x.id === f[0]), bad = withFault(id, f);
      if (f[1] === 'open') { assert.equal(read(bad, 'volts', p.a, p.b), 12.6, `${id} ${f}`); assert.ok(loadLevel(bad, true) < 1e-9, `${id} ${f}`); }
      if (f[1] === 'high') {
        const want = Math.round(12.6 * f[2] / (f[2] + load.ohms) * 100) / 100;
        assert.equal(read(bad, 'volts', p.a, p.b), want, `${id} ${f}`); assert.ok(Math.abs(read(bad, 'volts', load.a, load.b) + want - 12.6) < 0.011);
        assert.match(symptom(bad), /dim|slowly/);
      }
    }
  }
  for (const f of [['F2', 'open'], ['S1', 'open'], ['G2', 'open'], ['K1', 'coil open']]) assert.equal(relayOn(withFault('fan', f), true), false, f.join());
  const stuck = withFault('fan', ['K1', 'contacts open']); assert.equal(relayOn(stuck, true), true); assert.equal(read(stuck, 'volts', 2, 3), 12.6);
});
test('sensor circuit: an open reads high, a short reads low, and unplugging tells a bad sensor from a bad wire', () => {
  const pin = f => read(withFault('sensor', f), 'volts', 1, 4);
  for (const f of [['W1', 'open'], ['RT1', 'open'], ['W2', 'open']]) assert.equal(pin(f), 5, f.join());
  for (const f of [['W1', 'grounded'], ['RT1', 'short']]) assert.equal(pin(f), 0, f.join());
  const wire = withFault('sensor', ['W1', 'grounded']), bad = withFault('sensor', ['RT1', 'short']);
  assert.equal(read(unplug(wire), 'volts', 1, 4), 0, 'the wire is still grounded'); assert.equal(read(unplug(bad), 'volts', 1, 4), 5, 'the short left with the sensor');
});
test('every practice fault can be told from every other with the meter, and can be named in the lists', () => {
  for (const id of CAR_IDS) {
    const seen = new Map(), healthy = carCircuit(id);
    for (const f of [null, ...healthy.faults]) {
      const c = f ? withFault(id, f) : healthy, all = [];
      for (const x of id === 'sensor' ? [c, unplug(c)] : [c]) for (let a = 1; a < c.end; a++) for (let b = a + 1; b <= c.end; b++) all.push(read(x, 'volts', a, b), read(x, 'ohms', a, b));
      const key = all.join(); assert.ok(!seen.has(key), `${id}: ${f} looks the same as ${seen.get(key)}`); seen.set(key, String(f));
      if (f) { assert.ok(carParts(healthy).some(p => p.id === f[0])); assert.ok(carWays(healthy).includes(f[1]) && HOW[f[1]]); }
    }
    const drawn = new Set(); for (let i = 0; i < healthy.faults.length; i++) drawn.add(practiceCar(id, () => i / healthy.faults.length).fault.part + i); assert.equal(drawn.size, healthy.faults.length);
  }
});
test('car fault gate: its key is what the bench really reads', () => {
  const vp = cars.find(m => m.id.endsWith('car-fault')).gate.validation_payload, key = vp.accept.map(a => a[0]), c = CAR_GATE;
  assert.deepEqual([read(c, 'volts', 4, 5), read(c, 'volts', 1, 4), read(c, 'volts', 5, 10)].map(String), key.slice(0, 3));
  const part = carParts(c).find(p => p.id === c.fault.part);
  assert.equal(key[3], `${part.id} (${part.name})`); assert.equal(key[4], HOW[c.fault.how]);
  assert.equal(String(read(c, 'ohms', 5, 9)), key[5]); assert.equal(symptom(c), 'The fan turns slowly.');
});
test('car lessons: eight of them, each with the warning\'s limits, and gate diagrams that also exist in words', () => {
  assert.equal(cars.length, 8);
  for (const m of cars) {
    assert.ok(m.dag_branch.startsWith('ee.auto'), `${m.id} gets the car warning from its branch`); assert.equal(m.provenance.reviewed_by, null);
    if (m.gate.workspace === 'diagram') assert.match(figure(m.gate.diagram), /<svg[\s\S]*The same diagram in words[\s\S]*<li>/, m.id);
  }
  assert.deepEqual(cars.filter(m => m.gate.workspace === 'diagram').map(m => m.gate.diagram), ['horn-brake', 'wiring-gate']);
  for (const w of [/hybrid or electric/, /orange/, /airbag/, /seat belt/, /ignition coils/, /trained technicians/, /engine off/]) assert.match(CAR_DANGER, w);
});
test('battery life answers accept hours in any usual form', () => {
  for (const raw of ['75', '75 h', '75 hours', '75.0 hr']) assert.equal(tidyNumber(raw, 'h').text, '75', raw);
});
