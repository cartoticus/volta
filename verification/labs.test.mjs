/* Labs, checked without a browser: the simulated board against hand calculation, and every
   lab from start to finish with real wiring moves. */
import { JOBS as SERVICE, use } from '../js/service.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { SCENES } from '../js/mech.mjs';
import { readFileSync } from 'node:fs';
import { makeBoard, look, stress, advance, replacePart, findWire, partOf, hot, glow } from '../js/board.mjs';
import { act } from '../js/solder.mjs';
import { LABS, labById, context } from '../js/labs.mjs';
import { EVENTS, runEvent, settle } from '../js/house.mjs';
import { settlePath, smallest } from '../js/master.mjs';
import { flipTransfer, lockStep, settleStarter, testPoint } from '../js/equipment.mjs';
import { turnKnob } from '../js/scope.mjs';
import { decodeBands } from '../js/circuit.mjs';
import { tidyNumber } from '../js/numeric.mjs';
import { stripOf, sync, lift } from '../js/breadboard.mjs';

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

test('meter: the jack decides what the meter does to the circuit', () => {
  const bat = () => makeBoard({ parts: [BAT] }), set = (b, mode, jack) => { Object.assign(b.meter, { mode, jack, red: 'BAT1.a', black: 'BAT1.b' }); return b; };
  let b = set(bat(), 'volts', 'V'); assert.deepEqual(stress(b), []); assert.equal(look(b).meter.value, 9);
  b = set(bat(), 'volts', 'mA'); assert.match(stress(b).join(), /still in the mA jack/); assert.ok(b.meter.blown); assert.equal(look(b).meter.kind, 'jack');
  b = set(bat(), 'a10', '10A'); assert.match(stress(b).join(), /Short circuit/);
  b = set(bat(), 'amps', 'V'); assert.deepEqual(stress(b), []); assert.equal(look(b).meter.kind, 'jack');
  const motor = jack => { const m = makeBoard({ parts: [BAT, { id: 'M1', type: 'motor', ohms: 12 }], wires: ['BAT1.a M1.a'] }); Object.assign(m.meter, { mode: jack === 'mA' ? 'amps' : 'a10', jack, red: 'M1.b', black: 'BAT1.b' }); return m; };
  const small = motor('mA'); assert.match(stress(small).join(), /under 400 mA/); const big = motor('10A'); assert.deepEqual(stress(big), []); close(look(big).meter.value, 0.75);
});
test('meter: each setting reads what it should, and refuses what it cannot', () => {
  const one = p => makeBoard({ parts: [p] }), at = (b, mode, side = 'ab') => probe(b, mode, `${b.parts[0].id}.${side[0]}`, `${b.parts[0].id}.${side[1]}`);
  const d = one({ id: 'D1', type: 'diode' }); assert.equal(at(d, 'diode').value, 0.59); assert.equal(at(d, 'diode', 'ba').kind, 'open');
  assert.deepEqual([at(one({ id: 'F1', type: 'fuse' }), 'cont').beep, at(one({ id: 'F1', type: 'fuse', fault: 'open' }), 'cont').kind, at(one(R('R1', 100)), 'cont').beep], [true, 'open', false]);
  const c = makeBoard({ parts: [{ id: 'C1', type: 'capacitor', farads: 1e-4 }, R('R1', 1000)], charge: { C1: 6 } });
  assert.equal(at(c, 'cap').kind, 'live'); c.charge.C1 = 0; assert.equal(at(c, 'cap').value, 100); c.wires.push({ a: 'C1.a', b: 'R1.a' }, { a: 'C1.b', b: 'R1.b' }); assert.equal(at(c, 'cap').kind, 'beside');
  const t = one({ id: 'TC1', type: 'thermocouple', temp: 60 }); assert.equal(at(t, 'temp').value, 60); assert.ok(at(t, 'temp', 'ba').value < 0);
  for (const mode of ['cont', 'diode', 'ohms']) assert.equal(at(one(BAT), mode).kind, 'live', mode);
  assert.equal(at(one(BAT), 'mv').kind, 'open', '9 V is over the millivolt range'); assert.equal(at(one(BAT), 'acv').value, 0);
  const ac = one({ id: 'OUT1', type: 'outlet', volts: 120 }); assert.deepEqual([at(ac, 'acv').value, at(ac, 'volts').value, at(ac, 'hz').value], [120, 0, 60]);
});

