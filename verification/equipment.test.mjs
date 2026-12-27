/* Master electrician theory, second set: every gate worked out again from its own words and numbers, and the three
   on-screen models checked by a second method. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CONTROL, LOCK, STARTER_FAULTS, contacts, feeds, flipTransfer, lockStep, lockVolts, makeLock, makeStarter, makeTransfer, motorRuns, proven, refusal, settleStarter, starterVolts, testPoint } from '../js/equipment.mjs';
import { POOL } from '../js/equipment-figures.mjs';
import { figure } from '../js/figures.mjs';
import { solve } from '../js/circuit.mjs';
import { labById } from '../js/labs.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules, by = slug => json('modules/' + index.find(m => m.id === 'volta.master.' + slug).file);
const buckets = slug => by(slug).gate.validation_payload.buckets, keyOf = (slug, item) => Object.entries(buckets(slug)).find(([, l]) => l.includes(item))[0];
const STANDARD = [15, 20, 25, 30, 35, 40, 45, 50, 60, 70, 80, 90, 100], up = x => STANDARD.find(s => s >= x - 1e-9), down = x => STANDARD.filter(s => s <= x + 1e-9).at(-1);
function gate(slug, want, tol = 0.012) {
  const { accept, slot_labels: labels } = by(slug).gate.validation_payload; assert.equal(accept.length, want.length, slug);
  accept.forEach((keys, i) => { for (const k of keys) typeof want[i] === 'string' ? assert.equal(k, want[i], labels[i]) : assert.ok(Math.abs(Number(k) - want[i]) <= Math.abs(want[i]) * tol, `${slug}, ${labels[i]}: ${k} is not ${want[i]}`); });
}
/** Each number has to be in the worked example, in this order. */
function says(slug, ...values) { let from = 0; const text = by(slug).content.reading_markdown.split('## Worked example')[1]; for (const v of values) { const at = text.indexOf(String(v), from); assert.ok(at >= 0, `${slug}: ${v} is not in the example, or is out of order`); from = at; } }

test('devices: the numbers in the gate, against the rules', () => {
  const num = re => { const item = Object.values(buckets('devices')).flat().find(x => re.test(x)); return { item, n: item.match(/\d+/g).map(Number), key: keyOf('devices', item) }; }, OK = 'Nothing is wrong';
  const big = num(/bedroom circuit/); assert.ok(big.n[0] > big.n[1] && big.key !== OK); const single = num(/One single/); assert.ok(single.n[0] < single.n[1] && single.key !== OK);
  const motor = num(/wall switch/); assert.ok(motor.n[1] > motor.n[0] * 0.8 && motor.key !== OK); const tub = num(/bathtub/); assert.ok(tub.n[0] < 8 && tub.key !== OK); const shower = num(/shower/); assert.ok(shower.n[0] < 3 && shower.key !== OK);
  const shelf = num(/shelf space/); assert.ok(shelf.n[0] >= 12); assert.equal(shelf.key, OK); assert.equal(num(/storeroom/).key, OK); assert.deepEqual(Object.values(buckets('devices')).map(b => b.length), [3, 3, 3, 3]);
});
test('appliances: water heater, room heater, cooling and range, from watts and volts', () => {
  const heater = 5500 / 240, room = (7200 / 240 + 2) * 1.25, wire = [['14 AWG, which carries 20 A', 20], ['12 AWG, which carries 25 A', 25], ['10 AWG, which carries 35 A', 35]].find(w => w[1] >= 22.6);
  gate('appliances', [heater, heater * 1.25, up(heater * 1.25), room, 35, wire[0], 8000 / 240]);
  const e = 4500 / 240; says('appliances', e, (e * 1.25).toFixed(1), up(e * 1.25), (e * 1.5).toFixed(1), `${up(e * 1.5)} A`); assert.ok(20 >= 17.9);
});
test('lockout: the model refuses every order that breaks a reason, and accepts the one in the gate', () => {
  const right = ['trace', 'stop', 'switch:main', 'switch:control', 'lock', 'wait', 'try']; assert.equal(by('lockout').gate.validation_payload.correct.length, 7);
  const l = makeLock(); for (const s of right) assert.equal(lockStep(l, s).ok, true, s); assert.equal(proven(l), false);
  for (const p of ['motor', 'drive', 'control', 'proof']) testPoint(l, p); assert.equal(proven(l), false, 'the tester was not proven first'); for (const p of ['motor', 'drive', 'control', 'proof']) testPoint(l, p); assert.equal(proven(l), true);
  lockStep(l, 'try'); assert.equal(proven(l), false, 'anything that changes the machine asks for a new test');
  for (let i = 1; i < right.length - 1; i++) { const swapped = right.slice(); [swapped[i], swapped[i + 1]] = [swapped[i + 1], swapped[i]]; if (i === 2) continue; const m = makeLock(); assert.ok(swapped.some(s => !lockStep(m, s).ok), swapped.join(' ')); }      // the two switches may go in either order
  const m = makeLock(); assert.match(refusal(m, 'switch:main'), /Trace/); lockStep(m, 'trace'); assert.match(refusal(m, 'switch:main'), /running/); assert.equal(m.main, true, 'a refused step changes nothing');
  const locked = makeLock({ traced: true, running: false, main: false, control: false, locked: { main: true, control: true } }); assert.match(lockStep(locked, 'switch:main').text, /locked open/); assert.equal(locked.main, false);
  assert.equal(lockVolts(makeLock({ main: false }), 'drive'), LOCK.stored, 'the charge outlives the switch'); assert.match(refusal(makeLock({ traced: true, running: false, main: false }), 'lock'), /120 V switch is still closed/);
  const trusting = makeLock({ main: false, control: false, charged: false }); for (const p of ['motor', 'drive', 'control', 'control']) testPoint(trusting, p); assert.equal(proven(trusting), false, 'zeros from a tester nobody has checked');
  assert.ok(Math.abs(LOCK.main * Math.SQRT2 - LOCK.stored) < 2);
});
test('starter: the voltages agree with the circuit solved as resistances, for every fault and every button', () => {
  for (const fault of ['', ...Object.keys(STARTER_FAULTS)]) for (const start of [false, true]) for (const stop of [false, true]) for (const pulled of [false, true]) {
    const s = makeStarter(fault, { start, stop, pulled }), c = contacts(s), R = on => (on ? 0.01 : 1e9), v = solve(5, [{ a: 1, b: 0, ohms: 1e7 }, { a: 2, b: 0, ohms: 1e7 }, { a: 3, b: 0, ohms: 1e7 }, { a: 4, b: 0, ohms: 1e7 },
      { a: 1, b: 0, ohms: R(c.fuse) }, { a: 0, b: 1, amps: CONTROL.volts / R(c.fuse) }, { a: 1, b: 2, ohms: R(c.stop) }, { a: 2, b: 3, ohms: R(c.start) }, { a: 2, b: 3, ohms: R(c.seal) }, { a: 3, b: 4, ohms: c.coil ? 300 : 1e9 }, { a: 4, b: 0, ohms: R(c.overload) }]);
    for (const p of [1, 2, 3, 4]) assert.ok(Math.abs(starterVolts(s, p) - Math.abs(v[p])) < 8, `${fault} start ${start} stop ${stop}, point ${p}: ${starterVolts(s, p)} and ${v[p]}`);
    assert.equal(s.pulled, c.coil && Math.abs(v[3] - v[4]) > 100, `${fault}: the coil pulls in when it has its voltage`);
  }
});
test('motor control: each line of the gate, acted out on the model', () => {
  const act = fault => { const s = makeStarter(fault), seen = [], hold = (k, on) => { s[k] = on; settleStarter(s); seen.push(motorRuns(s)); }; hold('start', true); hold('start', false); hold('stop', true); hold('stop', false); return seen; }, N = Object.keys(buckets('motor-control'));
  const kind = ([held, after, stopping, then]) => (!held ? N[0] : !after ? N[1] : stopping ? N[2] : then ? N[3] : 'sound'); assert.equal(kind(act('')), 'sound');
  const LINE = { 'The coil has a broken wire': 'coil', 'The overload relay has tripped, and nobody has reset it': 'overload', 'The control fuse has blown': 'fuse', 'The seal-in contact is dirty and does not conduct': 'seal', 'A wire has come off the seal-in contact': 'seal', 'A new starter was fitted, and its small extra contact was left unwired': 'seal',
    'The main contacts have melted together': 'welded', 'The Start button is stuck in': 'stuck', 'A stray strand of wire bridges the seal-in contact': 'stuck', 'Someone has replaced Start with a switch that stays on': 'stuck' };
  for (const [item, fault] of Object.entries(LINE)) assert.equal(keyOf('motor-control', item), kind(act(fault)), item);
  assert.equal(Object.values(buckets('motor-control')).flat().length, Object.keys(LINE).length + 2, 'the other two keep the contacts closed whatever Stop does');
  /* In the lab, the readings with Start held tell the first five faults apart, and the behavior tells the last three apart. */
  const read = f => { const s = makeStarter(f, { start: true }); return [1, 2, 3, 4].map(p => starterVolts(s, p)).join(); }, first = ['fuse', 'stop', 'start', 'coil', 'overload'].map(read); assert.equal(new Set(first).size, 5); assert.equal(new Set(['seal', 'stuck', 'welded'].map(f => act(f).join())).size, 3);
  assert.equal(labById('starter-fault').steps.length, 6);
});
test('motor circuits: the gate and the example', () => {
  const wire = i => i * 1.25, brk = i => up(i * 2.5), over = (n, sf, rise = 99) => n * (sf >= 1.15 || rise <= 40 ? 1.25 : 1.15); assert.ok(brk(14) < brk(21));
  gate('motor-circuits', [wire(21), brk(21), over(19.4, 1.15), over(13, 1, 50), wire(21) + 14, down(brk(21) + 14), 'The overload device'], 0.004); says('motor-circuits', wire(22), brk(22), over(20, 1.15), wire(22) + 10, down(brk(22) + 10));
});
test('transfer: each line of the gate, set up in the model; no position of a switch or an interlock reaches the street', () => {
  const N = Object.keys(buckets('transfer')), kind = t => { const f = feeds(t); return f.street === 'backfeed' || f.house === 'both' ? N[3] : { utility: N[0], generator: N[1], nothing: N[2] }[f.house]; }, S = o => makeTransfer('switch', o);
  const LINE = [[/^The utility is on, and the transfer switch is on the utility/, S()], [/weekly test/, S({ gen: true })], [/moved back to it/, S({ gen: true })], [/generator runs, and the switch is on the generator/, S({ utility: false, gen: true, pos: 'generator' })], [/hand switch was left/, S({ gen: true, pos: 'generator' })],
    [/interlock has the main off/, makeTransfer('interlock', { utility: false, gen: true, main: false, inlet: true })], [/still on the utility side/, S({ utility: false, gen: true })], [/the generator is off, and the switch is on the generator side/, S({ pos: 'generator' })], [/middle position/, S({ gen: true, pos: 'off' })],
    [/dryer outlet/, makeTransfer('cord', { utility: false, gen: true, inlet: true })], [/no interlock/, makeTransfer('cord', { utility: false, gen: true, inlet: true })]];
  for (const [re, t] of LINE) { const items = Object.values(buckets('transfer')).flat().filter(x => re.test(x)); assert.equal(items.length, 1, String(re)); assert.equal(keyOf('transfer', items[0]), kind(t), items[0]); } assert.equal(LINE.length + 1, Object.values(buckets('transfer')).flat().length);
  const walk = (kindOf, keys) => { const seen = new Set(), go = t => { const id = JSON.stringify(t); if (seen.has(id)) return; seen.add(id); assert.notEqual(feeds(t).street, 'backfeed', id); assert.equal(t.clash, false, id); for (const k of keys) { const n = { ...t }; flipTransfer(n, k); go(n); } }; go(makeTransfer(kindOf)); return seen.size; };
  assert.ok(walk('switch', ['utility', 'gen', 'pos:utility', 'pos:off', 'pos:generator']) >= 12); assert.ok(walk('interlock', ['utility', 'gen', 'main', 'inlet']) >= 12);
  const c = makeTransfer('cord', { gen: true, main: false, inlet: true }); assert.match(flipTransfer(c, 'main'), /out of step/); assert.equal(c.clash, true); says('transfer', 9600 / 240);
});
test('hazardous: the temperature codes decide, and a higher number is cooler', () => {
  const T = Object.fromEntries([...by('hazardous').content.reading_markdown.matchAll(/T(\d) = (\d+) °C/g)].map(m => [m[1], +m[2]])), v = by('hazardous').gate.validation_payload, key = re => v.accept[v.slot_labels.findIndex(l => re.test(l))][0];
  assert.deepEqual(T, { 1: 450, 2: 300, 3: 200, 4: 135, 6: 85 }); assert.equal(key(/marked T2/), T[2] < 230 ? 'Allowed' : 'Not allowed'); assert.equal(key(/marked T4/), T[4] < 230 ? 'Allowed' : 'Not allowed'); assert.ok(T[2] > 225 && T[3] < 225, 'the example');
});
test('pool: the gate follows from the numbers in the drawing', () => {
  const o = by('pools').gate.validation_payload.slot_options[0], judge = p => ((p.name === 'receptacle' && p.ft < 6) || (/switch/.test(p.name) && p.ft < 5) ? o[1] : p.gfci === false && (p.name === 'pump' || p.ft <= 20) ? o[2] : p.metal && !p.bonded && p.ft <= 5 ? o[3] : o[0]);
  gate('pools', POOL.map(judge)); assert.deepEqual(by('pools').gate.validation_payload.slot_labels, POOL.map(p => `At ${p.id}`)); for (const x of o) assert.equal(POOL.filter(p => judge(p) === x).length, 2, x);
  const art = figure('gate-pool'); for (const p of POOL) assert.ok(art.includes(`>${p.id}</text>`) && art.includes(p.name), p.id);
});
test('RV example, emergency generator, alarm current: the examples add up', () => {
  assert.equal(42 * 120 + 30 * 120, 8640); says('sites', '8,640', '3,600', 42 - 30); says('emergency', 60 + 90 + 200, '150 kW', 300 - 60 - 90); says('signaling', (24 / 4.7).toFixed(1), Math.round(24 / 0.47)); assert.ok(24 / 470 / (24 / 4700) > 9);
});
test('solar: the 120% rule, the breaker and the parts of the drawing', () => {
  const room = (bus, main) => bus * 1.2 - main; gate('solar', ['D', 'C', 'F', 'A', 30, room(225, 200), up(28 * 1.25), 'As far from the main breaker as possible'], 0); says('solar', room(200, 200), 24 * 1.25, room(200, 200) / 1.25);
  const words = figure('gate-solar'); assert.match(words, /F: a small part at the bottom of the panel/); assert.doesNotMatch(words, /inverter|modules|breaker at the bottom|DC/);
});
test('car charger: the margin is for the circuit, not for the house', () => {
  const house = (va, a) => (va + a * 240) / 240, wire = [['8 AWG', 50], ['6 AWG', 65], ['4 AWG', 85]].find(w => w[1] >= 48 * 1.25)[0], fits = [48, 30].map(a => house(21600, a) <= 125); assert.deepEqual(fits, [false, true]);
  gate('ev', [48 * 240, 48 * 1.25, wire, house(21600, 48), house(21600, 30), 'Only the lower setting', 50 * 0.8], 0); says('ev', '9,600', 50, house(16800, 40), '7,200', '24,000', house(16800, 30), 30 * 240 * 10 / 1000);
  assert.ok(30 * 240 >= 7200, 'the 2023 edition counts at least 7,200 VA, so the setting gives the same answer in both');
});