test('meter: every lab source reads its full voltage either way round, with a minus sign when the probes are swapped', () => {
  let seen = 0;
  for (const l of LABS) for (const make of [l.setup, ...l.steps.map(s => s.board).filter(Boolean)]) for (const [r, k, sign] of [['a', 'b', 1], ['b', 'a', -1]]) {
    const b = make(seeded(3)), s = b.parts.find(p => p.type === 'battery'); if (!s) continue;
    Object.assign(b.meter, { mode: 'volts', red: `${s.id}.${r}`, black: `${s.id}.${k}` }); assert.deepEqual(stress(b), []); close(look(b).meter.value, sign * s.volts, 0.1); seen++;
  }
  assert.ok(seen > 20);
});

/* ---- each lab, start to finish ---- */
const wire = (b, ...list) => list.forEach(w => { const [a, z] = w.split(' '); b.wires.push({ a, b: z }); });
const cut = (b, w) => { const [a, z] = w.split(' '), i = findWire(b, a, z); assert.ok(i >= 0, w); b.wires.splice(i, 1); };
const put = (b, mode, red, black) => Object.assign(b.meter, { mode, red, black });
const dial = (b, mode, jack, red, black) => Object.assign(b.meter, { mode, jack, red, black });
const on = (b, id) => put(b, b.meter.mode, `${id}.a`, `${id}.b`);
/** The breadboard: probes, or a battery pack with parts placed, in holes. */
const holes = (b, mode, red, black) => { Object.assign(b.bread.probe, { red, black }); put(b, mode, stripOf(red), stripOf(black)); };
const place = (b, legs, ...jumpers) => { Object.assign(b.bread.legs, legs); b.bread.jumpers.push(...jumpers.map(j => j.split(' '))); sync(b); };
const solder = (b, does) => does.split(' ').forEach(d => act(b.joint, d));
/** The household bench: flips, a reset, and an event with the protection that is fitted. */
const set = (b, change) => { Object.assign(b.house, change); settle(b.house); };
const event = (b, id, fit = {}) => { Object.assign(b.house, fit); assert.ok(EVENTS[id]); runEvent(b.house, id); };
const path = (b, change) => { Object.assign(b.path, change); settlePath(b.path); };
const lock = (b, ...steps) => steps.forEach(x => (x.startsWith('test:') ? testPoint(b.lock, x.slice(5)) : assert.equal(lockStep(b.lock, x).ok, true, x))), PROVE = ['proof', 'motor', 'drive', 'control', 'proof'].map(p => `test:${p}`);
const press = (b, ...buttons) => buttons.forEach(k => { for (const held of [true, false]) { b.starter[k] = held; settleStarter(b.starter); } });
const flipAll = (b, ...keys) => keys.forEach(k => flipTransfer(b.transfer, k));
/* One move per "do" step, as the step text describes it. */
const MOVES = {
  'light-a-lamp': [b => { wire(b, 'BAT1.a S1.a', 'S1.b L1.a', 'L1.b BAT1.b'); b.closed = true; }, b => put(b, 'volts', 'L1.a', 'L1.b'), b => { b.closed = false; put(b, 'volts', 'S1.a', 'S1.b'); }],
  'prove-it-dead': [b => put(b, 'volts', 'BAT1.a', 'BAT1.b'), b => { b.closed = false; cut(b, 'BAT1.a S1.a'); }, b => { on(b, 'C1'); for (let i = 0; i < 200; i++) advance(b, 0.1); }, b => on(b, 'BAT1'), b => put(b, 'ohms', 'R1.a', 'R1.b')],
  'hidden-resistor': [b => { wire(b, 'BAT1.a S1.a', 'S1.b RX.a', 'RX.b BAT1.b'); b.closed = true; put(b, 'volts', 'RX.a', 'RX.b'); }, b => { cut(b, 'RX.b BAT1.b'); put(b, 'amps', 'RX.b', 'BAT1.b'); }],
  'light-an-led': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R2.a', 'R2.b D1.a', 'D1.b BAT1.b'); b.closed = true; }, b => put(b, 'volts', 'R2.a', 'R2.b'), b => { cut(b, 'R2.b D1.a'); cut(b, 'D1.b BAT1.b'); wire(b, 'R2.b D1.b', 'D1.a BAT1.b'); }],
  'series-and-parallel': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R1.a', 'R1.b R2.a', 'R2.b BAT1.b'); b.closed = true; put(b, 'volts', 'R2.a', 'R2.b'); }, b => { cut(b, 'R1.b R2.a'); cut(b, 'S1.b R1.a'); wire(b, 'R1.a R2.a', 'R1.b R2.b'); put(b, 'amps', 'S1.b', 'R1.a'); }],
  'odd-one-out': [(b, look4) => ['R1', 'R2', 'R3', 'R4'].forEach(id => { put(b, 'ohms', `${id}.a`, `${id}.b`); look4(); })],
  'inside-the-breadboard': [b => holes(b, 'cont', 'a5', 'd5'), b => holes(b, 'cont', 'e5', 'f5'), b => holes(b, 'cont', '+1', '+14'), b => { lift(b, 'D1'); b.bread.jumpers.pop(); const from = +b.bread.legs['R1.b'].slice(1); place(b, { 'D1.a': `d${from}`, 'D1.b': `d${from + 3}` }, `a${from + 3} -13`); }],
  'fill-and-drain': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R1.a', 'R1.b C1.a', 'C1.b BAT1.b'); b.closed = true; put(b, 'volts', 'C1.a', 'C1.b'); for (let i = 0; i < 60; i++) advance(b, 0.1); }, b => { put(b, 'volts', 'R1.a', 'R1.b'); for (let i = 0; i < 250; i++) advance(b, 0.1); },
    b => { b.closed = false; put(b, 'volts', 'C1.a', 'C1.b'); }, b => { wire(b, 'C1.a R2.a', 'C1.b R2.b'); for (let i = 0; i < 100; i++) advance(b, 0.05); }],
  'two-leds': [b => { wire(b, 'BAT1.a S1.a', 'S1.b R2.a', 'R2.b D1.a', 'D1.b D2.a', 'D2.b BAT1.b'); b.closed = true; }, b => put(b, 'volts', 'R2.a', 'R2.b'), b => { cut(b, 'D1.b D2.a'); cut(b, 'D2.b BAT1.b'); put(b, 'amps', 'D1.b', 'BAT1.b'); }],
  'transistor-switch': [b => { wire(b, 'S1.b R1.a', 'R1.b Q1.base'); b.closed = true; }, b => { cut(b, 'R1.b Q1.base'); put(b, 'amps', 'R1.b', 'Q1.base'); }, b => { wire(b, 'R1.b Q1.base'); cut(b, 'D1.b Q1.collector'); put(b, 'amps', 'D1.b', 'Q1.collector'); },
    b => { wire(b, 'D1.b Q1.collector'); put(b, 'volts', 'Q1.collector', 'Q1.emitter'); }, b => { b.closed = false; }],
  'build-from-diagram': [b => place(b, { 'S2.a': 'b1', 'S2.b': 'b3', 'R1.a': 'c3', 'R1.b': 'c7', 'R2.a': 'h1', 'R2.b': 'h5', 'D1.a': 'i5', 'D1.b': 'i8', 'Q1.base': 'd7', 'Q1.collector': 'd9', 'Q1.emitter': 'd11' }, '+1 a1', 'e1 f1', 'f8 e9', 'a11 -11'),
    b => holes(b, 'cont', '+5', '-5'), b => { put(b, 'cont', null, null); b.bread.probe = {}; b.closed = true; partOf(b, 'S2').pressed = true; }, b => { partOf(b, 'S2').pressed = false; holes(b, 'volts', 'a9', 'b11'); }],
  'crack-and-bridge': [(b, look4) => { b.closed = false; ['J1', 'J2', 'J3'].forEach(id => { put(b, 'cont', `${id}.a`, `${id}.b`); look4(); }); }, b => { replacePart(b, b.parts.find(p => p.fault).id); put(b, 'cont', null, null); b.closed = true; },
    (b, look4) => { b.closed = false; ['R1', 'D1'].forEach(id => { put(b, 'cont', `${id}.a`, `${id}.b`); look4(); }); }, b => { cut(b, 'D1.a D1.b'); put(b, 'cont', null, null); b.closed = true; }],
  'solder-a-joint': [b => solder(b, 'iron-both wait feed feed off wait wait wait wait'), b => solder(b, 'iron-leg wait feed off wait wait wait wait'), b => solder(b, 'iron-both wait feed off wait wait wait wait'), b => solder(b, 'braid braid pull')],
  'in-place-or-out': [b => put(b, 'ohms', 'R1.a', 'R1.b'), b => cut(b, 'R1.b R3.b'), b => put(b, 'diode', 'D1.a', 'D1.b'), b => cut(b, 'D1.a M1.b'), b => put(b, 'diode', 'D1.b', 'D1.a')],
  'dead-board': [b => { b.closed = false; replacePart(b, b.secret); }, b => { b.closed = true; put(b, 'volts', 'R2.a', 'R2.b'); }],
  'read-a-wave': [b => { const s = b.scope; while (s.peak / s.volts < 2 && s.volts > 0.5) turnKnob(s, 'volts', -1); while (10 * s.ms / s.period > 2.6) turnKnob(s, 'ms', -1); }, b => { b.scope.dc = Math.round(b.scope.peak / Math.SQRT2 * 2) / 2; }],
  'three-wires': [b => set(b, { on: true }), b => set(b, { neutral: false }), b => set(b, { neutral: true, touch: true }), b => set(b, { ground: false, tripped: null }), b => set(b, { person: 'case' })],
  'what-trips': [b => event(b, 'overload'), b => event(b, 'solid'), b => event(b, 'earth'), b => event(b, 'earth', { gfci: true }), b => event(b, 'arc'), b => event(b, 'arc', { afci: true }), b => event(b, 'across')],
  'inside-an-adapter': [b => b.supply.seen.push('B', 'C', 'D'), b => { b.supply.farads = 4700e-6; }],
  'place-a-camera': [b => { b.site.lens = 6; }, b => { b.site.place = 'frontLeft'; }],
  'cable-and-plugs': [b => Object.assign(b.link, { cable: 'coax', ends: 'bnc' }), b => { b.link.ends = 'balun'; }, b => { b.link.middle = true; }, b => { b.link.cable = 'cat'; }],
  'power-the-far-camera': [b => { b.run.dark = true; }, b => { b.run.awg = 16; }, b => { b.run.feet = 100; }],
  'weigh-it': [b => { b.scale.place = 'moon'; }, b => { b.scale.tool = 'balance'; }],
  'draw-the-forces': ['lamp', 'crate', 'magnet', 'sled'].map(id => b => Object.assign(b.scene, { on: Object.keys(SCENES[id].forces).filter(f => SCENES[id].forces[f][1]), checked: true })),
  'balance-the-beam': [b => { b.beam.mark = b.beam.leftCoins * b.beam.leftMark / b.beam.coins; }, b => { b.beam.coins = b.beam.leftCoins * b.beam.leftMark / b.beam.mark; }, b => { b.beam.at = 450; }],
  'trade-force': [b => { b.machine.pivot = 0.4; }, b => { b.machine.driven = 36; }, b => { b.machine.idler = true; }],
  'stretch-a-bar': [b => { b.bar.load = 6000; }, b => Object.assign(b.bar, { load: 0, worst: 40000 }), b => { b.bar.area = 0.6; }],
  'pick-the-material': ['stainless', 'aluminum', 'nylon', 'spruce'].map(m => b => { b.job.pick = m; }),
  'tighten-a-joint': [b => { b.bolt.torque = 75; }, b => { b.bolt.torque = 50; }, b => { b.bolt.grade = 5; }],
  'accept-or-reject': [b => { b.gauge.at = 'hole'; }],
  ...Object.fromEntries(LABS.filter(l => l.job).map(l => [l.id, SERVICE[l.job].steps.map(x => b => x.parts.forEach(p => { const r = use(b.walk, p.tool, p.spot.split('|')[0]); assert.ok(r.ok, r.say); }))])),
  'no-picture': [b => Object.assign(b.system, { at: 'camera', dark: true })],
  'which-system': [b => Object.assign(b.three, { one: 'A', two: 'B' }), b => Object.assign(b.three, { two: 'N' }), b => Object.assign(b.three, { one: b.three.high, two: 'N' })],
  'load-breaker-wire': [b => Object.assign(b.match, smallest(b.match), { ran: true }), b => Object.assign(b.match, { breaker: 50, ran: true }), b => Object.assign(b.match, smallest(b.match), { ran: true })],
  'open-neutral': [b => { b.split.neutral = false; }, b => { b.split.heater = true; }],
  'fault-path': [b => path(b, { touch: true }), b => path(b, { touch: true }), b => path(b, { rod: true }), b => path(b, { ground: true }), b => path(b, { touch: true })],
  'lockout-sequence': [b => lock(b, 'trace', 'stop'), b => lock(b, 'switch:main', 'switch:control', 'lock'), b => lock(b, 'wait', 'try'), b => lock(b, ...PROVE), b => lock(b, 'trace', 'switch:control', 'lock', ...PROVE)],
  'starter-fault': [b => press(b, 'start'), b => press(b, 'stop')],
  'transfer-backfeed': [b => flipAll(b, 'gen'), b => flipAll(b, 'main'), b => flipAll(b, 'utility', 'main'), b => flipAll(b, 'gen', 'pos:generator'), b => flipAll(b, 'utility', 'pos:utility', 'gen'), b => flipAll(b, 'main', 'inlet', 'gen')],
  'every-setting': [b => dial(b, 'volts', 'V', 'BAT1.a', 'BAT1.b'), b => dial(b, 'mv', 'V', 'F1.a', 'F1.b'), b => dial(b, 'ohms', 'V', 'R1.a', 'R1.b'),
    (b, look4) => ['F1', 'F2'].forEach(id => { dial(b, 'cont', 'V', `${id}.a`, `${id}.b`); look4(); }), b => dial(b, 'diode', 'V', 'D1.a', 'D1.b'), b => dial(b, 'diode', 'V', 'D1.b', 'D1.a'),
    b => { wire(b, 'C1.a R1.a', 'C1.b R1.b'); for (let i = 0; i < 20; i++) advance(b, 0.1); cut(b, 'C1.a R1.a'); dial(b, 'cap', 'V', 'C1.a', 'C1.b'); }, b => dial(b, 'temp', 'V', 'TC1.a', 'TC1.b'),
    b => { dial(b, 'ua', 'mA', 'R1.b', 'BAT1.b'); b.closed = true; }, b => { dial(b, 'amps', 'mA', 'R1.b', 'BAT1.b'); b.closed = true; }, b => { dial(b, 'a10', '10A', 'M1.b', 'BAT1.b'); b.closed = true; }, b => dial(b, 'off', 'V', null, null)],
  'ac-settings': [b => put(b, 'ncv', 'S1.a', null), b => put(b, 'ncv', 'L1.a', null), b => put(b, 'acv', 'OUT1.a', 'OUT1.b'), b => put(b, 'volts', 'OUT1.a', 'OUT1.b'), b => put(b, 'hz', 'OUT1.a', 'OUT1.b'),
    b => { put(b, 'clamp', 'L1.a', null); b.closed = true; }, b => put(b, 'clamp', 'L1.a', 'L1.b')],
  'three-measurements': [b => put(b, 'volts', 'R1.a', 'R1.b'), b => { cut(b, 'R1.b BAT1.b'); put(b, 'amps', 'R1.b', 'BAT1.b'); }, b => { b.meter.mode = 'volts'; wire(b, 'R1.b BAT1.b'); }, b => { b.closed = false; put(b, 'ohms', 'R1.a', 'R1.b'); }],
  'find-and-fix': [b => { b.closed = false; const i = b.wires.findIndex(w => w.broken); if (i >= 0) { const [w] = b.wires.splice(i, 1); b.wires.push({ a: w.a, b: w.b }); } else replacePart(b, b.secret); }, b => { b.closed = true; put(b, 'volts', 'L1.a', 'L1.b'); }],
};
for (const lab of LABS.filter(l => l.steps.length)) test(`lab can be finished, and no step is done before its move: ${lab.title}`, () => {
  for (let seed = 1; seed <= 60; seed++) {
    const rand = seeded(seed * 7919); let board = lab.setup(rand), measured = new Set(); const moves = MOVES[lab.id].slice();
    if (lab.modes) board.meter.mode = lab.modes[0];
    assert.deepEqual(stress(board), [], 'the board starts healthy');
    if (lab.jacks) board.meter.jack = 'V';
    for (const [i, s] of lab.steps.entries()) {
      if (s.board && i) { const { mode, jack } = board.meter; board = s.board(rand); Object.assign(board.meter, { mode, jack }); measured = new Set(); assert.deepEqual(stress(board), []); }
      const where = `${lab.id} seed ${seed}: ${s.text.slice(0, 50)}`;
      if (s.kind === 'do') {
        assert.equal(s.test(context(board, measured)), false, `already done: ${where}`);
        moves.shift()(board, () => context(board, measured));
        assert.deepEqual(stress(board), [], where);
        assert.equal(s.test(context(board, measured)), true, where);
      } else if (s.kind === 'answer') {
        const want = s.want(board); assert.ok(want > 0, where);
        const shown = s.work(board).match(/([\d.]+) ?(?:V|A|mA|mW|Ω|kΩ|ms|Hz|ft|N|lb|kg|psi|in|mm|rpm|times|turns|°F|°|%)(?!.*[\d.]+ (?:V|A|mA|mW|Ω|kΩ|ms|Hz|ft|N|lb|kg|psi|in|mm|rpm|times|turns|°F|°|%))/);
        assert.ok(shown || lab.id === 'odd-one-out', where);
        close(Number(tidyNumber(String(want), s.unit).text), want, s.tol);
      } else { assert.ok(s.options(board).includes(s.want(board)), where); assert.equal(new Set(s.options(board)).size, s.options(board).length); }
      if (s.kind !== 'do') assert.ok(s.hint && s.text, where);
    }
    assert.equal(moves.length, 0);
    assert.deepEqual(hot(board, look(board)), [], `${lab.id}: nothing runs over a quarter watt`);
  }
});
test('fill and drain: the capacitor has to charge through R1, whichever way round it is', () => {
  const lab = labById('fill-and-drain'), after = (seconds, on, ...wires) => { const b = lab.setup(seeded(3)); wire(b, ...(wires[0].startsWith('BAT1.a') ? [] : ['BAT1.a S1.a']), ...wires); b.closed = true; put(b, 'volts', `${on}.a`, `${on}.b`); for (let i = 0; i < seconds * 10; i++) advance(b, 0.1); return lab.steps[on === 'C1' ? 1 : 2].test(context(b)); };
  assert.ok(after(8, 'C1', 'S1.b R1.b', 'R1.a C1.a', 'C1.b BAT1.b')); assert.ok(after(8, 'C1', 'S1.b C1.a', 'C1.b R1.a', 'R1.b BAT1.b'), 'R1 on the minus side'); assert.ok(after(8, 'C1', 'BAT1.a R1.a', 'R1.b S1.a', 'S1.b C1.a', 'C1.b BAT1.b'), 'the switch in between'); assert.ok(after(30, 'R1', 'S1.b R1.b', 'R1.a C1.a', 'C1.b BAT1.b'));
  assert.ok(!after(8, 'C1', 'S1.b C1.a', 'C1.b BAT1.b'), 'no resistor'); assert.ok(!after(8, 'C1', 'S1.b R2.a', 'R2.b C1.a', 'C1.b BAT1.b'), 'the wrong resistor'); assert.ok(!after(8, 'R1', 'S1.b C1.a', 'C1.b BAT1.b'), 'a loose R1 reads zero');
});
test('inside the breadboard: the repair counts with the resistor either way round', () => {
  const s = labById('inside-the-breadboard').steps, b = s[3].board(seeded(1)); lift(b, 'D1'); b.bread.jumpers.pop(); const l = b.bread.legs; [l['R1.a'], l['R1.b']] = [l['R1.b'], l['R1.a']]; const row = +l['R1.a'].slice(1);
  place(b, { 'D1.a': `d${row}`, 'D1.b': `d${row + 3}` }, `a${row + 3} -13`); assert.deepEqual(stress(b), []); assert.equal(s[4].test(context(b)), true);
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
test('every basics and circuit-building lesson has one lab, and no lab goes over 24 V DC unless it is theory with no real parts', () => {
  assert.deepEqual(LABS.map(l => l.module).filter(id => id && !id.startsWith('volta.master.')).sort(), index.modules.map(m => m.id).filter(id => /^volta\.(ee|build|repair|ac|cctv|mech|service)\./.test(id)).sort());
  for (const l of LABS) {
    const most = Math.max(0, ...[l.setup, ...l.steps.map(s => s.board).filter(Boolean)].flatMap(f => { const b = f(seeded(5)); return [b.volts || 0, b.scope?.peak || 0, ...b.parts.map(p => p.volts || 0)]; }));
    if (l.theory) { assert.ok(most > 24, `${l.id} is marked as theory`); assert.equal(l.real, undefined, `${l.id} must not have real-parts steps`); } else assert.ok(most <= 24, l.id);
  }
});
