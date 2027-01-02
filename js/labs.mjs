/* The labs: one for each lesson, on a board the learner wires. No DOM.
   A lab is {id, module, title, time, goal, setup(rand), steps, learned, real}.
   Steps are done in order:
     do     - test(ctx) looks at the board itself, so any wiring that works is accepted
     answer - a number with a unit; want(board) is the right value, work(board) shows how
     choice - options(board) and want(board)
   A lab can also be a row of stations: a step with board(rand) puts its own board on the bench,
   which stays until the next step that has one. at names a station so a link can open it, and
   use is said when the step is done.
   bench puts something else in place of a circuit: 'solder' is one solder joint (solder.mjs, board.joint), 'scope' an
   oscilloscope (scope.mjs, board.scope), 'house' one 120 V circuit (house.mjs, board.house) and 'supply' a power
   supply (supply.mjs, board.supply). 'split', 'path', 'three' and 'match' are the master electrician theory models
   (master.mjs, on the board under the same names), and so are 'lock', 'starter' and 'transfer' (equipment.mjs).
   'scale', 'scene', 'beam', 'machine', 'bar', 'job', 'bolt' and 'gauge' are the mechanical models (mech.mjs).
   'site', 'link', 'run' and 'system' are the security camera models (cctv.mjs). poe marks a lab above 24 V only because of
   Power over Ethernet, which gets a warning of its own. volts on such a board is the highest voltage in it.
   'walk' is a service job done step by step on a drawing (service.mjs); job names it, and its steps come from there.
   bread: true puts the parts on a breadboard (breadboard.mjs), and diagram is a figure to build from.
   ctx is {board, view, across(partId), measured}.

   Voltage rule: hands-on work stays at 24 V DC or below. Anything above that is theory: true,
   which shows the voltage warning, and has no real section. */
import { makeBoard, look, glow, partOf } from './board.mjs';
import { encodeOhms, formatOhms } from './circuit.mjs';
import { NO_PAD, SOUND, makeJoint, verdict } from './solder.mjs';
import { makeScope, matched, readable, rmsOf } from './scope.mjs';
import { SUPPLY, flows, makeHouse } from './house.mjs';
import { FAULTS, makeSupply, rippleOf, run } from './supply.mjs';
import { FAULT, LEG, SYSTEMS, dayOf, makeMatch, makePath, makeSplit, makeThree, needOf, smallest, splitFlows, voltsBetween } from './master.mjs';
import { CONTROL, LOCK, STARTER_FAULTS, STREET, feeds, lockVolts, makeLock, makeStarter, makeTransfer, motorRuns, proven } from './equipment.mjs';
import { FAULTS_CCTV, POE, SUPPLY_V, linkResult, makeLink, makeRun, makeSite, makeSystem, runView, siteView, thinnest } from './cctv.mjs';
import { JOBS, LB, SIZES, barView, badSize, brackets, clampOf, comma, fits, gearsOut, holdForce, makeBar, makeBeam, makeBolt, makeJob, makeMachine, makePart, makeScale, makeScene, ropePull, round, scaleReads, sceneFault, tipOf, weightOf } from './mech.mjs';
import { JOBS as SERVICE, makeWalk } from './service.mjs';
import { JOINED, compare, makeBread } from './breadboard.mjs';

const V = 9;
const pick = (list, rand) => list[Math.floor(rand() * list.length)];
const near = (x, want, tol = 0.03) => Math.abs(x - want) <= Math.abs(want) * tol;
const battery = { id: 'BAT1', type: 'battery', volts: V }, sw = { id: 'S1', type: 'switch' };
const R = (id, ohms, more) => ({ id, type: 'resistor', ohms, ...more });
const ohms = (b, id) => partOf(b, id).ohms;
const num = x => String(Number(x.toPrecision(3)));
const volts = (c, id) => c.board.meter.mode === 'volts' && c.across(id) && c.view.meter.kind === 'value' ? Math.abs(c.view.meter.value) : NaN;
const mA = c => (c.board.meter.mode === 'amps' && c.view.meter.kind === 'value' ? Math.abs(c.view.meter.value) : NaN);
const ohmsRead = (c, id) => (c.board.meter.mode === 'ohms' && c.across(id) && c.view.meter.kind === 'value' ? c.view.meter.value : NaN);
/** The number showing, if the dial is on mode and (when id is given) the probes are across that part. */
const reads = (c, mode, id) => (c.board.meter.mode === mode && (!id || c.across(id)) && c.view.meter.kind === 'value' ? c.view.meter.value : NaN);
/** Are the probes on these two places, either way round? A place is a terminal or a breadboard strip. */
const between = (c, a, b) => { const { net } = c.view, { red, black } = c.board.meter; return !!red && !!black && new Set([net[red], net[black]]).size === 2 && [net[a], net[b]].every(n => n === net[red] || n === net[black]); };
/** Does C1 charge through R1 and nothing else? Asked of the same board with C1 empty, so the order of the parts does not matter. */
const throughR1 = c => near(Math.abs(look({ ...c.board, charge: { C1: 0 }, meter: { ...c.board.meter, red: null, black: null } }).part.C1.amps), V / ohms(c.board, 'R1'), 0.01);
/** The breadboard holes the probes are in, and whether they are in one row on continuity: on the same half, or on both sides of the gap. */
const probes = c => [c.board.bread.probe.red || ' ', c.board.bread.probe.black || ' '];
const rowProbes = (c, sameHalf) => { const [r, k] = probes(c), row = /^[a-j]/; return c.board.meter.mode === 'cont' && row.test(r) && row.test(k) && r !== k && r.slice(1) === k.slice(1) && (r[0] <= 'e' === k[0] <= 'e') === sameHalf; };
const LAB_JOINTS = [['+', 'S2', 'R2'], ['S2', 'R1'], ['R1', 'Q1.base'], ['R2', 'D1.a'], ['D1.b', 'Q1.collector'], ['Q1.emitter', '-']];
const J = id => ({ id, type: 'joint' });
const freshJoint = () => ({ ...makeBoard({ parts: [] }), joint: makeJoint() });
export const WAVES = [[4, 5], [6, 8], [8, 4], [12, 10], [16, 20], [6, 20], [12, 5]];      // peak in volts, period in milliseconds
const scopeBoard = rand => ({ ...makeBoard({ parts: [] }), scope: makeScope(...pick(WAVES, rand)) });
const houseBoard = over => ({ ...makeBoard({ parts: [] }), volts: SUPPLY, house: { ...makeHouse(), ...over } });
const supplyBoard = over => ({ ...makeBoard({ parts: [] }), volts: SUPPLY, supply: makeSupply(over) });
/* The master electrician models. volts is the highest voltage in the picture. */
const threeBoard = (system, high) => ({ ...makeBoard({ parts: [] }), volts: Math.max(...['AB', 'BC', 'AC'].map(p => voltsBetween(makeThree(system), p[0], p[1]))), three: makeThree(system, high) });
const matchBoard = (cont, other, over) => ({ ...makeBoard({ parts: [] }), volts: 2 * LEG, match: makeMatch(cont, other, over) });
const splitBoard = over => ({ ...makeBoard({ parts: [] }), volts: 2 * LEG, split: makeSplit(over) });
const pathBoard = over => ({ ...makeBoard({ parts: [] }), volts: FAULT.volts, path: makePath(over) });
const lockBoard = over => ({ ...makeBoard({ parts: [] }), volts: LOCK.stored, lock: makeLock(over) });
const starterBoard = fault => ({ ...makeBoard({ parts: [] }), volts: CONTROL.line, starter: makeStarter(fault) });
const transferBoard = (kind, over) => ({ ...makeBoard({ parts: [] }), volts: STREET, transfer: makeTransfer(kind, over) });
const brokenStarter = (list, text, hint, use) => ({ kind: 'choice', text, hint, use, options: () => Object.values(STARTER_FAULTS), want: b => STARTER_FAULTS[b.starter.fault], board: rand => starterBoard(pick(list, rand)) });
const siteBoard = over => ({ ...makeBoard({ parts: [] }), site: makeSite(over) });
const linkBoard = over => ({ ...makeBoard({ parts: [] }), volts: POE.high, link: makeLink(over) });
const runBoard = over => ({ ...makeBoard({ parts: [] }), volts: SUPPLY_V, run: makeRun(over) });
/* The mechanical benches: one model under its own name, and no circuit. */
const mechBoard = (name, model) => ({ ...makeBoard({ parts: [] }), [name]: model });
const rightScene = c => c.board.scene.checked && !sceneFault(c.board.scene);
const jobStep = (job, hint, use) => ({ kind: 'do', text: JOBS[job].words, board: () => mechBoard('job', makeJob(job)), hint, test: c => c.board.job.job === job && fits(c.board.job), use });
const VERDICTS = ['Accept', ...Object.values(SIZES).map(([name]) => `Reject: ${name.toLowerCase()}`)];
const verdictOn = p => { const bad = badSize(p); return bad ? `Reject: ${SIZES[bad][0].toLowerCase()}` : 'Accept'; };
const systemBoard = (fault, over) => ({ ...makeBoard({ parts: [] }), volts: SUPPLY_V, system: makeSystem(fault, over) });
const brokenSystem = (list, text, hint, use) => ({ kind: 'choice', text, hint, use, options: () => Object.values(FAULTS_CCTV), want: b => FAULTS_CCTV[b.system.fault], board: rand => systemBoard(pick(list, rand), { extra: pick([3.5, 4, 4.5], rand) }) });
const systemNames = Object.values(SYSTEMS).map(s => s.name);
const between3 = (c, neutral) => { const { one, two } = c.board.three; return !!one && !!two && [one, two].includes('N') === neutral; };
const tripBy = (c, what, when) => !!c.board.house.tripped?.by.some(b => b.what === what && (!when || b.when === when));
const failed = list => ({ kind: 'choice', options: () => Object.values(FAULTS), want: b => FAULTS[b.supply.fault], board: rand => supplyBoard({ farads: 2200e-6, fault: pick(list, rand) }) });
/** Does the meter beep across a part that should not? */
const bridged = (c, id) => c.board.meter.mode === 'cont' && c.view.net[`${id}.a`] === c.view.net[`${id}.b`] && [c.board.meter.red, c.board.meter.black].sort().join() === `${id}.a,${id}.b`;
/** Is one leg of a part free, so that nothing is beside it? */
const alone = (c, id) => ['a', 'b'].some(side => !c.board.wires.some(w => w.a === `${id}.${side}` || w.b === `${id}.${side}`));
/** A loop with the load's return wire missing, for the meter to bridge. */
const gap = load => makeBoard({ parts: [battery, sw, load], wires: ['BAT1.a S1.a', `S1.b ${load.id}.a`] });
const mainsBoard = closed => makeBoard({ parts: [{ id: 'OUT1', type: 'outlet', volts: 120 }, sw, { id: 'L1', type: 'lamp', ohms: 240, watts: 60 }], closed, wires: ['OUT1.a S1.a', 'S1.b L1.a', 'L1.b OUT1.b'] });
const flipped = (board, closed) => { const b = { ...board, closed }; return { b, view: look(b) }; };
const litWhen = (board, closed) => { const { b, view } = flipped(board, closed); return glow(b, view, 'L1') > 0.8; };
const batteryOff = b => ['BAT1.a', 'BAT1.b'].some(t => !b.wires.some(w => w.a === t || w.b === t));

/* A service job as a lab: one 'do' step for each step of the job, then a few questions with the finished job on the bench. */
const walkBoard = (job, at = 0, more) => ({ ...makeBoard({ parts: [] }), walk: { ...makeWalk(job), at }, ...more });
const walkLab = ({ job, ask, ...lab }) => ({ ...lab, job, bench: 'walk', steps: [
  ...SERVICE[job].steps.map((x, i) => ({ kind: 'do', text: x.ask, hint: x.hint, use: x.words, test: c => c.board.walk.at > i, ...(i ? {} : { board: () => walkBoard(job) }) })),
  ...ask.map(q => (q.make ? { ...q, board: rand => walkBoard(job, SERVICE[job].steps.length, q.make(rand)) } : q))] });
const choose = (text, options, right, hint, use) => ({ kind: 'choice', text, options: () => options, want: () => options[right], hint, use });

/* What the real build needs is kept to a 9 V battery and parts that stay under a quarter watt. */
export const REAL_CARE = 'Use one 9 V battery and nothing stronger. Take off rings and metal watchbands. Connect the battery last and disconnect it first. If anything gets hot or smells, disconnect the battery at once. Keep a loose 9 V battery away from coins and keys, because they can short it.';

export const LABS = [
  {
    id: 'light-a-lamp', module: 'volta.ee.basics', title: 'Light a lamp', time: 5,
    goal: 'Build a complete loop, then break it and see where the voltage goes.',
    setup: () => makeBoard({ parts: [battery, sw, { id: 'L1', type: 'lamp', ohms: 150, watts: V * V / 150 }] }),
    steps: [
      { kind: 'do', text: 'Wire the battery, switch and lamp into one loop so that the switch controls the lamp. Then close the switch.',
        hint: 'You need three wires: battery plus to one side of the switch, the other side of the switch to the lamp, and the lamp back to battery minus.',
        test: c => c.board.closed && litWhen(c.board, true) && !litWhen(c.board, false) },
      { kind: 'do', text: 'Leave the switch closed. Set the meter to volts and put a probe on each side of the lamp.',
        hint: 'Pick Red probe and tap one side of L1, then Black probe and tap the other side.', test: c => volts(c, 'L1') > 8 },
      { kind: 'do', text: 'Now open the switch and measure across the switch itself.',
        hint: 'Move both probes to S1, one on each side. The lamp should be dark.', test: c => !c.board.closed && litWhen(c.board, true) && volts(c, 'S1') > 8 },
      { kind: 'choice', text: 'The switch is open and the lamp is dark. What voltage is across the lamp now? Measure it if you are not sure.',
        options: () => ['0 V', '4.5 V', '9 V'], want: () => '0 V', hint: 'No current flows, so the lamp has nothing to push. Put the probes on L1 and look.' },
    ],
    learned: 'With the loop closed, the lamp takes the full 9 V. Break the loop and the current stops everywhere, and the whole 9 V appears across the gap. That is why a dark lamp does not prove a circuit is dead.',
    real: { need: ['9 V battery and clip', 'Switch', 'LED and a 470 Ω resistor in series, in place of the lamp', 'Breadboard and jumper wires', 'Multimeter'],
      steps: ['Build the same loop: battery plus, switch, resistor, LED, battery minus. The LED\'s long leg faces battery plus.', 'Measure across the LED and resistor together with the switch closed, then across the open switch.'],
      note: 'An open LED blocks current, so with the switch open your meter may read a little under 9 V across it.' },
  },
  {
    id: 'prove-it-dead', module: 'volta.ee.safety', title: 'Prove it dead', time: 6,
    goal: 'Make a circuit safe to touch, and prove it with a meter you have checked.',
    setup: () => makeBoard({ parts: [battery, sw, { id: 'C1', type: 'capacitor', farads: 1e-3 }, R('R1', 4700)], closed: true, charge: { C1: V },
      wires: ['BAT1.a S1.a', 'S1.b C1.a', 'C1.a R1.a', 'R1.b C1.b', 'C1.b BAT1.b'] }),
    steps: [
      { kind: 'do', text: 'This circuit is running, and C1 is charged. First prove your meter works: measure volts across the battery.',
        hint: 'Set the meter to volts and put the probes on BAT1, one on each side. You should see about 9 V.', test: c => volts(c, 'BAT1') > 8.5 },
      { kind: 'do', text: 'Open the switch and disconnect the battery by removing one of its wires.',
        hint: 'Tap Open switch. Then choose Wire and tap a wire that touches BAT1, or use the wire list.', test: c => !c.board.closed && batteryOff(c.board) },
      { kind: 'do', text: 'The battery is off, but is the circuit dead? Measure across C1 and wait until it reads below 0.5 V.',
        hint: 'Probes on both sides of C1. R1 is draining the charge, so the reading falls by itself. It takes about 15 seconds.',
        test: c => batteryOff(c.board) && volts(c, 'C1') < 0.5 },
      { kind: 'do', text: 'A low reading could also mean a broken meter. Prove the meter again on the battery.',
        hint: 'The battery is out of the circuit but still has 9 V across it. Leave its wire off.', test: c => batteryOff(c.board) && volts(c, 'BAT1') > 8.5 },
      { kind: 'do', text: 'The circuit is proven dead, so ohms is safe to use. Measure the resistance of R1.',
        hint: 'Set the meter to ohms, then put the probes on both sides of R1.', test: c => batteryOff(c.board) && near(ohmsRead(c, 'R1'), 4700) },
    ],
    learned: 'Known source, circuit, known source: checking the meter before and after means a zero really is a zero. The capacitor held its charge after the battery was gone, so switching off was not enough.',
    real: { need: ['9 V battery and clip', '1000 µF capacitor rated 16 V or more', '4.7 kΩ resistor', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Build the circuit with the battery disconnected. The capacitor\'s striped side goes to battery minus.', 'Connect the battery, then run the same five steps.'],
      note: 'A capacitor in backward can burst, so check the stripe twice. Let the resistor drain it. Never short a capacitor with a tool. Do this only with the small part listed here, never with one from a camera, power supply or appliance.' },
  },
  {
    id: 'hidden-resistor', module: 'volta.ee.ohms-law', title: 'Find the hidden resistor', time: 8, modes: ['volts', 'amps'],
    goal: 'Work out an unknown resistance from one voltage and one current.',
    setup: rand => makeBoard({ parts: [battery, sw, R('RX', pick([470, 560, 680, 1000, 1500, 2200], rand), { hidden: true })] }),
    steps: [
      { kind: 'do', text: 'RX has no markings, and the ohms setting on this meter is broken. Build a loop with the battery, switch and RX, close it, and measure the voltage across RX.',
        hint: 'Battery plus to switch, switch to RX, RX back to battery minus. Then probes on both sides of RX, on volts.', test: c => volts(c, 'RX') > 8 && Math.abs(c.view.part.RX.amps) > 1e-3 },
      { kind: 'do', text: 'Now measure the current through RX. The meter has to become part of the loop.',
        hint: 'Move the probes away, open the switch and remove one wire. Set the meter to mA, put one probe on each end of the gap, and close the switch.', test: c => near(mA(c), Math.abs(c.view.part.RX.amps) * 1000) && mA(c) > 1 },
      { kind: 'answer', text: 'Use your two readings to work out the resistance of RX.', unit: 'Ω', tol: 0.03, want: b => ohms(b, 'RX'), hint: 'R = V ÷ I, with the current in amps. 5 mA is 0.005 A.',
        work: b => `R = V ÷ I = 9 V ÷ ${num(V / ohms(b, 'RX'))} A = ${ohms(b, 'RX')} Ω` },
      { kind: 'answer', text: 'How much power does RX turn into heat?', unit: 'mW', tol: 0.04, want: b => V * V / ohms(b, 'RX') * 1000, hint: 'P = V × I. Volts times milliamps gives milliwatts.',
        work: b => `P = V × I = 9 V × ${num(V / ohms(b, 'RX') * 1000)} mA = ${num(V * V / ohms(b, 'RX') * 1000)} mW` },
    ],
    learned: 'Two measurements and one division gave you a value you could not see. The power tells you whether the part can take it: common small resistors are rated for 250 mW.',
    real: { need: ['9 V battery and clip', 'A few resistors from 470 Ω to 2.2 kΩ', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Have someone pick a resistor and cover its bands with tape.', 'Measure its voltage and current as you did here, work out the value, then peel the tape and check.'],
      note: 'Do not go below 470 Ω at 9 V, or a small resistor can overheat. Move the red lead back to the volts jack straight after the current reading.' },
  },
  {
    id: 'light-an-led', module: 'volta.ee.components', title: 'Light an LED safely', time: 8,
    goal: 'Choose the right resistor for an LED, and see what its direction does.',
    setup: () => makeBoard({ parts: [battery, sw, { id: 'D1', type: 'led' }, R('R1', 100), R('R2', 470), R('R3', 10000)] }),
    steps: [
      { kind: 'answer', text: 'The LED takes about 2 V, and you want about 15 mA through it. What resistance should share the loop with it?', unit: 'Ω', tol: 0.05, want: () => 7 / 0.015,
        hint: 'The resistor gets what the LED does not use: 9 − 2 = 7 V. Then R = V ÷ I.', work: () => 'R = (9 V − 2 V) ÷ 0.015 A = 467 Ω. The nearest one here is R2, 470 Ω.' },
      { kind: 'do', text: 'Pick the closest resistor and build the loop: battery, switch, resistor, LED. Close the switch and get between 10 and 20 mA through the LED.',
        hint: 'Use R2. The LED\'s arrow must point from battery plus toward battery minus, so its anode faces plus.', test: c => c.view.part.D1.amps > 0.01 && c.view.part.D1.amps < 0.02 },
      { kind: 'do', text: 'Measure the voltage across the resistor you used.', hint: 'Probes on both sides of R2, on volts. Expect about 7 V.', test: c => near(volts(c, 'R2'), 7, 0.05) && c.view.part.D1.amps > 0.01 },
      { kind: 'do', text: 'Open the switch, turn the LED around by swapping its two wires, and close the switch again.',
        hint: 'Remove both wires on D1. Whatever went to the anode now goes to the cathode, and the other way around.', test: c => c.board.closed && !partOf(c.board, 'D1').fault && c.view.part.D1.volts < -5 },
      { kind: 'choice', text: 'The LED is backward and the switch is closed. What is happening?', options: () => ['Current flows, but the LED stays dark', 'No current flows', 'The battery is shorted'], want: () => 'No current flows',
        hint: 'Measure the voltage across R2. No current through a resistor means no voltage across it.' },
    ],
    learned: 'The resistor sets the current, and the LED only decides the direction. With the 100 Ω part it would have had about 65 mA and burned out. If you want to see that, try it here, not on a real LED.',
    real: { need: ['9 V battery and clip', 'Red LED', '470 Ω and 10 kΩ resistors', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Build the loop with the 470 Ω resistor. The LED\'s long leg faces battery plus.', 'Measure the voltage across the resistor and across the LED. They should add up to the battery voltage.', 'Swap in the 10 kΩ resistor and see how dim the LED gets.'],
      note: 'Leave out the 100 Ω test, and never connect an LED straight to a battery. Do not leave the LED backward: 9 V is more than many LEDs are rated to block.' },
  },
  {
    id: 'series-and-parallel', module: 'volta.ee.series-parallel', title: 'Share the voltage, split the current', time: 10,
    goal: 'Predict two circuits on paper, then build both and check yourself.',
    setup: rand => { const [a, b] = pick([[1000, 2200], [680, 1500], [1000, 1500], [2200, 3300]], rand); return makeBoard({ parts: [battery, sw, R('R1', a), R('R2', b)] }); },
    steps: [
      { kind: 'answer', text: 'Predict first. If R1 and R2 are in series across the 9 V battery, what is the voltage across R2?', unit: 'V', tol: 0.03, want: b => V * ohms(b, 'R2') / (ohms(b, 'R1') + ohms(b, 'R2')),
        hint: 'Find the current from the total resistance, then multiply it by R2.', work: b => { const a = ohms(b, 'R1'), c = ohms(b, 'R2'); return `I = 9 V ÷ (${a} + ${c}) Ω = ${num(9000 / (a + c))} mA, and V = I × ${c} Ω = ${num(V * c / (a + c))} V`; } },
      { kind: 'do', text: 'Build it in series with the switch, close it, and measure across R2.', hint: 'One path: battery plus, S1, R1, R2, battery minus. Probes on both sides of R2.',
        test: c => near(volts(c, 'R2'), V * ohms(c.board, 'R2') / (ohms(c.board, 'R1') + ohms(c.board, 'R2'))) },
      { kind: 'answer', text: 'Now predict the other circuit. If R1 and R2 are in parallel across the battery, what total current leaves the battery?', unit: 'mA', tol: 0.03, want: b => V / ohms(b, 'R1') * 1000 + V / ohms(b, 'R2') * 1000,
        hint: 'Each resistor gets the full 9 V. Work out both currents and add them.', work: b => { const a = ohms(b, 'R1'), c = ohms(b, 'R2'); return `9 V ÷ ${a} Ω = ${num(9000 / a)} mA, 9 V ÷ ${c} Ω = ${num(9000 / c)} mA, total ${num(9000 / a + 9000 / c)} mA`; } },
      { kind: 'do', text: 'Rewire it in parallel and measure the total current.', hint: 'Join the left sides of R1 and R2 together, and the right sides together. The meter, on mA, goes in the one path that carries everything, such as between the switch and the resistors.',
        test: c => near(mA(c), V / ohms(c.board, 'R1') * 1000 + V / ohms(c.board, 'R2') * 1000) },
    ],
    learned: 'In series the current is shared by everything and the voltage divides, with the bigger resistor taking more. In parallel the voltage is the same on both and the currents add, with the smaller resistor taking more.',
    real: { need: ['9 V battery and clip', 'Two resistors, 680 Ω or more', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Measure both resistors and the battery first, and predict from those real values.', 'Build the series circuit, then the parallel one, and compare.'],
      note: 'Expect small differences. Most resistors are only within 5% of their marking, and a used 9 V battery reads lower.' },
  },
  {
    id: 'odd-one-out', module: 'volta.ee.color-code', title: 'Find the resistor that lies', time: 8, modes: ['ohms'],
    goal: 'Read four resistors by their bands, then catch the one that is out of tolerance.',
    setup: rand => {
      const values = [220, 330, 470, 680, 1000, 1500, 2200, 4700, 10000, 47000], bad = Math.floor(rand() * 4), parts = [];
      for (let i = 0; i < 4; i++) {
        const [n] = values.splice(Math.floor(rand() * values.length), 1);
        const off = i === bad ? pick([0.82, 0.86, 1.14, 1.19], rand) : 1 + (rand() - 0.5) * 0.06;
        parts.push(R(`R${i + 1}`, n, { actual: Number((n * off).toPrecision(3)), bands: encodeOhms(n), hidden: true }));
      }
      return makeBoard({ parts });
    },
    steps: [
      ...[1, 2].map(i => ({ kind: 'answer', text: `Read the bands on R${i}. What value do they give?`, unit: 'Ω', tol: 0.001, want: b => ohms(b, `R${i}`), hint: 'Two digits, then how many zeros to add. The gold band is the tolerance, ±5%.',
        work: b => `${partOf(b, `R${i}`).bands.join(', ')}: ${formatOhms(ohms(b, `R${i}`))} ±5%` })),
      { kind: 'do', text: 'Read the other two the same way. Then measure all four and note each reading.', hint: 'The parts are loose, so there is nothing to switch off. Put the probes on both sides of each resistor in turn.',
        test: c => ['R1', 'R2', 'R3', 'R4'].every(id => c.measured.has(id)) },
      { kind: 'choice', text: 'One of them is more than 5% away from its bands. Which?', options: () => ['R1', 'R2', 'R3', 'R4'], want: b => b.parts.find(p => Math.abs(p.actual / p.ohms - 1) > 0.05).id,
        hint: 'For each one, 5% of the band value is the most it may be off. A 1000 Ω part must read 950 to 1050 Ω.' },
    ],
    learned: 'The bands tell you what a resistor should be. Only the meter tells you what it is. A part that has overheated often drifts like this without looking damaged.',
    real: { need: ['A handful of mixed resistors', 'Multimeter'], steps: ['Read each one by its bands and write the value down.', 'Measure it loose, out of any circuit, and check that it is within its tolerance.'],
      note: 'Hold only one lead with your fingers. Your body is a resistor too, and it can pull down readings of large values.' },
  },
  {
    id: 'three-measurements', module: 'volta.ee.multimeter', title: 'Three measurements, one circuit', time: 8,
    goal: 'Take voltage, current and resistance in the same circuit, each with the right connection.',
    setup: rand => makeBoard({ parts: [battery, sw, R('R1', pick([470, 680, 1000, 1800], rand))], wires: ['BAT1.a S1.a', 'S1.b R1.a', 'R1.b BAT1.b'], closed: true }),
    steps: [
      { kind: 'do', text: 'Voltage: across the part, power on. Measure the volts across R1.', hint: 'Set the dial to volts and put the probes on both sides of R1.', test: c => volts(c, 'R1') > 8 },
      { kind: 'do', text: 'Current: in the path, power on. Move the probes off, break the loop, and put the meter in the gap.',
        hint: 'Choose Clear probes, open the switch and remove one wire. Set the dial to mA, put a probe on each terminal the wire joined, then close the switch.', test: c => near(mA(c), V / ohms(c.board, 'R1') * 1000) && Math.abs(c.view.part.R1.amps) > 1e-3 },
      { kind: 'answer', text: 'What current did you read?', unit: 'mA', tol: 0.03, want: b => V / ohms(b, 'R1') * 1000, hint: 'Look at the meter display while the switch is closed.', work: b => `9 V ÷ ${ohms(b, 'R1')} Ω = ${num(9000 / ohms(b, 'R1'))} mA` },
      { kind: 'do', text: 'Put things back: take the meter off mA and rejoin the loop with a wire, so that current flows again without the meter.', hint: 'Turn the dial to volts first. That is the habit that saves meter fuses. Then add back the wire you removed.',
        test: c => c.board.meter.mode !== 'amps' && c.board.closed && Math.abs(c.view.part.R1.amps) > 1e-3 },
      { kind: 'do', text: 'Resistance: across the part, power off. Make the circuit safe and measure the ohms of R1.', hint: 'Open the switch, set the dial to ohms and put the probes on both sides of R1.', test: c => !c.board.closed && near(ohmsRead(c, 'R1'), ohms(c.board, 'R1')) },
    ],
    learned: 'Volts and ohms go across a part, and mA goes in the path. Ohms needs the power off. If you want to see why mA never goes across a battery, try it here: the meter fuse is free.',
    real: { need: ['9 V battery and clip', 'Resistor of 470 Ω or more', 'Switch, breadboard, jumper wires', 'Multimeter'], steps: ['Take the same three measurements in the same order.', 'Check them against each other: volts divided by amps should give the ohms.'],
      note: 'For current, use the jack and range marked mA. Never put the probes across the battery on that setting. For the ohms reading, disconnect the battery as well as opening the switch.' },
  },
  {
    id: 'find-and-fix', module: 'volta.ee.fault-finding', title: 'Find it, fix it, prove it', time: 10, repair: true,
    goal: 'Track down a hidden fault by measuring, replace the failed part, and prove the repair.',
    setup: rand => {
      const b = makeBoard({ parts: [battery, { id: 'F1', type: 'fuse' }, sw, R('R1', 390), { id: 'L1', type: 'lamp', ohms: 560, watts: (V / 950) ** 2 * 560 }], closed: true,
        wires: ['BAT1.a F1.a', 'F1.b S1.a', 'S1.b R1.a', 'R1.b L1.a', 'L1.b BAT1.b'] });
      const [id, how] = pick([['F1', 'open'], ['R1', 'open'], ['L1', 'open'], ['L1', 'short'], ['R1', 'value'], ['S1', 'open'], ['wire', 'open']], rand);
      if (id === 'wire') pick(b.wires, rand).broken = true;
      else if (how === 'value') partOf(b, id).actual = 3300;
      else partOf(b, id).fault = how;
      b.secret = id;
      return b;
    },
    steps: [
      { kind: 'choice', text: 'The switch is closed, but the lamp is dark or much too dim. When healthy, R1 is 390 Ω and L1 is 560 Ω. Measure until you know what failed.',
        options: () => ['F1', 'S1', 'R1', 'L1', 'A wire'], want: b => (b.secret === 'wire' ? 'A wire' : b.secret),
        hint: 'A healthy loop has about 3.7 V across R1, 5.3 V across L1, and almost 0 V across the fuse, the closed switch and each wire. An open part takes the full 9 V. To tell an open part from a shorted one, open the switch and check with ohms.' },
      { kind: 'do', text: 'Open the switch and put in a new part. If it was a wire, remove it and add a new one.', hint: 'The Replace buttons are under Parts. Wires are removed by tapping them with Wire selected, or from the wire list.',
        test: c => !c.board.closed && litWhen(c.board, true) },
      { kind: 'do', text: 'Prove the repair: close the switch and check that the lamp has its normal 5.3 V.', hint: 'Probes on both sides of L1, on volts, with the switch closed.', test: c => c.board.closed && near(volts(c, 'L1'), V * 560 / 950) },
    ],
    learned: 'You knew what each part should read before you looked, so the wrong one stood out. A repair is finished only when the circuit measures right again, not when the new part goes in.',
    real: { need: ['9 V battery and clip', '470 Ω and 1 kΩ resistors, LED, switch', 'A 100 kΩ resistor and a jumper wire you have cut inside its insulation, as faults', 'Breadboard and multimeter'],
      steps: ['Build battery, switch, 1 kΩ, 470 Ω and LED in one loop. Measure and write down the healthy voltage across each part.', 'With the battery disconnected, have someone swap in one of the faulty parts while you look away.', 'Find it with the meter, fix it, and measure again.'],
      note: 'Hide only faults that stop or reduce the current. Do not hide a short across the battery.' },
  },
  {
    id: 'inside-the-breadboard', module: 'volta.build.breadboard', title: 'Inside the breadboard', time: 8, bread: true, modes: ['cont', 'volts', 'amps', 'ohms'],
    goal: 'Use the meter to find out which holes are joined, then find and fix a wiring mistake.',
    steps: [
      { kind: 'do', text: 'The meter is on continuity. Put the two probes in two different holes of the same row, both on the same side of the center gap. Look for the beep.', board: () => makeBread({ parts: [] }),
        hint: 'Pick up the red probe and tap a5, then tap d5 for the black one. Any two holes from a to e in one row will do.', test: c => rowProbes(c, true) && c.view.meter.beep === true, use: 'One metal strip joins the five holes on each side of a row.' },
      { kind: 'do', text: 'Stay in one row, but put one probe on each side of the center gap.', hint: 'Try e5 and f5. OL means there is no path between them.', test: c => rowProbes(c, false) && c.view.meter.kind === 'open', use: 'The two halves of a row are separate.' },
      { kind: 'do', text: 'Now test the + rail. Put the probes in two of its holes, at least ten rows apart.', hint: 'Try +1 and +14.',
        test: c => { const [r, k] = probes(c); return c.board.meter.mode === 'cont' && r[0] === '+' && k[0] === '+' && Math.abs(r.slice(1) - k.slice(1)) >= 10; }, use: 'A rail is joined along its whole length on this board. Some long boards split it halfway.' },
      { kind: 'choice', text: 'Here is a new board. The battery pack is on, and the LED should be lit, but it is dark. Follow the path from the + rail. What is wrong?',
        board: rand => { const r = pick([3, 4], rand); return makeBread({ parts: [R('R1', 470), { id: 'D1', type: 'led' }], closed: true, legs: { 'R1.a': `c${r}`, 'R1.b': `c${r + 4}`, 'D1.a': `d${r + 4}`, 'D1.b': `e${r + 4}` }, jumpers: [`+1 a${r}`, `a${r + 4} -10`] }); },
        options: () => ['A jumper goes to the wrong rail', 'Both legs of D1 are in the same row', 'D1 is in backward', 'R1 is on both sides of the gap'], want: () => 'Both legs of D1 are in the same row', hint: 'Name the strip that each leg is in. A part whose legs share a strip has no voltage across it.' },
      { kind: 'do', text: 'Fix it so that the LED lights. Turn the pack off while you work, then on again.', hint: 'Under "On the board", take out D1 and the jumper to the − rail. Put D1\'s anode back in the row where R1 ends and its cathode in an empty row. Then run a jumper from that new row to the − rail.',
        test: c => c.board.closed && c.view.part.D1.amps > 0.01 && Math.abs(Math.abs(c.view.part.R1.amps) - c.view.part.D1.amps) < 1e-4 },
    ],
    learned: 'Half a row is one strip, the gap separates the halves, and a rail is one long strip. A part works only when it bridges two strips. When a circuit is dark, name the strips along the path and the mistake shows itself.',
    real: { need: ['Breadboard and jumper wires', 'Multimeter', '9 V battery and clip', 'LED and a 470 Ω resistor'],
      steps: ['With no battery, push a short jumper wire into each of two holes and touch the probes to the bare ends. Test one row, both sides of the gap, and both ends of each rail.', 'Note whether your board\'s rails are split halfway.', 'Build the working LED circuit. Connect the battery last.'],
      note: 'Do not push meter probes into the holes. They are thicker than a part\'s leg and can spread the strips.' },
  },
  {
    id: 'fill-and-drain', module: 'volta.build.capacitor', title: 'Fill and drain a capacitor', time: 8, modes: ['volts', 'amps', 'ohms'],
    goal: 'Predict how fast a capacitor charges, watch it happen, and drain it safely.',
    setup: rand => { const [r, f] = pick([[10000, 470e-6], [22000, 220e-6], [15000, 330e-6]], rand); return makeBoard({ parts: [battery, sw, R('R1', r), { id: 'C1', type: 'capacitor', farads: f }, R('R2', 1000)] }); },
    steps: [
      { kind: 'answer', text: 'Predict first. C1 will charge through R1. What is the time constant?', unit: 's', tol: 0.03, want: b => ohms(b, 'R1') * partOf(b, 'C1').farads, hint: 'Multiply ohms by farads. 100 µF is 0.0001 F.',
        work: b => `${formatOhms(ohms(b, 'R1'))} × ${num(partOf(b, 'C1').farads * 1e6)} µF = ${num(ohms(b, 'R1') * partOf(b, 'C1').farads)} s` },
      { kind: 'do', text: 'Build one loop: battery, switch, R1, C1. Put the meter across C1 on volts. Close the switch and watch it pass 5.7 V, which is 63% of 9 V.', hint: 'C1\'s + side faces battery plus. Leave R2 out for now. If you wait one time constant, you should be close to 5.7 V.', test: c => c.board.closed && throughR1(c) && volts(c, 'C1') > 5.65 },
      { kind: 'do', text: 'Leave the switch closed and move the meter to R1. Wait until R1 has less than 0.3 V.', hint: 'Both probes on R1. As C1 fills, less voltage is left for R1, so less current flows. It takes a few time constants.', test: c => c.board.closed && throughR1(c) && volts(c, 'R1') < 0.3 && c.board.charge.C1 > 8.5,
        use: 'Almost no voltage across R1 means almost no current. The capacitor is full.' },
      { kind: 'do', text: 'Open the switch and measure C1 again. Is it empty?', hint: 'Both probes on C1, with the switch open.', test: c => !c.board.closed && volts(c, 'C1') > 7, use: 'The supply is off, and the voltage is still there. That is why you measure before you touch.' },
      { kind: 'do', text: 'Drain it. Wire R2 across C1 and watch the voltage fall below 0.5 V.', hint: 'One wire from each side of R2 to each side of C1. Keep the switch open and the meter on C1.', test: c => !c.board.closed && volts(c, 'C1') < 0.5 && c.across('R2') },
      { kind: 'choice', text: 'It drained much faster than it charged. Why?', options: () => ['Draining is always faster', 'R2 is much smaller than R1', 'The switch was open'], want: () => 'R2 is much smaller than R1', hint: 'Work out the time constant again, with R2 in place of R1.' },
    ],
    learned: 'The voltage climbed smoothly and never jumped. The resistor and the capacitor together set the pace, and once the capacitor was full the current stopped. It kept its charge with the switch open until a resistor drained it.',
    real: { need: ['9 V battery and clip', '470 µF capacitor rated 16 V or more', '10 kΩ and 1 kΩ resistors', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Build the loop with the battery disconnected. The capacitor\'s striped side goes to battery minus.', 'Connect the battery, close the switch, and time how long the capacitor takes to reach 63% of your battery\'s voltage.', 'Open the switch, then drain the capacitor through the 1 kΩ resistor until the meter reads almost 0 V.'],
      note: 'A capacitor in backward can burst, so check the stripe twice. Capacitors are often 20% off their marking, so expect your time to differ. Use only this small part, never one from a camera, power supply or appliance.' },
  },
  {
    id: 'two-leds', module: 'volta.build.diodes-leds', title: 'Two LEDs, one resistor', time: 8, modes: ['volts', 'amps', 'ohms'],
    goal: 'Work out the resistor for two LEDs in series, build it, and see what changes with one.',
    setup: () => makeBoard({ parts: [battery, sw, { id: 'D1', type: 'led', vf: 2 }, { id: 'D2', type: 'led', vf: 2 }, R('R1', 330), R('R2', 560), R('R3', 4700)] }),
    steps: [
      { kind: 'answer', text: 'D1 and D2 will be in series on the 9 V battery. Each has a forward voltage of 2 V. How much voltage is left for the resistor?', unit: 'V', tol: 0.01, want: () => V - 4, hint: 'In series, the forward voltages add. Take both away from the supply.', work: () => '9 V − 2 V − 2 V = 5 V' },
      { kind: 'answer', text: 'You want 9 mA. What resistance does that take?', unit: 'Ω', tol: 0.02, want: () => 5 / 0.009, hint: 'Divide the resistor\'s voltage by the current in amps. 9 mA is 0.009 A.', work: () => '5 V ÷ 0.009 A = 556 Ω. The next larger one here is R2, 560 Ω.' },
      { kind: 'do', text: 'Build it with the next larger resistor: battery, switch, R2, D1, D2. Close the switch.', hint: 'One path. Both LEDs point from battery plus toward battery minus, so each anode faces plus.', test: c => ['D1', 'D2', 'R2'].every(id => near(c.view.part[id].amps * (id === 'R2' ? Math.sign(c.view.part.R2.amps) : 1), 8.9e-3, 0.05)) },
      { kind: 'do', text: 'Measure the voltage across R2.', hint: 'Meter on volts, with a probe on each side of R2. Expect about 5 V.', test: c => near(volts(c, 'R2'), 5, 0.04) && c.view.part.D1.amps > 0.008 && c.view.part.D2.amps > 0.008 },
      { kind: 'do', text: 'Open the switch and take the probes off. Then take D2 out of the path, so that D1 and R2 have the battery to themselves, and measure the current.', hint: 'Remove the wires on D2, and put the meter, on mA, where D2 was. Then close the switch.', test: c => near(mA(c), 12.4, 0.04) && c.view.part.D1.amps > 0.011 && Math.abs(c.view.part.D2.amps) < 1e-6 },
      { kind: 'choice', text: 'The current went up. Why?', options: () => ['D1 has less resistance on its own', 'The battery gives more voltage to one LED', 'More voltage is left for R2'], want: () => 'More voltage is left for R2', hint: 'Work out the voltage left for R2 again, with only one LED taking its share.' },
    ],
    learned: 'Each LED takes its forward voltage first, and the resistor gets the rest. That remainder, divided by the resistance, is the current. So a resistor that suits two LEDs gives a single one more current.',
    real: { need: ['9 V battery and clip', 'Two red LEDs', '560 Ω resistor', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Build the series circuit. Each LED\'s long leg faces battery plus.', 'Measure the voltage across each LED and across the resistor. Together they should match the battery.', 'Take out one LED, close the gap with a jumper wire, and measure again.'],
      note: 'Never connect an LED to the battery without a resistor. Your LEDs will not be exactly 2 V, so use what you measure.' },
  },
  {
    id: 'transistor-switch', module: 'volta.build.transistor-switch', title: 'Switch an LED with a transistor', time: 10, modes: ['volts', 'amps', 'ohms'],
    goal: 'Turn an LED on with a small base current, and measure both currents.',
    setup: () => makeBoard({ parts: [battery, sw, R('R1', 10000), R('R2', 470), { id: 'Q1', type: 'transistor' }, { id: 'D1', type: 'led' }], wires: ['BAT1.a R2.a', 'R2.b D1.a', 'D1.b Q1.collector', 'Q1.emitter BAT1.b', 'BAT1.a S1.a'] }),
    steps: [
      { kind: 'do', text: 'The LED\'s path is wired, from battery plus to the collector of Q1. Complete the base\'s path: S1 to R1, and R1 to the base. Then close the switch.', hint: 'Two wires: from the free side of S1 to R1, and from the other side of R1 to Q1\'s base.', test: c => c.board.closed && c.view.part.D1.amps > 0.01 && Math.abs(c.view.part.R1.amps) > 5e-4 },
      { kind: 'do', text: 'Measure the base current. Take away the wire between R1 and the base, and put the meter in the gap.', hint: 'Open the switch, remove that wire, set the meter to mA, put a probe on each end of the gap, and close the switch.', test: c => mA(c) > 0.5 && near(mA(c), c.view.part.Q1.base * 1000, 0.05) && c.view.part.D1.amps > 0.01 },
      { kind: 'do', text: 'Put that wire back. Now measure the collector current the same way, between D1 and the collector.', hint: 'The gap goes between D1\'s cathode and the collector. The base\'s path has to be complete.', test: c => mA(c) > 10 && near(mA(c), c.view.part.Q1.amps * 1000, 0.02) },
      { kind: 'choice', text: 'About how many times larger is the collector current than the base current?', options: () => ['2 times', '18 times', '200 times'], want: () => '18 times', hint: 'Divide your second reading by your first.' },
      { kind: 'do', text: 'Put the wire back. With the LED lit, measure the voltage from collector to emitter.', hint: 'Meter on volts, red probe on Q1\'s collector, black on its emitter.', test: c => c.view.part.D1.amps > 0.01 && between(c, 'Q1.collector', 'Q1.emitter') && Math.abs(reads(c, 'volts')) < 0.3, use: 'Almost nothing is left across a transistor that is fully on.' },
      { kind: 'do', text: 'Leave the probes there and open the switch.', hint: 'S1 is in the base\'s path. Without base current, the transistor turns off.', test: c => !c.board.closed && c.view.part.D1.amps < 1e-4 && between(c, 'Q1.collector', 'Q1.emitter') && Math.abs(reads(c, 'volts')) > 6,
        use: 'The transistor is now an open switch with the supply across it. It reads about 7 V, not 9 V, because the LED keeps its forward voltage even for the meter\'s tiny current.' },
    ],
    learned: 'Less than 1 mA in the base turned on about 15 mA for the LED, and that 15 mA came from the battery. The switch never carried it. When the transistor is on, almost no voltage is left across it. When it is off, it holds nearly all of the supply.',
    real: { need: ['9 V battery and clip', 'A 2N3904 transistor', 'LED', '470 Ω and 10 kΩ resistors', 'Switch, breadboard, jumper wires', 'Multimeter'],
      steps: ['Look up the leg order for your transistor. On a 2N3904, with the flat side facing you and the legs down, it is emitter, base, collector.', 'Build the circuit with the battery disconnected. Give each leg of the transistor its own row.', 'Take the same four readings: both currents, and the voltage from collector to emitter with the LED on and off.'],
      note: 'Check that the 10 kΩ resistor is in the base\'s path before you connect the battery. Without it, the transistor can be destroyed at once. If the transistor gets warm, disconnect the battery.' },
  },
  {
    id: 'build-from-diagram', module: 'volta.build.schematic-to-board', title: 'Build it from the diagram', time: 12, bread: true, diagram: 'lab-build', modes: ['cont', 'volts', 'amps', 'ohms'],
    goal: 'Turn a diagram into a working breadboard: list the joints, place the parts, check, then power up.',
    setup: () => makeBread({ parts: [{ id: 'S2', type: 'button' }, R('R1', 10000), R('R2', 470), { id: 'D1', type: 'led' }, { id: 'Q1', type: 'transistor' }] }),
    steps: [
      { kind: 'choice', text: 'Look at the diagram. How many joints does it have? Count battery plus and battery minus.', options: () => ['4', '5', '6', '7'], want: () => '6', hint: 'Start at battery plus. Every time you pass through a part, you are on a new joint. A transistor has a joint at each leg.' },
      { kind: 'do', text: 'Place all five parts, and add jumpers until every joint matches the diagram. Leave the battery pack off.', hint: 'Plus and minus are the rails. Give each of the other four joints its own row, and spread the rows out. A leg can go straight into a rail.', test: c => !c.board.closed && compare(c.board, LAB_JOINTS).every(x => x === JOINED) },
      { kind: 'do', text: 'Check for a short before you power up. With the pack off, test continuity between the + rail and the − rail.', hint: 'Meter on continuity, one probe in any + hole and the other in any − hole. OL is what you want.', test: c => !c.board.closed && between(c, 'plus', 'minus') && c.board.meter.mode === 'cont' && c.view.meter.kind === 'open' },
      { kind: 'do', text: 'Take the probes off. Then turn the battery pack on and hold S2 down.', hint: 'Tap Clear probes first. The Hold down button is under the board. The LED should light while S2 is held.', test: c => c.board.closed && !c.board.meter.red && !c.board.meter.black && partOf(c.board, 'S2').pressed === true && c.view.part.D1.amps > 0.01 },
      { kind: 'do', text: 'Let go of S2, and measure the voltage from the collector to the emitter.', hint: 'Meter on volts. Put the red probe in the collector\'s row and the black one in the emitter\'s row or on the − rail.', test: c => c.board.closed && !partOf(c.board, 'S2').pressed && between(c, 'Q1.collector', 'Q1.emitter') && Math.abs(reads(c, 'volts')) > 6 },
    ],
    learned: 'You built from joints, not from the shape of the drawing, and you checked for a short before the battery went on. That order works for any circuit, however large.',
    real: { need: ['9 V battery and clip', 'A push button', 'A 2N3904 transistor', 'LED', '470 Ω and 10 kΩ resistors', 'Breadboard and jumper wires', 'Multimeter'],
      steps: ['Letter the joints and write your list.', 'Use continuity to find which legs of the button are joined before you press it, and which join when you do.', 'Look up your transistor\'s leg order. Then build with the battery disconnected.', 'Test for a short between the rails, connect the battery, and press the button.'],
      note: 'If the LED does not light, disconnect the battery before you change anything. Then check the board against your list, joint by joint.' },
  },
  {
    id: 'crack-and-bridge', module: 'volta.repair.solder-joints', title: 'Find the bad joint', time: 8, repair: true, modes: ['cont', 'volts', 'amps', 'ohms'],
    goal: 'Use the meter on joints that the eye cannot settle: one that does not join, and one place that joins but should not.',
    steps: [
      { kind: 'do', text: 'The switch is closed, but the LED is dark. One of the solder joints J1, J2 and J3 has a hidden crack. Open the switch. Then test each joint on continuity, with one probe on its pad and the other on its leg.',
        board: rand => { const b = makeBoard({ parts: [battery, sw, J('J1'), R('R1', 470), J('J2'), { id: 'D1', type: 'led' }, J('J3')], closed: true, wires: ['BAT1.a S1.a', 'S1.b J1.a', 'J1.b R1.a', 'R1.b J2.a', 'J2.b D1.a', 'D1.b J3.a', 'J3.b BAT1.b'] }); partOf(b, pick(['J1', 'J2', 'J3'], rand)).fault = 'open'; return b; },
        hint: 'Dial to continuity, with S1 open. Tap both sides of J1, then of J2, then of J3. A sound joint beeps.', test: c => !c.board.closed && ['J1', 'J2', 'J3'].every(id => c.measured.has(id)) },
      { kind: 'choice', text: 'Which joint is cracked?', options: () => ['J1', 'J2', 'J3'], want: b => b.parts.find(p => p.type === 'joint' && p.fault).id, hint: 'The cracked one stays silent and shows OL.' },
      { kind: 'do', text: 'Resolder that joint. Then take the probes off, close the switch and see if the LED lights.', hint: 'The Resolder buttons are under Parts, and they work only with the switch open.', test: c => c.board.closed && !c.board.meter.red && !c.board.meter.black && c.view.part.D1.amps > 0.01, use: 'The crack was too fine to see, but the meter found it.' },
      { kind: 'do', text: 'Here is another board. Every joint conducts, but the LED is dark. A bridge of solder joins two pads that should be separate. It is drawn as a wire. Open the switch and test continuity across R1, then across D1.',
        board: () => makeBoard({ parts: [battery, sw, R('R1', 470), { id: 'D1', type: 'led' }], closed: true, wires: ['BAT1.a S1.a', 'S1.b R1.a', 'R1.b D1.a', 'D1.b BAT1.b', 'D1.a D1.b'] }),
        hint: 'Dial to continuity, with S1 open. The beep should not be there: both parts have more than a few ohms.', test: c => !c.board.closed && c.measured.has('R1') && bridged(c, 'D1') },
      { kind: 'do', text: 'Take the bridge away. Then take the probes off and close the switch.', hint: 'Choose Wire and tap the one that joins both sides of D1, or remove it from the wire list.', test: c => c.board.closed && !c.board.meter.red && !c.board.meter.black && c.view.part.D1.amps > 0.01 },
    ],
    learned: 'A meter answers two questions about soldering. Is this joined that should be? And is this separate that should be? Ask both before you power a board.',
    real: { need: ['A small battery-powered board you do not need, such as from a broken toy', 'Multimeter', 'A magnifying glass'],
      care: 'Use only a board that ran on ordinary batteries, never one that plugged into the wall. Take the batteries out first, and leave lithium packs alone.',
      steps: ['Look at the joints under a bright light, with the magnifying glass. Find a smooth one, and any that look different.', 'With the batteries out, touch one probe to a pad and the other to the leg in it. A sound joint beeps.', 'Find two pads side by side with no copper between them, and test those too.'],
      note: 'There is no soldering in this one. A beep between neighbors is not always a bridge, because a track on the other side of the board may join them.' },
  },
  {
    id: 'solder-a-joint', module: 'volta.repair.soldering', title: 'Make it, spoil it, mend it, undo it', time: 10, bench: 'solder',
    goal: 'Make a sound joint, make a bad one on purpose, mend it, then take the part out without harming the pad.',
    steps: [
      { kind: 'do', text: 'Make a sound joint. Each button takes about a second, so there is no rush, but ten seconds of heat in one go is too long.', board: () => freshJoint(),
        hint: 'Put the iron on the pad and the leg together. Wait a second. Feed solder twice, then take the iron away. Keep holding the part until the solder has set.', test: c => verdict(c.board.joint) === SOUND, use: 'The solder curves smoothly from the pad up to the leg.' },
      { kind: 'do', text: 'Now make a bad one on purpose, on a new pad. Heat only the leg, and see what the solder does.', board: () => freshJoint(),
        hint: 'Iron on the leg only, wait a second, feed solder once, take the iron away, and wait until it sets.', test: c => verdict(c.board.joint) === NO_PAD, use: 'It looks like plenty of solder, but it only holds the leg. The pad was too cold.' },
      { kind: 'do', text: 'Mend that joint. Do not start on a new pad.', hint: 'Heat the pad and the leg together, wait a second, then feed a little fresh solder. Its flux helps the solder take to the pad. If you end up with too much, use the braid.',
        test: c => verdict(c.board.joint) === SOUND },
      { kind: 'do', text: 'Take the part out, with the pad left flat on the board.', hint: 'Put the braid on the joint with the iron on top. It soaks up the solder. When the hole is clear, pull the leg out. If the pad lifts, take a new pad and part, solder it, and try again.',
        test: c => c.board.joint.out && !c.board.joint.lifted && !c.board.joint.solder, use: 'The hole is clear and the pad is flat, so a new part can go straight in.' },
    ],
    learned: 'Heat both, feed the joint, hold still. Nearly every bad joint comes from skipping one of those three. And a part comes out only once its solder is gone or liquid, never by force.',
    real: { need: ['A temperature-controlled soldering iron with a stand', 'Rosin-core solder made for electronics', 'Desoldering braid', 'A soldering practice kit, or perforated board and spare resistors', 'Something to hold the board, such as a small vise', 'Safety glasses, and a fume extractor', 'Multimeter'],
      care: 'Nothing here has power: no battery is connected at any point. Wear safety glasses and work over a surface that cannot burn. If you have not soldered before, or you are under 18, do this with someone who has. Hold parts with pliers, because they get as hot as the joint. If you burn yourself, hold the burn under cool running water at once.',
      steps: ['Set the iron as the solder\'s maker says, wipe the tip, and put a little solder on it.', 'Solder ten joints. Heat the pad and the leg together, feed the solder into the joint, take the solder away, then the iron.', 'Look at each one and name what you see. Mend any that are not sound.', 'Check each joint from pad to leg on continuity, and check that neighbors are not joined.', 'Take one part out with the braid. Unplug the iron and wash your hands.'],
      note: 'Never solder on anything that has power or that plugs into the wall. The iron stays dangerously hot for minutes after you switch it off. Do not leave it on when you walk away.' },
  },
  {
    id: 'in-place-or-out', module: 'volta.repair.testing-parts', title: 'In place, or lifted out', time: 10, modes: ['ohms', 'diode', 'volts', 'cont', 'amps'],
    goal: 'See how the rest of the board changes a reading, and lift one leg to get the truth about a part.',
    steps: [
      { kind: 'do', text: 'R1 is marked 1 kΩ. The switch is open, so the board is dead. Measure R1 where it is, on ohms.',
        board: rand => makeBoard({ parts: [battery, sw, R('R1', 1000, { actual: pick([985, 1010, 640, 700], rand) }), R('R2', 2200), R('R3', 2200)], wires: ['BAT1.a S1.a', 'S1.b R1.a', 'R1.a R2.a', 'R2.b R3.a', 'R1.b R3.b', 'R3.b BAT1.b'] }),
        hint: 'Dial to Ω, and a probe on each side of R1.', test: c => ohmsRead(c, 'R1') > 0 },
      { kind: 'choice', text: 'It reads less than 1 kΩ. Without working out the other path, what does that tell you about R1?', options: () => ['R1 is good', 'R1 is bad', 'Nothing certain yet'], want: () => 'Nothing certain yet', hint: 'Look for another way from one side of R1 to the other.', use: 'R2 and R3 make a second path beside R1. A good R1 would read low here too.' },
      { kind: 'do', text: 'Lift one leg of R1: remove the wire from its right side. Then measure R1 again.', hint: 'Choose Wire and tap the wire between R1 and R3, on the right side of each. Leave the probes on R1.', test: c => ohmsRead(c, 'R1') > 0 && alone(c, 'R1') },
      { kind: 'choice', text: 'R1 is marked 1 kΩ, with a tolerance of 5%. Is it good?', options: () => ['R1 is good', 'R1 is bad'], want: b => (near(partOf(b, 'R1').actual, 1000, 0.05) ? 'R1 is good' : 'R1 is bad'), hint: 'With 5% tolerance, a good one reads from 950 Ω to 1050 Ω.' },
      { kind: 'do', text: 'Next board. D1 is a diode beside motor M1. Measure D1 where it is, on diode test.', board: () => makeBoard({ parts: [battery, sw, { id: 'M1', type: 'motor', ohms: 12 }, { id: 'D1', type: 'diode' }], wires: ['BAT1.a S1.a', 'S1.b M1.a', 'M1.b BAT1.b', 'M1.a D1.b', 'D1.a M1.b'] }),
        hint: 'Dial to the diode symbol, with a probe on each side of D1.', test: c => c.board.meter.mode === 'diode' && c.across('D1') && c.view.meter.kind === 'value' && c.view.meter.value < 0.1 },
      { kind: 'choice', text: 'It reads almost 0 V. What does that tell you?', options: () => ['D1 is shorted', 'D1 is good', 'Nothing certain yet'], want: () => 'Nothing certain yet', hint: 'The motor is only 12 Ω. Where does the meter\'s small current go?', use: 'The meter\'s current went through the motor, so D1 was never tested.' },
      { kind: 'do', text: 'Lift one leg of D1. Then measure it with the red probe on its anode.', hint: 'Remove one of the two wires between D1 and M1. The anode is the flat side of the triangle, on the left.', test: c => alone(c, 'D1') && reads(c, 'diode', 'D1') > 0.4 },
      { kind: 'do', text: 'Swap the probes to finish the test.', hint: 'Red on the right side of D1 and black on the left.', test: c => alone(c, 'D1') && c.board.meter.mode === 'diode' && c.across('D1') && c.board.meter.red === 'D1.b' && c.view.meter.kind === 'open', use: 'It conducts one way and blocks the other, so D1 is good. In place, it looked shorted.' },
    ],
    learned: 'A meter measures everything between its probes, not just the part you have in mind. If there is another path, lift one leg before you call a part good or bad.',
    real: { need: ['A 1 kΩ resistor and two 2.2 kΩ resistors', 'A 1N4001 diode', 'Breadboard', 'Multimeter'],
      steps: ['Put the 1 kΩ resistor on the breadboard with the two 2.2 kΩ ones in series beside it. No battery is needed.', 'Measure across the 1 kΩ. Work out what you should see, and compare.', 'Pull one leg of the 1 kΩ out of its hole and measure again.', 'Do the same with the diode beside the 1 kΩ, on diode test.'],
      note: 'No battery is used in this one. Keep your fingers off the probe tips, because your body is a second path too.' },
  },
  {
    id: 'dead-board', module: 'volta.repair.dead-board', title: 'Bring a dead board back', time: 12, repair: true, modes: ['volts', 'ohms', 'cont', 'diode', 'amps'],
    goal: 'Find the one fault on a dead board, choose the repair that fits it, and prove that it worked.',
    setup: rand => {
      const b = makeBoard({ parts: [battery, { id: 'F1', type: 'fuse' }, sw, R('R1', 10000), R('R2', 470), J('J1'), { id: 'D1', type: 'led' }, { id: 'Q1', type: 'transistor' }, J('J2')], closed: true,
        wires: ['BAT1.a F1.a', 'F1.b S1.a', 'S1.b R1.a', 'R1.a R2.a', 'R1.b Q1.base', 'R2.b J1.a', 'J1.b D1.a', 'D1.b Q1.collector', 'Q1.emitter J2.a', 'J2.b BAT1.b'] });
      b.secret = pick(['F1', 'R1', 'R2', 'D1', 'Q1', 'J1', 'J2'], rand); partOf(b, b.secret).fault = 'open';
      return b;
    },
    steps: [
      { kind: 'choice', text: 'The switch is closed, but the LED is dark. Q1 should be on, with R1 feeding its base. Measure until you know what failed.', options: () => ['F1', 'R1', 'R2', 'J1', 'D1', 'Q1', 'J2'], want: b => b.secret,
        hint: 'Work along the path with the black probe on battery minus. When healthy, there is 9 V after the switch, about 0.7 V from the base to the emitter of Q1, and almost 0 V across each joint and the fuse. If no part of the path holds the voltage it should, check whether the base is being fed.' },
      { kind: 'do', text: 'Open the switch and make the repair that fits: a new part, or fresh solder for a joint.', hint: 'The Replace and Resolder buttons are under Parts.', test: c => { const { view } = flipped(c.board, true); return !c.board.closed && view.part.D1.amps > 0.01; } },
      { kind: 'do', text: 'Prove it: close the switch and measure across R2. A healthy board has about 7 V there.', hint: 'Dial to volts, with the probes on both sides of R2.', test: c => c.board.closed && near(volts(c, 'R2'), 7, 0.05) },
    ],
    learned: 'You compared each reading with what a healthy board would show, and followed the voltage to the place where it stopped. Then you chose the repair by the cause, and measured again before you called it done.',
    real: { need: ['9 V battery and clip', 'A 2N3904 transistor', 'LED', '470 Ω and 10 kΩ resistors', 'Switch, breadboard and jumper wires', 'Multimeter'],
      steps: ['Build the circuit on a breadboard, without the fuse. Measure and write down the healthy voltages.', 'Disconnect the battery. Have someone pull one leg a little way out of its hole while you look away.', 'Find it with the meter, push it back in, and measure again.'],
      note: 'A leg that is not quite in its hole acts just like a cracked joint. Hide only faults that break the path. Never hide one that joins the two sides of the battery.' },
  },
  {
    id: 'read-a-wave', module: 'volta.ac.what-ac-is', title: 'Read a wave', time: 8, bench: 'scope',
    goal: 'Set up an oscilloscope, read a wave from its squares, and find the DC voltage that heats just as much.',
    steps: [
      { kind: 'do', text: 'The wave comes from a signal generator. Turn the two knobs until the wave stays on the screen, fills a good part of it, and shows between one and four full cycles.', board: scopeBoard,
        hint: 'Fewer volts per square makes the wave taller. Fewer milliseconds per square makes it wider.', test: c => readable(c.board.scope), use: 'Now each square is worth something you can count.' },
      { kind: 'answer', unit: 'V', tol: 0.06, text: 'What is the peak voltage? Leave the knobs where they are, or change them for a better view.', want: b => b.scope.peak,
        hint: 'Count squares from the middle line up to the top of the wave. Small marks on the middle line are a fifth of a square. Multiply by the volts per square.', work: b => `${num(b.scope.peak / b.scope.volts)} squares × ${b.scope.volts} V = ${num(b.scope.peak)} V` },
      { kind: 'answer', unit: 'ms', tol: 0.06, text: 'What is the period? That is the time for one full cycle, in milliseconds.', want: b => b.scope.period,
        hint: 'Start where the wave crosses the middle going up, and count squares to the next place where it does the same. The crossing halfway between is on the way down.', work: b => `${num(b.scope.period / b.scope.ms)} squares × ${b.scope.ms} ms = ${num(b.scope.period)} ms` },
      { kind: 'answer', unit: 'Hz', tol: 0.06, text: 'What is the frequency?', want: b => 1000 / b.scope.period, hint: 'Divide 1000 by the period in milliseconds.', work: b => `1000 ÷ ${num(b.scope.period)} ms = ${num(1000 / b.scope.period)} Hz` },
      { kind: 'answer', unit: 'V', tol: 0.04, text: 'What is its RMS voltage?', want: b => rmsOf(b.scope.peak), hint: 'Multiply the peak by 0.707.', work: b => `${num(b.scope.peak)} V × 0.707 = ${num(rmsOf(b.scope.peak))} V` },
      { kind: 'do', text: 'Now test that number. Two equal resistors are below the screen, one on the wave and one on DC. Raise the DC supply until both are equally hot.', hint: 'Each press is half a volt. Go up until the words say that both are about equally hot, and pick the setting where the two bars match best.',
        test: c => matched(c.board.scope), use: 'The DC voltage is the RMS voltage of the wave, to the nearest half volt. That is what RMS means.' },
    ],
    learned: 'Peak and period come straight off the screen. Frequency and RMS follow from them. RMS is the DC voltage that would heat a resistor just as much, which is why it is the number people use for AC.',
  },
  {
    id: 'three-wires', module: 'volta.ac.hot-neutral-ground', title: 'What each wire carries', time: 8, bench: 'house', theory: true,
    goal: 'Break things in a simulated 120 V circuit, and see what the hot, neutral and ground wires do about it.',
    steps: [
      { kind: 'do', text: 'Turn the appliance on, and compare the current in the three wires.', board: () => houseBoard(), hint: 'Press Appliance.', test: c => c.board.house.on && c.view.house.neutral > 1 && !c.board.house.touch },
      { kind: 'choice', text: 'How does the current in the neutral wire compare with the hot wire?', options: () => ['Much smaller', 'The same', 'None at all'], want: () => 'The same', hint: 'Read the numbers above the two wires.', use: 'It is one loop, so what goes out comes back. The ground wire is not in that loop.' },
      { kind: 'do', text: 'Leave the appliance on and break the neutral wire.', hint: 'Press Neutral wire.', test: c => c.board.house.on && !c.board.house.neutral && !c.board.house.touch && c.view.house.returnVolts > 100,
        use: 'The appliance stops, as if the power were off. But the hot voltage now reaches through it to the loose end of the neutral wire. Dead equipment does not mean dead wires.' },
      { kind: 'do', text: 'Mend the neutral wire. Then let a loose hot wire touch the metal case, with the ground wire whole.', hint: 'Neutral wire: whole. Ground wire: whole. Then press Loose hot wire.', test: c => { const h = c.board.house; return h.touch && h.ground && h.neutral && tripBy(c, 'breaker', 'at once'); },
        use: 'The ground wire gave the fault an easy way back to the panel. The rush of current tripped the breaker at once.' },
      { kind: 'do', text: 'Now see the same fault without a ground wire. Break the ground wire, leave the hot wire on the case, and reset the breaker with the appliance on.', hint: 'Ground wire: broken. Then press Reset the breaker.', test: c => { const h = c.board.house; return h.touch && !h.ground && h.on && h.neutral && !h.tripped && !h.person; } },
      { kind: 'choice', text: 'What would warn someone that this appliance is now dangerous?', options: () => ['The breaker trips', 'The appliance stops', 'Nothing at all'], want: () => 'Nothing at all', hint: 'Look at the breaker, the appliance and the voltage on the case.', use: 'It runs as usual, with its whole case at about 120 V.' },
      { kind: 'do', text: 'See what would flow through someone who touched that case.', hint: 'Press Person.', test: c => { const h = c.board.house; return h.person === 'case' && h.touch && !h.ground && !h.tripped && c.view.house.person > 0.03; },
        use: 'About 60 mA, enough to kill. The breaker does not notice, because 60 mA is nothing to a 15 A breaker.' },
    ],
    learned: 'Hot and neutral carry the same current all the time the appliance runs. The ground wire carries none until something goes wrong, and then it has to carry a great deal for a moment, so that the breaker trips. When it is missing, everything seems fine.',
  },
  {
    id: 'what-trips', module: 'volta.ac.protection', title: 'What trips, and what does not', time: 8, bench: 'house', theory: true,
    goal: 'Try seven events on a simulated 120 V circuit with different protection, and find the one that nothing catches.',
    steps: [
      { kind: 'do', text: 'Only the 15 A breaker is fitted. Run two heaters at once.', board: () => houseBoard({ protect: true, event: '' }), hint: 'It is under What happens.', test: c => c.board.house.event === 'overload' && tripBy(c, 'breaker', 'after a while'), use: 'About 21 A is too much for the wire, but the wire heats slowly. The breaker waits, and then trips.' },
      { kind: 'do', text: 'Now let hot touch neutral directly.', hint: 'It is the one that says metal to metal.', test: c => c.board.house.event === 'solid' && tripBy(c, 'breaker', 'at once'), use: 'Hundreds of amps. The breaker has a second, magnetic part that acts at once on currents like this.' },
      { kind: 'do', text: 'Still with only the breaker, let someone touch hot and earth.', hint: 'Leave GFCI and AFCI on none.', test: c => { const h = c.board.house; return h.event === 'earth' && !h.gfci && !h.tripped; }, use: 'Nothing trips. The breaker sees about 5 A, an ordinary load.' },
      { kind: 'do', text: 'Fit the protection that stops this, and try the same event again.', hint: 'Which device compares the current going out with the current coming back?', test: c => c.board.house.event === 'earth' && tripBy(c, 'GFCI'), use: '59 mA went out and did not come back on the neutral. The GFCI saw the difference.' },
      { kind: 'do', text: 'Keep the GFCI, with no AFCI, and let a loose connection spark.', hint: 'GFCI fitted, AFCI none. Then choose the spark.', test: c => { const h = c.board.house; return h.event === 'arc' && h.gfci && !h.afci && !h.tripped; }, use: 'The same current goes out and comes back, and there is not too much of it. Neither device has a reason to act, but the spark can start a fire.' },
      { kind: 'do', text: 'Fit the protection that stops the sparking, and try it again.', hint: 'One device listens for the pattern that a spark makes in the current.', test: c => c.board.house.event === 'arc' && tripBy(c, 'AFCI') },
      { kind: 'do', text: 'Now fit all of the protection. One event here still harms someone and trips nothing. Find it.', hint: 'Someone would have to look like an ordinary load, with all of the current coming back on the neutral.', test: c => { const h = c.board.house; return h.gfci && h.afci && h.event === 'across' && !h.tripped; },
        use: 'All the current that goes out comes back, so no device can tell a person from an appliance.' },
    ],
    learned: 'A breaker looks for too much current. A GFCI looks for current that does not come back. An AFCI looks for the pattern of a spark. Someone across hot and neutral shows none of the three, so no protection makes it safe to work on a live circuit.',
  },
  {
    id: 'inside-an-adapter', module: 'volta.ac.power-supplies', title: 'From the wall to steady DC', time: 10, bench: 'supply', theory: true,
    goal: 'Follow the voltage through a simulated power supply, smooth its ripple, then find two failed parts from their waves.',
    steps: [
      { kind: 'do', text: 'This adapter turns 120 V AC into 9 V DC. Look at all four points in turn, from A to D.', board: () => supplyBoard({ swap: true }), hint: 'Press B, then C, then D, and watch how the wave changes. The volts per square change at A.', test: c => ['B', 'C', 'D'].every(p => c.board.supply.seen.includes(p)), use: 'Smaller, then one-sided, then flat.' },
      { kind: 'answer', unit: 'V', tol: 0.06, text: 'Go back to B. What is the peak voltage there?', want: b => b.supply.volts / b.supply.ratio * Math.SQRT2, hint: 'Count the squares from the middle line up to the top, in fifths of a square, and multiply by the volts per square.', work: b => `120 V ÷ ${b.supply.ratio} = 12 V RMS, and 12 V × 1.414 = ${num(b.supply.volts / b.supply.ratio * Math.SQRT2)} V` },
      { kind: 'answer', unit: 'Hz', tol: 0.05, text: 'At C, how many times a second does the ripple repeat?', want: b => 2 * b.supply.hz, hint: 'The screen shows 50 ms. Count the humps, and multiply by 20 to get humps per second.', work: () => '6 humps in 50 ms, and 6 × 20 = 120 Hz' },
      { kind: 'do', text: 'Choose a capacitor that brings the ripple at C under 1 V.', hint: 'A larger capacitor loses less voltage between two humps.', test: c => rippleOf(run(c.board.supply).C) < 1, use: 'A bigger store of charge sags less before the next hump arrives.' },
      { ...failed(['winding', 'cap']), text: 'This one has a 2200 µF capacitor and does not work properly. Look at each point. Which part has failed?', hint: 'Find the first point where the wave is wrong. The part just before it is the suspect.' },
      { ...failed(['diode', 'regulator']), text: 'Another one, also with 2200 µF. Its fault is different. Which part has failed?', hint: 'Compare B, C and D. If C has humps, count them: a healthy bridge gives two for every cycle at B.' },
    ],
    learned: 'Each stage does one job: the transformer makes the voltage smaller, the diodes make it one-sided, the capacitor fills the gaps and the regulator holds it steady. A failed part leaves its mark on the wave right after it.',
  },
  /* Security cameras. */
  {
    id: 'place-a-camera', module: 'volta.cctv.placing', title: 'Place a camera', time: 9, bench: 'site',
    goal: 'Get a face in enough detail, out of the glare, and keep the fitting rooms out of the picture.',
    steps: [
      { kind: 'do', text: 'The camera hangs on the left wall and looks at the counter. Choose the lens that can identify a stranger there and still sees as much as possible.', board: () => siteBoard(), hint: 'You need about 80 pixels per foot. A longer lens gives more, and a narrower view.', test: c => { const s = c.board.site; return s.place === 'left' && s.lens === 6; }, use: 'The 12 mm lens gives even more detail, but only half the width. Choose the shortest lens that does the job.' },
      { kind: 'answer', text: 'How wide is the view at the counter now? The sensor is 4.8 mm wide.', board: rand => siteBoard({ ask: true, lens: pick([4, 6, 12], rand) }), unit: 'ft', tol: 0.02, want: b => siteView(b.site).width, work: b => `${siteView(b.site).feet} × 4.8 ÷ ${b.site.lens} = ${num(siteView(b.site).width)} ft`, hint: 'Distance × sensor width ÷ focal length. The distance and the lens are in the words under the drawing.' },
      { kind: 'do', text: 'Now the camera has to show the faces of people who come in at the door. From the back wall they are black. Find a place with good faces and nothing private in the picture.', board: () => siteBoard({ place: 'back', lens: 6, target: 'door' }), hint: 'Look along the glass and not out through it. Then see what is behind the door in the picture.', test: c => { const v = siteView(c.board.site); return !v.dark && !v.prying && v.px >= 80; }, use: 'The light now falls on the faces from the side, and the fitting rooms are behind the camera.' },
      { kind: 'choice', text: 'The owner prefers the right corner. The faces are well lit there too. Why is it still the wrong place?', board: () => siteBoard({ place: 'frontRight', lens: 6, target: 'door' }), options: () => ['It is too far from the door', 'It looks out into the bright street', 'It looks into the fitting rooms'], want: () => 'It looks into the fitting rooms', hint: 'Follow the view past the door.', use: 'No lens on this list cures that. A good picture never makes up for a view like this one.' },
      { kind: 'choice', text: 'The camera has a microphone, and it is on when you unpack it. What do you do?', options: () => ['Leave it on, because more evidence is better', 'Turn it off until you have checked the recording law', 'Leave it on, and tell nobody'], want: () => 'Turn it off until you have checked the recording law', hint: 'Who in the shop has agreed to be recorded?', use: 'Recording talk has stricter rules than recording pictures, and they differ from state to state.' },
    ],
    learned: 'Distance and lens decide how much detail you get. Light and privacy decide where the camera may hang.',
    real: { care: 'No electricity is needed. Use the camera of a phone. Take pictures only of someone who has agreed, and delete them afterward.', need: ['A phone with a camera', 'A tape measure', 'Someone who agrees to be in the picture'],
      steps: ['Stand the person against a wall and step back 10 ft. Hold the phone sideways, without zoom, and take a picture.', 'Measure how many feet of the wall fit across the picture.', 'Look up how many pixels wide the picture is. Divide by the feet. That is your pixels per foot.', 'Repeat at 20 ft and 40 ft. The number should halve each time.', 'Enlarge the face in each picture. At what number of pixels per foot could a stranger still identify it?', 'Now place the person in front of a bright window, and compare.'],
      note: 'A phone has far more pixels than most security cameras, so its faces stay clear for longer. It also brightens dark faces by itself.' },
  },
  {
    id: 'cable-and-plugs', module: 'volta.cctv.cable', title: 'Pick the cable and the plugs', time: 8, bench: 'link', theory: true, poe: true, danger: '44 to 57 V DC',
    goal: 'Get a picture from four cameras by matching the cable, the plugs and the distance.',
    steps: [
      { kind: 'do', text: 'A coax camera hangs 500 ft from its recorder. Choose a cable and its ends so that the picture arrives.', board: () => linkBoard({ feet: 500 }), hint: 'The recorder has BNC jacks. Which cable has a good center?', test: c => linkResult(c.board.link).ok, use: '500 ft is no trouble for RG-59 with a solid copper center.' },
      { kind: 'do', text: 'In this building only Cat5e is in the wall, and the camera is a coax camera. Get its picture to the recorder without a new cable.', board: () => linkBoard({ feet: 400, cable: 'cat', ends: 'bnc' }), hint: 'Something has to fit the camera to a twisted pair, at both ends.', test: c => linkResult(c.board.link).ok && c.board.link.cable === 'cat', use: 'One pair carries the picture. The camera still needs its 12 V.' },
      { kind: 'do', text: 'A network camera hangs 550 ft from its switch, and it has no link. Find out what it needs.', board: () => linkBoard({ camera: 'net', feet: 550, cable: 'cat', ends: 'rj45' }), hint: 'One run may be 328 ft. How could you make two runs out of it?', test: c => linkResult(c.board.link).ok, use: 'Two runs of 275 ft are both under the limit.' },
      { kind: 'do', text: 'This network camera is only 250 ft away, but it restarts all the time. The cable was very cheap. Put it right.', board: () => linkBoard({ camera: 'net', feet: 250, cable: 'clad', ends: 'rj45' }), hint: 'What is the metal in the wires?', test: c => linkResult(c.board.link).ok, use: 'Solid copper has less resistance, so enough of the power arrives.' },
      { kind: 'choice', text: 'Someone plugs a laptop into a port of a PoE switch that follows the standard. What happens?', options: () => ['The laptop gets 48 V and is damaged', 'The switch tests first, and sends no power', 'The switch turns itself off'], want: () => 'The switch tests first, and sends no power', hint: 'What does the source do before it sends power?', use: 'It finds no sign of a device made for this power. The network still works. An injector without that test is another matter.' },
    ],
    learned: 'Match the family first: BNC with coax, RJ45 with network cable. Then check the metal and the distance.',
  },
  {
    id: 'power-the-far-camera', module: 'volta.cctv.power', title: 'Power the far camera', time: 10, bench: 'run',
    goal: 'See why a camera fails only at night, and cure it in two ways.',
    steps: [
      { kind: 'do', text: 'This camera passed its test at noon. Let night fall.', board: rand => runBoard({ feet: pick([220, 240, 260], rand), fixed: true }), hint: 'Press Night.', test: c => c.board.run.dark && !runView(c.board.run).works, use: 'The infrared lights came on, the current rose from 0.2 A to 0.5 A, and the cable took more of the voltage.' },
      { kind: 'answer', text: 'It is night, and the camera draws 0.5 A. This cable is a different length. 20 AWG wire has 10.2 Ω per 1,000 ft. How many volts does the cable lose?', board: rand => runBoard({ feet: pick([150, 200, 250], rand), dark: true, fixed: true, ask: true }), unit: 'V', tol: 0.02, want: b => runView(b.run).drop, work: b => `2 × ${b.run.feet} ÷ 1,000 × 10.2 × 0.5 = ${num(runView(b.run).drop)} V`, hint: 'The current goes out and back, so count the distance twice.' },
      { kind: 'do', text: 'Cure it with other wire. Choose the thinnest that works at night, because thick wire costs more.', board: rand => runBoard({ feet: pick([220, 240, 260], rand), dark: true }), hint: 'A lower number is a thicker wire. At least 10.8 V has to arrive.', test: c => { const r = c.board.run; return r.dark && r.awg === thinnest(r); } },
      { kind: 'do', text: 'In this house the 20 AWG wire is already in the wall and has to stay. How far from the camera may the supply be? Choose the longest distance that works at night.', board: () => runBoard({ feet: 200, dark: true, fixed: true, move: true }), hint: 'Shorter cable, less loss. Try them.', test: c => { const r = c.board.run; return r.dark && r.awg === 20 && r.feet === 100; } },
      { kind: 'answer', text: 'Now the supply. How many amps must it be rated for at least, if all the cameras run at night and load it to no more than 80%?', board: rand => runBoard({ feet: 100, dark: true, fixed: true, count: pick([4, 6, 8], rand) }), unit: 'A', tol: 0.02, want: b => b.run.count * b.run.night / 0.8, work: b => `${b.run.count} × 0.5 ÷ 0.8 = ${num(b.run.count * b.run.night / 0.8)} A`, hint: 'Each camera draws 0.5 A at night. Add them up, then divide by 0.8. The number of cameras is under the drawing.' },
      { kind: 'choice', text: 'Before the camera is connected, a meter shows 12 V at the end of its cable. What does that prove about the cable at night?', options: () => ['That it is good enough', 'Very little', 'That it is too thin'], want: () => 'Very little', hint: 'How much current flows while nothing is connected?', use: 'With no current there is no loss. Measure with the camera running, at night.' },
    ],
    learned: 'Plan with the night current, count the wire twice, and check the voltage at the camera while it runs.',
    real: { need: ['9 V battery and clip', 'Two 47 Ω and two 470 Ω resistors', 'Breadboard and jumper wires', 'Multimeter'],
      steps: ['The two 47 Ω resistors stand for the long cable, one for each wire. One 470 Ω resistor stands for the camera by day.', 'Join battery plus, 47 Ω, 470 Ω, 47 Ω and battery minus in one loop.', 'Measure the voltage across the 470 Ω resistor. With a fresh battery, expect about 7.5 V.', 'Night: put the second 470 Ω resistor beside the first, so the "camera" draws more. Measure again. Expect about 6.4 V.', 'Take one leg of both 470 Ω resistors out, and measure at the end of the "cable". You get the full battery voltage, though the cable has not changed.', 'Replace both 47 Ω resistors with plain jumper wires, which stand for thick cable, and compare.'],
      note: 'Nothing here is a real camera or a real supply. A worn battery gives lower numbers.' },
  },
  {
    id: 'no-picture', module: 'volta.cctv.fault', title: 'No picture', time: 10, bench: 'system',
    goal: 'Find seven kinds of fault with one meter and three swaps.',
    steps: [
      { kind: 'do', text: 'This system is sound. Measure at the camera end, at night.', board: () => systemBoard(''), hint: 'Under Meter, choose Camera end. Then press Night.', test: c => { const s = c.board.system; return s.at === 'camera' && s.dark; }, use: '11.5 V, with a picture. Remember what good looks like: a small loss, a little more at night.' },
      brokenSystem(['fuse', 'power', 'reversed'], 'No picture here. Measure at both ends of the power cable. What has failed?', 'Where does the 12 V stop? And look for a minus sign.', 'The meter alone settled it. All three are on the power path.'),
      brokenSystem(['camera', 'coax', 'input'], 'No picture here either. Check the power first, then swap one thing at a time. What has failed?', 'If the voltage at the camera is good, leave the power alone. Try the three swaps, and put each one back.', 'The one swap that brought the picture back names the part.'),
      brokenSystem(['joint'], 'The owner says that this camera "dies every evening". What has failed?', 'Compare the camera end by day and at night. The box end stays at 12 V.', 'By day the camera draws little, and the bad joint hides. At night it cannot.'),
      { kind: 'answer', text: 'How much resistance is in that power cable, joint included? The camera draws 0.5 A at night.', unit: 'Ω', tol: 0.03, want: b => b.system.loop + b.system.extra, work: b => `(12 − ${(SUPPLY_V - 0.5 * (b.system.loop + b.system.extra)).toFixed(2)}) ÷ 0.5 = ${num(b.system.loop + b.system.extra)} Ω`, hint: 'At night, take the voltage at the camera end from the voltage at the box end. Then divide by the current.' },
      { kind: 'choice', text: 'You have made a new joint. When is the job done?', options: () => ['When the picture is back at noon', 'When the camera has good voltage and a picture at night', 'When the box end shows 12 V'], want: () => 'When the camera has good voltage and a picture at night', hint: 'When did it fail?', use: 'Prove it under the conditions of the fault, and write both readings in the report.' },
    ],
    learned: 'Measure at the camera with everything connected, by day and at night. That one place splits power from picture. After that, change one thing at a time.',
  },
  /* The mechanical starter set. Nothing electrical in it, so its real versions need no meter: light household things only. */
  {
    id: 'weigh-it', module: 'volta.mech.force', title: 'Weigh it twice', time: 8, bench: 'scale',
    goal: 'See what gravity changes and what it leaves alone, then turn mass into weight and back.',
    steps: [
      { kind: 'do', text: 'The box hangs on a spring scale. Take it to the Moon.', board: () => mechBoard('scale', makeScale()), hint: 'Under Place, press Moon.', test: c => c.board.scale.place === 'moon' && c.board.scale.tool === 'spring', use: 'The scale fell from 49 N to 8 N. The box is the same.' },
      { kind: 'do', text: 'Stay on the Moon. Find the scale that still gives the mass of the box.', hint: 'One of the two compares the box with known masses.', test: c => c.board.scale.place === 'moon' && c.board.scale.tool === 'balance', use: 'Gravity pulls less on both sides alike, so the balance still says 5 kg.' },
      { kind: 'answer', text: 'Back on the Earth. What will the spring scale show, in newtons?', board: rand => mechBoard('scale', makeScale({ mass: pick([3, 4, 7, 15], rand), ask: true, fixed: true })), unit: 'N', tol: 0.03, want: b => weightOf(b.scale), work: b => `${b.scale.mass} × 9.8 = ${num(weightOf(b.scale))} N`, hint: 'Weight = mass × 9.8.' },
      { kind: 'answer', text: 'This spring scale reads in pounds, and the plan is in newtons. What is the weight in newtons?', board: rand => mechBoard('scale', makeScale({ mass: pick([6, 9, 14], rand), unit: 'lb', hide: true, fixed: true })), unit: 'N', tol: 0.02, want: b => scaleReads(b.scale).value * LB, work: b => `${scaleReads(b.scale).value} × 4.45 = ${num(scaleReads(b.scale).value * LB)} N`, hint: '1 lb is 4.45 N. The number of newtons is the larger one.' },
      { kind: 'answer', text: 'This scale reads in newtons. What is the mass of the box, in kilograms?', board: rand => mechBoard('scale', makeScale({ mass: pick([2, 8, 12], rand), hide: true, fixed: true })), unit: 'kg', tol: 0.03, want: b => b.scale.mass, work: b => `${scaleReads(b.scale).value} ÷ 9.8 = ${b.scale.mass} kg`, hint: 'Go backward: divide by 9.8.' },
      { kind: 'choice', text: 'A hook is marked "limit 60 N". Someone wants to hang 8 kg on it, and says that 8 is less than 60. What do you say?', options: () => ['Fine, 8 is less than 60', 'No, 8 kg weighs about 78 N', 'Fine, because 60 N is about 60 kg'], want: () => 'No, 8 kg weighs about 78 N', hint: 'Bring both numbers to the same unit first.', use: 'Two numbers can be compared only when their units match.' },
    ],
    learned: 'Mass goes with the thing. Weight depends on where it is. Convert first, then compare.',
    real: { care: 'Use light, unbreakable packs, and lift nothing heavy. No electricity is needed apart from the battery in a kitchen scale.', need: ['A kitchen scale that shows grams and ounces or pounds', 'Four food packs with their mass printed on them', 'Paper and a pencil'],
      steps: ['Read the mass printed on each pack. If it says "net", the wrapping is not included.', 'Work out the weight of each in newtons: kilograms × 9.8.', 'Put each pack on the scale. Compare the reading with the printed mass.', 'Switch the scale to pounds, or to ounces and divide by 16. Multiply the pounds by 4.45, and compare with your newtons.', 'Find out how far apart the two results are, and what could explain it.'],
      note: 'A kitchen scale feels a force and shows it as a mass. It is set up for gravity on the Earth.' },
  },
  {
    id: 'draw-the-forces', module: 'volta.mech.fbd', title: 'Draw the forces', time: 9, bench: 'scene',
    goal: 'Build four free-body diagrams, arrow by arrow, and learn which arrows to leave out.',
    steps: [
      { kind: 'do', text: 'Draw every force on the lamp, then press Check my diagram.', board: () => mechBoard('scene', makeScene('lamp')), hint: 'What touches the lamp? And what pulls on it without touching?', test: rightScene, use: 'Two arrows, equal and opposite. That is why it hangs still.' },
      { kind: 'do', text: 'Now the crate. Someone pushes, and it does not move. Draw every force on it, and check.', board: () => mechBoard('scene', makeScene('crate')), hint: 'If only the hands pushed sideways, the crate would start to move. What pushes back?', test: rightScene, use: 'Friction is exactly as large as the push, for as long as nothing slides.' },
      { kind: 'do', text: 'The magnet has nothing under it, and it does not fall. Draw every force on it, and check.', board: () => mechBoard('scene', makeScene('magnet')), hint: 'The door does three things: it pulls, it pushes back, and it rubs.', test: rightScene, use: 'The pull squeezes the magnet against the door. That makes the friction that carries its weight.' },
      { kind: 'do', text: 'The sled still slides, and nobody pulls it. Draw every force on it, and check.', board: () => mechBoard('scene', makeScene('sled')), hint: 'For each arrow, name the thing that pushes or pulls.', test: rightScene, use: 'Nothing points forward. The one sideways force points backward, so the sled slows down.' },
      { kind: 'choice', text: 'How can you tell from its diagram that the sled is slowing down?', options: () => ['The arrows do not cancel: friction has no partner', 'It has more arrows up than down', 'The weight is larger than the push of the snow'], want: () => 'The arrows do not cancel: friction has no partner', hint: 'Compare left with right, then up with down.', use: 'When every arrow has a partner, nothing speeds up and nothing slows down.' },
    ],
    learned: 'Choose one object. Add its weight, then one force for each thing that touches it. If you cannot name the cause, leave the arrow out.',
    real: { care: 'Use a paperback or something else that is light and soft. Lift it only a little, over a table.', need: ['A kitchen scale', 'A paperback book', 'About 2 ft of string'],
      steps: ['Tie the string around the book like a ribbon, with a loop on top.', 'Lay the book on the scale, and write down the reading. That is the push of the scale.', 'Draw the free-body diagram of the book: its weight down, the push of the scale up.', 'Pull the loop up gently, without lifting the book off. Watch the reading fall.', 'Draw the diagram again. There are now two arrows up. Together they still equal the weight.', 'How hard do you pull when the scale shows half of the first number?'],
      note: 'The scale shows how hard it pushes up. It shows the weight of the book only while nothing else helps to carry it.' },
  },
  {
    id: 'balance-the-beam', module: 'volta.mech.torque', title: 'Balance the beam', time: 10, bench: 'beam',
    goal: 'Level a bar with coins, then find an unknown force from its distance.',
    steps: [
      { kind: 'do', text: 'The number of coins is fixed. Move the right pile until the bar is level.', board: rand => { const [leftCoins, leftMark, coins] = pick([[3, 4, 2], [4, 3, 2], [2, 6, 3], [3, 5, 3]], rand); return mechBoard('beam', makeBeam({ leftCoins, leftMark, coins, controls: ['mark'] })); }, hint: 'Multiply the coins on the left by their mark. The right side needs the same product.', test: c => tipOf(c.board.beam) === 0 },
      { kind: 'do', text: 'Now the mark is fixed. Choose the number of coins on the right.', board: rand => { const [leftCoins, leftMark, mark] = pick([[2, 6, 3], [5, 3, 5], [3, 4, 6], [2, 5, 2]], rand); return mechBoard('beam', makeBeam({ leftCoins, leftMark, mark, controls: ['coins'] })); }, hint: 'Divide the product on the left by the mark on the right.', test: c => tipOf(c.board.beam) === 0, use: 'Farther out, fewer coins do the same job.' },
      { kind: 'answer', text: 'The same rule with newtons and meters. How large is the unknown force, if the bar is level?', board: rand => { const [left, leftArm, rightArm] = pick([[80, 0.3, 0.6], [45, 0.4, 0.5], [70, 0.2, 0.7]], rand); return mechBoard('beam', makeBeam({ mode: 'forces', left, leftArm, rightArm, ask: true })); }, unit: 'N', tol: 0.02, want: b => holdForce(b.beam), work: b => `${b.beam.left} × ${b.beam.leftArm} ÷ ${b.beam.rightArm} = ${num(holdForce(b.beam))} N`, hint: 'Left force × left distance = right force × right distance.' },
      { kind: 'answer', text: 'A shelf on two brackets. How hard does the right bracket push up?', board: rand => mechBoard('beam', makeBeam({ mode: 'shelf', load: pick([80, 100, 140], rand), at: 150, span: 600, ask: true })), unit: 'N', tol: 0.02, want: b => brackets(b.beam).right, work: b => `${b.beam.load} × ${b.beam.at} ÷ ${b.beam.span} = ${num(brackets(b.beam).right)} N`, hint: 'Put the pivot at the left bracket. Then its push drops out.' },
      { kind: 'do', text: 'The left bracket is weak. Move the load until the left bracket carries only a quarter of the load.', board: () => mechBoard('beam', makeBeam({ mode: 'shelf', load: 80, at: 150, span: 600, controls: ['at'] })), hint: 'The nearer bracket carries more. A quarter of 80 N is 20 N.', test: c => c.board.beam.at === 450, use: 'The two pushes always add up to 80 N. Only the share changes.' },
      { kind: 'choice', text: 'You want the push of the left bracket in one step. Where do you put the pivot?', options: () => ['At the left bracket', 'At the right bracket', 'At the load'], want: () => 'At the right bracket', hint: 'Which push do you want to get rid of?', use: 'A force through the pivot has no torque. So put the pivot on the unknown that you do not need yet.' },
    ],
    learned: 'Force × distance on one side equals force × distance on the other. Put the pivot where an unknown acts, and that unknown drops out.',
    real: { care: 'Use a light ruler and coins. Keep small coins away from small children, who could swallow them.', need: ['A 12 in ruler', 'A round pencil', 'Ten coins of the same kind', 'A little tape'],
      steps: ['Tape the pencil to the table so that it cannot roll. Lay the ruler across it.', 'Slide the ruler until it balances alone. Remember which mark sits on the pencil.', 'Put 2 coins with their center 4 in to the left of the pencil.', 'Where must 1 coin go on the right? Work it out first, then try it.', 'Repeat with 3 coins on the left at 2 in, and 2 coins on the right.', 'Compare your sums with what you found. A small difference is normal.'],
      note: 'The ruler tips to one side or the other and seldom stays level, because the pencil is round. Look for the place where it changes sides.' },
  },
  {
    id: 'trade-force', module: 'volta.mech.machines', title: 'Trade force for distance', time: 11, bench: 'machine',
    goal: 'Set up a lever, a pulley and a pair of gears, and see what each one takes in return.',
    steps: [
      { kind: 'do', text: 'You can push with 60 N at most. Move the pivot so that you can lift the load. Of the places that work, choose the one that lifts it highest.', board: () => mechBoard('machine', makeMachine('lever')), hint: 'Nearer to the load, the push gets smaller, and so does the lift. Look for exactly 60 N.', test: c => c.board.machine.pivot === 0.4, use: 'Your hand is 4 times as far from the pivot as the load. So it pushes with a quarter of the force, and moves 4 times as far.' },
      { kind: 'answer', text: 'Now a pulley set. How hard do you have to pull?', board: rand => mechBoard('machine', makeMachine('pulley', { load: pick([90, 150, 180], rand), parts: pick([2, 3, 5], rand), ask: true, fixed: true })), unit: 'lb', tol: 0.02, want: b => ropePull(b.machine), work: b => `${b.machine.load} ÷ ${b.machine.parts} = ${num(ropePull(b.machine))} lb`, hint: 'Divide the load by the number of rope parts that hold it.' },
      { kind: 'answer', text: 'The same pulley set. How many feet of rope do you pull in to raise the load 3 ft?', unit: 'ft', tol: 0.02, want: b => 3 * b.machine.parts, work: b => `3 × ${b.machine.parts} = ${3 * b.machine.parts} ft`, hint: 'Each of the rope parts has to get 3 ft shorter.' },
      { kind: 'do', text: 'A mixer needs at least 5 N·m, and should turn as fast as possible. Choose the driven gear.', board: () => mechBoard('machine', makeMachine('gears')), hint: 'The motor gives 2 N·m. More teeth give more torque and less speed.', test: c => c.board.machine.driven === 36, use: '36 ÷ 12 = 3, so 6 N·m at 200 rpm. The next smaller gear gives only 4 N·m, and the next larger one is slower than it has to be.' },
      { kind: 'answer', text: 'Another pair. What is the speed of the driven gear?', board: rand => mechBoard('machine', makeMachine('gears', { driven: pick([24, 48], rand), rpm: pick([960, 1200, 1440], rand), ask: true, fixed: true })), unit: 'rpm', tol: 0.02, want: b => gearsOut(b.machine).rpm, work: b => `${b.machine.rpm} ÷ (${b.machine.driven} ÷ 12) = ${num(gearsOut(b.machine).rpm)} rpm`, hint: 'The ratio is the driven teeth ÷ the driver teeth. The larger gear turns more slowly.' },
      { kind: 'do', text: 'This driven gear has to turn the same way as the motor, at the same speed as now. Change one thing.', board: () => mechBoard('machine', makeMachine('gears', { driven: 24 })), hint: 'A gear in between turns the direction around once more.', test: c => c.board.machine.idler && c.board.machine.driven === 24, use: 'The idler changed the direction. Speed and torque stayed the same.' },
    ],
    learned: 'Less force always means more distance, and less speed means more torque. Friction takes a little on top.',
    real: { care: 'Use a paperback or a small bag of rice as the load, and press gently. Keep your fingers out from under the ruler.', need: ['A stiff 12 in ruler', 'A thick marker or an eraser', 'A paperback book', 'A tape measure or a second ruler'],
      steps: ['Lay the ruler over the marker, with the marker 3 in from one end. Put the edge of the book on the short end.', 'Press the long end down with one finger until the book rises. Feel how little it takes.', 'Measure how far the book rose, and how far your finger went down.', 'Divide the two. Compare the result with 9 ÷ 3.', 'Move the marker to the middle, and do it again. Now both ends move the same distance, and it takes more force.'],
      note: 'The book rests on the ruler over some width, so its distance from the pivot is not exact. Never use a lever, a rope or a pulley to hold a heavy load over anyone.' },
  },
  {
    id: 'stretch-a-bar', module: 'volta.mech.stress', title: 'Stretch a bar', time: 11, bench: 'bar',
    goal: 'Load a metal bar, find the point where it no longer springs back, and choose a safe size.',
    steps: [
      { kind: 'answer', text: 'What is the stress in this steel bar?', board: rand => mechBoard('bar', makeBar({ load: pick([2000, 4000, 6000], rand), area: pick([0.2, 0.4], rand), ask: true })), unit: 'psi', tol: 0.02, want: b => barView(b.bar).stress, work: b => `${comma(b.bar.load)} ÷ ${b.bar.area} = ${comma(round(barView(b.bar).stress))} psi`, hint: 'Stress = load ÷ area.' },
      { kind: 'do', text: 'A new bar of 0.2 in². Find the highest of these loads that it can take and still spring back. If you ruin it, put in a new one.', board: () => mechBoard('bar', makeBar({ controls: ['load'] })), hint: 'This steel yields at 35,000 psi. Go up step by step, and stop before the bar yields.', test: c => { const b = c.board.bar; return b.load === 6000 && !barView(b).yielded; }, use: '6,000 ÷ 0.2 = 30,000 psi. The next step would be 40,000 psi, which is past yield.' },
      { kind: 'do', text: 'Now go past the yield point on purpose. Then take the load off, and look at the length.', hint: 'Press 8,000 or more. Then press 0.', test: c => { const b = c.board.bar; return b.load === 0 && barView(b).yielded; }, use: 'The load is gone, and part of the stretch is still there. A part that has yielded is scrap.' },
      { kind: 'answer', text: 'This bar is aluminum, with E = 10,000,000 psi. How far does it stretch, in inches?', board: rand => mechBoard('bar', makeBar({ metal: 'aluminum', load: pick([2000, 4000, 6000], rand), area: 0.4, ask: true })), unit: 'in', tol: 0.03, want: b => barView(b.bar).stretch, work: b => `${comma(b.bar.load)} ÷ 0.4 = ${comma(round(barView(b.bar).stress))} psi. ÷ 10,000,000 × 100 = ${num(barView(b.bar).stretch)} in`, hint: 'Stress first. Divide it by E for the strain. Then multiply by the length, 100 in.' },
      { kind: 'do', text: 'A steel bar has to carry 10,000 lb, with a safety factor of at least 2 against yielding. Choose the smallest area that will do.', board: () => mechBoard('bar', makeBar({ load: 10000, hold: 10000, area: 0.4, controls: ['area'] })), hint: 'Half of 35,000 psi is 17,500 psi. The stress must not be higher than that.', test: c => c.board.bar.area === 0.6, use: '10,000 ÷ 0.6 = 16,667 psi, and 35,000 ÷ 16,667 = 2.1.' },
      { kind: 'choice', text: 'The bar is strong enough now, but it stretches too much for the job. What helps?', options: () => ['A stronger grade of steel', 'A thicker bar', 'The same bar in aluminum'], want: () => 'A thicker bar', hint: 'Stretch depends on load, length, area and E. Which of these does a stronger grade change?', use: 'A stronger grade has the same E. A thicker bar has less stress, so it stretches less.' },
    ],
    learned: 'Stress decides whether it survives. Stress, E and length decide how far it stretches. Stay well below yield.',
    real: { care: 'Wear safety glasses, because a rubber band can snap. Keep your face to the side, use a small cup, and hang it low over a table or a bed.', need: ['A thin rubber band', 'A paper cup and some string', 'About 20 coins of the same kind', 'A ruler'],
      steps: ['Make two holes near the rim of the cup, and tie the string to them as a handle.', 'Hang the rubber band from a drawer knob, and the cup from the rubber band.', 'Measure the length of the band with the cup empty.', 'Add 4 coins at a time, and measure after each step. Stop at 20 coins, or sooner if the band gets thin.', 'Work out the strain at each step: stretch ÷ first length.', 'Take all the coins out, and measure once more. Did it go back?'],
      note: 'Rubber does not follow the straight line of a metal, so equal steps will not add exactly equal stretch. It also takes a moment to creep back.' },
  },
  {
    id: 'pick-the-material', module: 'volta.mech.materials', title: 'Pick the material', time: 9, bench: 'job',
    goal: 'Choose a material for four jobs by crossing out what would fail.',
    steps: [
      jobStep('boat', 'Rule out what the water ruins. Then look at the stiffness.', 'Plain steel is just as stiff, but it rusts. Stainless steel is the one that is left.'),
      jobStep('drone', 'Only one material on the list is light and also yields at a high stress.', 'It has a third of the weight of steel. This grade also yields at a higher stress than the plain steel here.'),
      jobStep('knob', 'All metals conduct. What is left, and which of those survive water and a fall?', 'Glass blocks electricity too, but it shatters. Damp makes wood swell, and wet wood conducts.'),
      jobStep('glider', 'Look for the shortest density bar. Then check that it is stiff enough.', 'Wood is hard to beat for its weight. Some real gliders were built from it as well.'),
      { kind: 'answer', text: 'A part in plain steel has a mass of 3.9 kg. What would be the mass of the same part in this aluminum?', board: () => mechBoard('job', makeJob('drone', { pick: 'aluminum', fixed: true })), unit: 'kg', tol: 0.03, want: () => 1.35, work: () => '3.9 ÷ 7.8 × 2.7 = 1.35 kg', hint: 'Steel has a density of 7.8 g/cm³, and aluminum has 2.7.' },
      { kind: 'choice', text: 'You swap a steel bar for an aluminum bar of the same size. Under the same load, what happens?', options: () => ['It stretches a third as far', 'It stretches about three times as far', 'It stretches the same, because this aluminum is stronger'], want: () => 'It stretches about three times as far', hint: 'Compare 210 GPa with 70 GPa. Strength does not come into it.', use: 'So aluminum parts are usually made thicker than steel ones. They still come out lighter.' },
    ],
    learned: 'Turn the job into needs, cross out what fails one, and choose among what is left.',
    real: { care: 'Wear safety glasses, because a plastic ruler can snap. Hang only a light cup, and stop as soon as something bends a lot.', need: ['Three rulers of about the same length: wood, plastic and metal', 'A heavy book', 'A paper cup, string and about 20 coins', 'A tape measure'],
      steps: ['Lay the first ruler flat on a table, with 8 in of it sticking out over the edge. Weigh its other end down with the book.', 'Measure the height of its tip above the floor.', 'Hang the cup with 10 coins from the tip, and measure again. The difference is the sag.', 'Do the same with the other two rulers.', 'Measure how thick each ruler is. Which is stiff because of its material, and which because it is thick?'],
      note: 'Thickness counts far more than you would guess, so a thick wooden ruler can sag less than a thin steel one. That is the lesson about shape.' },
  },
  {
    id: 'tighten-a-joint', module: 'volta.mech.fasteners', title: 'Tighten a joint', time: 10, bench: 'bolt',
    goal: 'Find the torque that holds without ruining the bolt, and see what a drop of oil does.',
    steps: [
      { kind: 'do', text: 'The plates slide on each other, and the bolt takes every knock. Tighten the dry bolt until they hold, with no more torque than that takes.', board: () => mechBoard('bolt', makeBolt({ controls: ['torque'] })), hint: 'Go up step by step, and read whether the plates slide.', test: c => c.board.bolt.torque === 75, use: 'About 9,000 lb of clamp force. The faces now grip each other, and the bolt hardly feels the push.' },
      { kind: 'answer', text: 'How large is the clamp force here? The bolt is 0.5 in thick, its threads are dry, and K is 0.2.', board: rand => mechBoard('bolt', makeBolt({ torque: pick([25, 50, 75], rand), ask: true })), unit: 'lb', tol: 0.02, want: b => clampOf(b.bolt), work: b => `${b.bolt.torque} × 12 ÷ (0.2 × 0.5) = ${comma(round(clampOf(b.bolt)))} lb`, hint: 'Turn ft·lb into inch-pounds first: × 12. Then divide by K × diameter.' },
      { kind: 'do', text: 'Someone has oiled the threads. The maker wants a clamp force between 7,500 and 9,500 lb. Find the torque for this oiled bolt.', board: () => mechBoard('bolt', makeBolt({ torque: 75, oiled: true, controls: ['torque'] })), hint: 'With less rubbing, the same torque clamps harder. Go down.', test: c => { const v = clampOf(c.board.bolt); return c.board.bolt.oiled && v >= 7500 && v <= 9500; }, use: '50 ft·lb now does what took 75 before. That is why a torque figure must say dry or oiled.' },
      { kind: 'do', text: 'The torque has to stay at 75 ft·lb, with dry threads. The Grade 2 bolt in this joint has stretched for good. Choose the lowest grade that takes it.', board: () => mechBoard('bolt', makeBolt({ torque: 75, grade: 2, controls: ['grade'] })), hint: 'Try the grades from the bottom up.', test: c => c.board.bolt.grade === 5, use: 'Three lines on the head: Grade 5. The size was right. The grade was not.' },
      { kind: 'choice', text: 'The nut on a machine that shakes keeps coming loose. What do you check first?', options: () => ['Whether a split lock washer is missing', 'Whether the bolt has its full clamp force', 'Whether the bolt is long enough to add a second washer'], want: () => 'Whether the bolt has its full clamp force', hint: 'What keeps the parts from moving on each other?', use: 'If the faces cannot slide, the nut has no reason to turn. A nut with a nylon ring adds to that. It does not replace it.' },
    ],
    learned: 'Torque is only a way to get clamp force. Friction decides how much of it arrives, and the grade decides how much the bolt can take.',
    real: { care: 'Use loose parts on a table, and nothing that is in use. Tighten with one hand and a short wrench, until snug and no more.', need: ['A 1/4 in or M6 bolt with its nut and two flat washers', 'Two strips of wood or metal, each with a hole that is a little larger than the bolt', 'Two wrenches that fit', 'A pencil'],
      steps: ['Bolt the two strips together, finger-tight. Try to slide one on the other. It moves.', 'Draw a pencil line across the nut and onto the strip.', 'Hold the bolt head with one wrench. Turn the nut with the other until it is snug.', 'Look at the line. How far did the nut turn from finger-tight to snug?', 'Try to slide the strips now. What holds them is friction, not the side of the bolt.', 'Loosen it, turn the nut back to finger-tight, and feel how suddenly the grip is gone.'],
      note: 'In wood, the washers sink in a little, so the nut turns further. Do not try to break the bolt, because the pieces can fly.' },
  },
  {
    id: 'accept-or-reject', module: 'volta.mech.drawings', title: 'Accept or reject', time: 9, bench: 'gauge',
    goal: 'Turn a drawing into limits, measure a part, and decide.',
    steps: [
      { kind: 'do', text: 'The drawing on the screen is the plan. Put the caliper on the hole of the real part.', board: rand => mechBoard('gauge', makePart('', rand)), hint: 'Under Caliper on the part, press Hole.', test: c => c.board.gauge.at === 'hole', use: 'The hole may be 8.0 to 8.2 mm. It may be larger than 8, but not smaller.' },
      { kind: 'answer', text: 'What is the largest width that the drawing allows, in mm?', unit: 'mm', tol: 0.0005, want: () => 60.3, work: () => '60 + 0.3 = 60.3 mm', hint: 'Find 60 ± 0.3 at the bottom of the front view.' },
      { kind: 'answer', text: 'What is the smallest hole position that the drawing allows, in mm? There is no tolerance beside it.', unit: 'mm', tol: 0.0005, want: () => 19.8, work: () => '20 − 0.2 = 19.8 mm', hint: 'Look in the title block, in the lower right corner.' },
      { kind: 'choice', text: 'Here is a new part. Measure all four sizes. What do you decide?', board: rand => mechBoard('gauge', makePart(pick(['width', 'hole', 'thick', 'place'], rand), rand)), options: () => VERDICTS, want: b => verdictOn(b.gauge), hint: 'Width 59.7 to 60.3. Hole 8.0 to 8.2. Thickness 4.9 to 5.1. Position 19.8 to 20.2.', use: 'One bad size is enough.' },
      { kind: 'choice', text: 'And this one?', board: rand => mechBoard('gauge', makePart(pick(['', '', 'hole', 'place'], rand), rand)), options: () => VERDICTS, want: b => verdictOn(b.gauge), hint: 'Check all four again. A size on the limit is still good.' },
      { kind: 'answer', text: 'A pin of ⌀ 7.9 ± 0.05 mm has to go into this hole. How much room is there in the tightest case, in mm?', unit: 'mm', tol: 0.02, want: () => 0.05, work: () => '8.0 − 7.95 = 0.05 mm', hint: 'Smallest hole − largest pin.' },
    ],
    learned: 'Write down both limits before you measure. Then every size has to be inside.',
    real: { care: 'Nothing here is dangerous. The jaws of a caliper are pointed, so close it before you put it down.', need: ['A caliper, or a ruler with millimeters', 'Ten coins, screws or bottle caps of the same kind', 'Paper and a pencil'],
      steps: ['Draw one of the parts from the front and from the side. Add its two main sizes.', 'Measure three of the parts, and choose a target and a tolerance for each size. For coins and a caliper, try ± 0.1 mm.', 'Write down both limits for each size.', 'Now measure all ten. Mark each one as accept or reject.', 'Measure one part five times. How much do your own readings differ? A tolerance that is tighter than that means nothing in your hands.'],
      note: 'A ruler can only be read to about half a millimeter. With a ruler, choose a tolerance of ± 1 mm.' },
  },
  /* Master electrician theory: on the screen only, at voltages nobody practices on. */
  {
    id: 'which-system', module: 'volta.master.three-phase', title: 'Which system is it?', time: 8, bench: 'three', theory: true, danger: '480 V',
    goal: 'Tell four three-phase systems apart by the voltages between their wires.',
    steps: [
      { kind: 'do', text: 'The marks on this supply have been lost. Find the voltage between two lines.', board: () => threeBoard('wye208'), hint: 'Choose A for one test point and B for the other.', test: c => between3(c, false) },
      { kind: 'do', text: 'Now find the voltage from a line to the neutral.', hint: 'Keep one line, and choose N for the other test point.', test: c => between3(c, true) },
      { kind: 'choice', text: 'Which system is it?', options: () => systemNames, want: c => SYSTEMS[c.three.system].name, hint: 'The name gives the voltage between lines first, then the voltage from line to neutral.', use: '208 ÷ 1.732 = 120. In a wye, the voltage between lines is 1.732 times the voltage to the neutral.' },
      { kind: 'choice', text: 'Here is another supply. Look at as many voltages as you need. Which system is it?', board: () => threeBoard('wye480'), options: () => systemNames, want: c => SYSTEMS[c.three.system].name, hint: 'Look at two lines, then at a line and N.', use: 'Same shape, higher voltage. 480 ÷ 1.732 = 277. Lights in large buildings often use it.' },
      { kind: 'do', text: 'In this one, two lines are fine for 120 V loads and the third would destroy them. Leave the test points on N and that line.', board: rand => threeBoard('high240', pick(['A', 'B', 'C'], rand)), hint: 'Look from N to each line in turn. One is not 120 V.', test: c => { const t = c.board.three; return [t.one, t.two].includes('N') && voltsBetween(t) > 200; }, use: 'That is the high leg, at 208 V to the neutral. It has to be marked orange, so that nobody connects a 120 V load to it.' },
      { kind: 'choice', text: 'And the last one. Which system is it?', board: () => threeBoard('delta480'), options: () => systemNames, want: c => SYSTEMS[c.three.system].name, hint: 'Is there a neutral at all?', use: 'A delta has no middle point, so there is nothing for a neutral to come from.' },
    ],
    learned: 'Two readings name most systems: line to line, and line to neutral. If the three lines do not read the same to the neutral, one of them is a high leg.',
  },
  {
    id: 'load-breaker-wire', module: 'volta.master.overcurrent', title: 'Load, breaker, wire', time: 9, bench: 'match', theory: true, danger: '240 V',
    goal: 'Choose a breaker and a wire for a load, then see what goes wrong when one of them does not fit.',
    steps: [
      { kind: 'answer', text: 'This load has a part that never stops. What is the smallest rating the circuit needs?', board: rand => matchBoard(pick([24, 32, 40], rand), pick([6, 10, 14], rand)), unit: 'A', tol: 0.01, want: b => needOf(b.match), work: b => `${b.match.cont} × 1.25 + ${b.match.other} = ${num(needOf(b.match))} A`, hint: 'A quarter extra for the part that never stops. Then add the rest as it is.' },
      { kind: 'do', text: 'Choose the smallest breaker and the smallest wire that suit it, and run it for a day.', hint: 'The breaker is the next standard size at or above your answer. The wire has to carry your answer as well.', test: c => { const m = c.board.match, s = smallest(m); return m.ran && m.breaker === s.breaker && m.wire === s.wire; }, use: 'Load, then breaker, then wire: each can stand at least as much as the one before, apart from the small step up to a standard size.' },
      { kind: 'do', text: 'A different circuit: 10 AWG wire on a 30 A breaker. New equipment has raised the load to 38 A, and the breaker keeps tripping. Do what a careless person would do: leave the wire, fit a 50 A breaker, and run it for a day.', board: () => matchBoard(0, 38, { wire: 0, breaker: 30 }), hint: 'Set the breaker to 50 A, leave 10 AWG, and press Run it for a day.', test: c => { const m = c.board.match; return m.ran && m.wire === 0 && m.breaker === 50 && dayOf(m) === 'hot'; }, use: 'The tripping stops, and that is the trap. The breaker can no longer protect the wire.' },
      { kind: 'do', text: 'Put it right for the same load. Choose the smallest breaker and wire that suit it, and run it.', hint: 'Nothing here is continuous. Find the next breaker size above 38 A, and a wire that can carry at least 38 A.', test: c => { const m = c.board.match, s = smallest(m); return m.ran && m.breaker === s.breaker && m.wire === s.wire; } },
      { kind: 'choice', text: 'A breaker trips every evening. What comes first?', options: () => ['Fit the next size up', 'Find out why', 'Swap it for a fuse of the same size'], want: () => 'Find out why', hint: 'What is the breaker telling you?', use: 'It may be too much load, a fault or a worn breaker. Each one has a different cure, and it is a job for an electrician.' },
    ],
    learned: 'A breaker that trips is protecting a wire. Making the breaker larger without making the wire larger takes that protection away.',
  },
  {
    id: 'open-neutral', module: 'volta.master.service', title: 'When the service neutral fails', time: 8, bench: 'split', theory: true, danger: '240 V',
    goal: 'See what the neutral of a 120/240 V service does, and what happens to a house when it breaks.',
    steps: [
      { kind: 'answer', text: 'The toaster and the lamp are on. How much current does the neutral carry?', board: () => splitBoard({ toaster: true, lamp: true, ask: true }), unit: 'A', tol: 0.02, want: b => splitFlows(b.split).neutral, work: b => { const f = splitFlows(b.split); return `${f.a.toFixed(1)} − ${f.b.toFixed(1)} = ${f.neutral.toFixed(1)} A`; }, hint: 'The currents in the two legs are opposite, so the neutral carries only the difference.' },
      { kind: 'do', text: 'Now break the service neutral, with the toaster and the lamp still on.', board: () => splitBoard({ toaster: true, lamp: true }), hint: 'Press Service neutral.', test: c => { const s = c.board.split; return !s.neutral && s.toaster && s.lamp && !s.heater; }, use: 'The lamp now gets almost twice its voltage, and the toaster hardly any. A real lamp or television would be destroyed. No breaker trips.' },
      { kind: 'choice', text: 'Why did the lamp get most of the voltage?', options: () => ['It is on the stronger leg', 'It shares 240 V with the toaster, and it has the higher resistance', 'The lamp draws more current than the toaster'], want: () => 'It shares 240 V with the toaster, and it has the higher resistance', hint: 'With no neutral, what is the only path from leg A to leg B?' },
      { kind: 'do', text: 'The neutral is still broken. Turn on a load that brings the lamp back close to 120 V.', hint: 'What would make the two sides nearly equal?', test: c => { const s = c.board.split, f = splitFlows(s); return !s.neutral && s.lamp && s.toaster && Math.abs(f.volts.B - LEG) < 8; }, use: 'With equal loads the fault hides. It comes back as soon as something is switched off. That is why it is so hard to spot.' },
      { kind: 'choice', text: 'In a house, some lights get brighter and others get dimmer whenever a large appliance starts. What does that suggest?', options: () => ['Old lamps', 'A breaker that is too small', 'A loose or broken service neutral'], want: () => 'A loose or broken service neutral', hint: 'Which of these could push one side up while the other goes down?', use: 'It is an emergency. People should call the utility or an electrician at once, and not try to find it themselves.' },
    ],
    learned: 'The neutral holds each side of a service at 120 V. Without it, the two sides share 240 V according to their loads, and no breaker notices.',
  },
  {
    id: 'fault-path', module: 'volta.master.bonding', title: 'The way back for a fault', time: 9, bench: 'path', theory: true, danger: '120 V',
    goal: 'Find out which parts of the grounding system make a breaker trip, and which do not.',
    steps: [
      { kind: 'do', text: 'Everything is wired correctly. Let the hot wire touch the machine\'s case.', board: () => pathBoard(), hint: 'Press Hot wire.', test: c => { const p = c.board.path; return p.touch && p.tripped && p.ground && p.jumper; }, use: 'Hundreds of amps rushed back along the ground wire, across the jumper and through the neutral. The breaker opened at once.' },
      { kind: 'do', text: 'Here the ground wire is broken, and nobody knows. Let the hot wire touch the case.', board: rand => pathBoard({ ground: false, rodOhms: pick([25, 35, 45], rand) }), hint: 'Press Hot wire. Leave the ground wire broken.', test: c => { const p = c.board.path; return p.touch && !p.ground && !p.rod && !p.tripped; }, use: 'No current flows, so the breaker has no reason to open. The case is live, and nothing shows it.' },
      { kind: 'do', text: 'Someone says that a ground rod at the machine will cure it. Drive one, and see.', hint: 'Press Rod at the machine.', test: c => { const p = c.board.path; return p.touch && !p.ground && p.rod && !p.tripped; }, use: 'The case is still at a deadly voltage, and the breaker is still on.' },
      { kind: 'answer', text: `The rod and the utility's own connection to the earth are in one loop. The utility's is ${FAULT.far} Ω. How much current flows? Leave out the wires.`, unit: 'A', tol: 0.04, want: b => FAULT.volts / (b.path.rodOhms + FAULT.far), work: b => `120 ÷ (${b.path.rodOhms} + ${FAULT.far}) = ${num(FAULT.volts / (b.path.rodOhms + FAULT.far))} A`, hint: 'The rod\'s resistance is in the drawing. Add the utility\'s, then use Ohm\'s law.' },
      { kind: 'do', text: 'That is nowhere near enough for a 20 A breaker. Now make the breaker clear the fault.', hint: 'Which wire was broken?', test: c => { const p = c.board.path; return p.touch && p.ground && p.jumper && p.tripped; }, use: 'With the ground wire whole, the rod makes no difference to the breaker.' },
      { kind: 'do', text: 'In this building the main bonding jumper was never fitted. Let the hot wire touch the case.', board: () => pathBoard({ jumper: false }), hint: 'Press Hot wire.', test: c => { const p = c.board.path; return p.touch && p.ground && !p.jumper && !p.tripped; }, use: 'This is worse. The ground wire carries the voltage to the case of the service, and to every other grounded case in the building.' },
      { kind: 'choice', text: 'Which two parts does a breaker need in order to clear a fault to a metal case?', options: () => ['The ground rod and the ground wire', 'The ground wire and the main bonding jumper', 'The ground rod and the main bonding jumper'], want: () => 'The ground wire and the main bonding jumper', hint: 'Which one made no difference?' },
    ],
    learned: 'Fault current has to get back to the transformer. The ground wire and the main bonding jumper give it an easy way. A ground rod does not.',
  },
  {
    id: 'lockout-sequence', module: 'volta.master.lockout', title: 'Make it dead, and prove it', time: 10, bench: 'lock', theory: true, danger: '480 V AC and 680 V DC',
    goal: 'Take a conveyor out of service in the right order, and find the source that someone else missed.',
    steps: [
      { kind: 'do', text: 'A conveyor has to be made dead before a repair. Find out what feeds it, and stop it.', board: () => lockBoard(), hint: 'Press Trace the sources, then Press Stop.', test: c => { const l = c.board.lock; return l.traced && !l.running; }, use: 'It has a second supply that nobody at the machine can see. And stopping it has not made anything dead.' },
      { kind: 'do', text: 'Now see to it that no source can come back while someone works.', hint: 'Open both switches. Then lock and tag them.', test: c => { const l = c.board.lock; return !l.main && !l.control && l.locked.main && l.locked.control; } },
      { kind: 'answer', text: 'Both switches are open and locked. How many volts are still on the capacitors in the drive?', hint: 'Touch the tester to the capacitors in the drive.', unit: 'V', tol: 0.01, want: b => lockVolts(b.lock, 'drive') || LOCK.stored, work: () => `The drive turns 480 V AC into about ${LOCK.stored} V DC, and its capacitors hold it for minutes.` },
      { kind: 'do', text: 'Deal with that energy. Then try to start the conveyor.', hint: 'Wait for the capacitors first.', test: c => { const l = c.board.lock; return !l.charged && l.tried; }, use: 'Nothing moves. That proves the motor is dead. It says nothing about the 120 V for the controls.' },
      { kind: 'do', text: 'Prove that every place is dead, so that nobody has to trust a tester that may have failed.', hint: 'Known live source, then all three places, then the known live source again.', test: c => proven(c.board.lock), use: 'The tester worked before and after, so the zeros in between can be believed.' },
      { kind: 'choice', text: 'Another day, another worker. This conveyor has a lock on its 480 V switch, and it does not start. Use the tester. What is still live?', board: () => lockBoard({ running: false, main: false, charged: false, tried: true, locked: { main: true, control: false } }), options: () => ['The motor terminals', 'The capacitors in the drive', 'The control terminals', 'Nothing'], want: () => 'The control terminals', hint: 'Touch each place in turn. Check the tester on the known live source too.', use: '120 V from the panel in the hall. The worker never traced the sources.' },
      { kind: 'do', text: 'Put it right, and prove it.', hint: 'Trace, open the second switch and lock it. Then test as before.', test: c => { const l = c.board.lock; return l.locked.main && l.locked.control && !l.control && proven(l); } },
    ],
    learned: 'Find every source, stop, open, lock, release what is stored, try, and test. Each step covers a mistake that the others would miss.',
  },
  {
    id: 'starter-fault', module: 'volta.master.motor-control', title: 'What is wrong with this starter?', time: 10, bench: 'starter', theory: true, danger: '480 V',
    goal: 'Use what the motor does, and the voltage at four points, to find the part that has failed.',
    steps: [
      { kind: 'do', text: 'This starter is sound. Start the motor, and take your finger off the button.', board: () => starterBoard(''), hint: 'Hold down Start, then let go of it.', test: c => { const s = c.board.starter; return s.pulled && !s.start && !s.stop; }, use: 'The seal-in contact closed when the starter pulled in. It now does what your finger did.' },
      { kind: 'do', text: 'Now stop it, and let go of Stop.', hint: 'Hold down Stop, then let go of it.', test: c => { const s = c.board.starter; return s.dropped && !s.pulled && !s.stop && !s.start; }, use: 'Stop broke the line, and the seal-in contact opened. That is why the motor stays off.' },
      brokenStarter(['fuse', 'stop', 'start'], 'This one does not start. Hold down Start, and read the points from left to right. Which part has failed?', 'Look for the first point without voltage. The fault is just before it.', 'The voltage reached one side of that part and not the other.'),
      brokenStarter(['coil', 'overload'], 'Another one that does not start. Hold down Start again and read all four points. Which part has failed?', 'If the coil is whole and the overload contact is open, no current flows, and the voltage shows on both sides of the coil.', 'Point 4 tells the two apart. With a broken coil it is at 0 V. With an open overload contact it is at 120 V.'),
      brokenStarter(['seal', 'stuck', 'welded'], 'This one runs, but not as it should. Work both buttons and watch. Which part has failed?', 'Try to start it and let go. Then hold Stop, and let go of that.', 'What the motor does is enough here. Each of these three faults behaves in its own way.'),
      { kind: 'choice', text: 'The overload relay has tripped. What comes first?', options: () => ['Set it to a higher current', 'Find out why the motor worked too hard', 'Hold the starter closed by hand'], want: () => 'Find out why the motor worked too hard', hint: 'What is the relay telling you?', use: 'It may be a jammed belt, a worn bearing or a lost phase. A qualified person has to look.' },
    ],
    learned: 'Follow the voltage until it stops. What a motor does when you let go of Start, and while you hold Stop, tells you the rest.',
  },
  {
    id: 'transfer-backfeed', module: 'volta.master.transfer', title: 'A generator and the street', time: 9, bench: 'transfer', theory: true, danger: '7,200 V',
    goal: 'See how a generator can put thousands of volts on the street, and what makes that impossible.',
    steps: [
      { kind: 'do', text: 'A storm has cut the power, and a crew is at work on the line. In this house someone has run a cord to the dryer outlet. Start the generator, and watch the street.', board: () => transferBoard('cord', { utility: false, inlet: true }), hint: 'Press Generator.', test: c => feeds(c.board.transfer).street === 'backfeed', use: 'The lights are on, and everything looks fine from inside. Outside, the transformer has turned 240 V into about 7,200 V.' },
      { kind: 'do', text: 'Make the street dead again, with the lights still on.', hint: 'Which breaker joins the house to the street?', test: c => { const f = feeds(c.board.transfer); return f.street === 'dead' && f.house === 'generator'; }, use: 'It works, as long as nobody forgets or turns it back on. A life hangs on one person\'s memory.' },
      { kind: 'do', text: 'The utility comes back. Someone sees the main breaker off and turns it on. See what happens.', hint: 'Turn the utility on, then the main breaker.', test: c => c.board.transfer.clash, use: 'Two sources out of step push enormous currents through each other.' },
      { kind: 'do', text: 'This house has a transfer switch instead. The power is out. Feed the house from the generator.', board: () => transferBoard('switch', { utility: false }), hint: 'Start the generator, and move the switch to its side.', test: c => { const f = feeds(c.board.transfer); return f.house === 'generator' && f.street === 'dead'; }, use: 'In no position does the switch join the generator to the street.' },
      { kind: 'do', text: 'The utility is back. Return the house to it, and shut the generator off.', hint: 'Turn the utility on, move the switch, then stop the generator.', test: c => { const t = c.board.transfer; return feeds(t).house === 'utility' && !t.gen; } },
      { kind: 'do', text: 'This panel has an interlock, a metal slide between two breakers. The power is out. Feed the house from the generator.', board: () => transferBoard('interlock', { utility: false }), hint: 'The slide lets only one breaker be on. Turn off the main first.', test: c => { const f = feeds(c.board.transfer); return f.house === 'generator' && f.street === 'dead'; }, use: 'The slide made you cut off the street first. It never forgets.' },
      { kind: 'choice', text: 'The transfer switch in a house does not switch the neutral. Where are neutral and ground joined?', options: () => ['At the generator only', 'At the service only', 'At both, to be safe'], want: () => 'At the service only', hint: 'Does the neutral still reach the service?', use: 'The neutral is never cut, so the joining at the service still counts. A second one would put everyday current on the ground wires.' },
    ],
    learned: 'A transformer works both ways. Only equipment that cannot join two sources keeps a generator off the street, and good intentions do not.',
  },
  {
    id: 'every-setting', module: null, guide: true, tracks: ['electrical', 'automotive'], title: 'Every setting on the meter', time: 20,
    goal: 'Use each battery-level setting once on something it is made for: the right dial position, the right jack, the right connection.',
    modes: ['off', 'volts', 'mv', 'ohms', 'cont', 'diode', 'cap', 'temp', 'ua', 'amps', 'a10'], jacks: true,
    steps: [
      { at: 'dcv', name: 'DC volts', kind: 'do', text: 'DC volts. Is this battery pack any good? Turn the dial to DC volts, check that the red lead is in the VΩ jack, and measure across BAT1.',
        board: () => makeBoard({ parts: [battery] }), hint: 'Dial to DC volts, then a probe on each side of BAT1. Red on plus gives a positive reading.', test: c => volts(c, 'BAT1') > 8.5,
        use: 'Commonly used for batteries, plug-in DC supplies, and finding where the voltage stops in a circuit.' },
      { at: 'mv', name: 'DC millivolts', kind: 'do', text: 'DC millivolts. This circuit is running. Without disconnecting anything, prove that current is flowing through fuse F1.',
        board: () => makeBoard({ parts: [battery, { id: 'F1', type: 'fuse' }, sw, R('R1', 470)], closed: true, wires: ['BAT1.a F1.a', 'F1.b S1.a', 'S1.b R1.b', 'R1.a BAT1.b'] }),
        hint: 'Dial to DC mV and put the probes on both sides of F1. The current makes a drop of about 2 mV across the fuse.', test: c => reads(c, 'mv', 'F1') > 1,
        use: 'Commonly used to find which fuse in a car is passing current, without pulling any, and to check for drops across switches and connections.' },
      { at: 'ohms', name: 'Resistance', kind: 'do', text: 'Ohms. R1 is loose, so there is no power to turn off. Measure its resistance.',
        board: rand => makeBoard({ parts: [R('R1', 2200, { actual: pick([2130, 2170, 2240, 2280], rand) })] }), hint: 'Dial to Ω, and a probe on each side of R1.', test: c => ohmsRead(c, 'R1') > 0,
        use: 'Commonly used to check resistors, heating elements, coils and sensors against the value they should have.' },
      { at: 'cont', name: 'Continuity', kind: 'do', text: 'Continuity. One of these loose fuses has blown, and they look the same. Test them both.',
        board: rand => { const b = makeBoard({ parts: [{ id: 'F1', type: 'fuse' }, { id: 'F2', type: 'fuse' }] }); pick(b.parts, rand).fault = 'open'; return b; },
        hint: 'Dial to the sound symbol. Put the probes on both sides of F1, then on both sides of F2. A beep means a complete path.', test: c => c.measured.has('F1') && c.measured.has('F2') },
      { name: 'Continuity', kind: 'choice', text: 'Which fuse has blown?', options: () => ['F1', 'F2'], want: b => b.parts.find(p => p.fault).id, hint: 'The good one beeps. The blown one shows OL and stays silent.',
        use: 'Commonly used for fuses, switches, and finding a broken wire in a cable.' },
      { at: 'diode', name: 'Diode test', kind: 'do', text: 'Diode test. Measure D1 with the red probe on its anode, the flat side of the triangle.',
        board: () => makeBoard({ parts: [{ id: 'D1', type: 'diode' }] }), hint: 'Dial to the diode symbol. Red on the left side of D1, black on the right.', test: c => reads(c, 'diode', 'D1') > 0.4 },
      { name: 'Diode test', kind: 'do', text: 'A good diode blocks the other way. Swap the probes.', hint: 'Red on the right side of D1, black on the left. A good diode shows OL.',
        test: c => c.board.meter.mode === 'diode' && c.across('D1') && c.board.meter.red === 'D1.b' && c.view.meter.kind === 'open',
        use: 'Commonly used to tell a good diode from an open one (OL both ways) or a shorted one (a low reading both ways).' },
      { at: 'cap', name: 'Capacitance', kind: 'do', text: 'Capacitance. C1 is marked 100 µF and still holds a charge. Drain it by wiring R1 across it, then take R1 away and measure C1.',
        board: rand => makeBoard({ parts: [{ id: 'C1', type: 'capacitor', farads: 1e-4, actual: pick([0.91e-4, 0.96e-4, 1.05e-4], rand) }, R('R1', 1000)], charge: { C1: 6 } }),
        hint: 'Choose Wire and join both sides of R1 to both sides of C1. After a moment, remove a wire. Then dial to the capacitor symbol, with the probes on both sides of C1.', test: c => reads(c, 'cap', 'C1') > 50,
        use: 'Commonly used to check a small capacitor against its printed value. One that has dried out reads low.' },
      { at: 'temp', name: 'Temperature', kind: 'do', text: 'Temperature. TC1 is a thermocouple resting on a heat sink. Read how hot the heat sink is.',
        board: rand => makeBoard({ parts: [{ id: 'TC1', type: 'thermocouple', temp: pick([54, 61, 68], rand) }] }), hint: 'Dial to °C. The plug has a plus side, so red goes on plus. If the reading goes below room temperature, the plug is in backward.',
        test: c => reads(c, 'temp', 'TC1') > 40, use: 'Commonly used for heat sinks, parts that run hot, and air from a vent.' },
      { at: 'ua', name: 'Microamps', kind: 'do', text: 'Microamps. R1 stands in for a gadget that is asleep. The loop has a gap between R1 and the battery. Move the red lead to the mA µA jack, put the meter in the gap, and close the switch.',
        board: () => gap(R('R1', 82000)), hint: 'Jack: mA µA. Dial: µA. Probes on the right side of R1 and on battery minus. Then close the switch.', test: c => near(reads(c, 'ua'), V / 82000 * 1e6),
        use: 'Commonly used to see what a battery gadget draws while it is asleep.' },
      { at: 'ma', name: 'Milliamps', kind: 'do', text: 'Milliamps. The same gap, with a bigger current. Measure it.',
        board: () => gap(R('R1', 680)), hint: 'Jack: mA µA. Dial: mA. Probes on the right side of R1 and on battery minus. Then close the switch.', test: c => near(mA(c), V / 680 * 1000),
        use: 'Commonly used for LEDs, small circuits, and industrial sensors that send 4 to 20 mA.' },
      { at: 'a10', name: 'Amps, 10 A jack', kind: 'do', text: 'Amps. Motor M1 draws close to 1 A, which is more than the mA jack\'s 400 mA fuse can take. Choose the right jack and dial position, then measure it.',
        board: () => gap({ id: 'M1', type: 'motor', ohms: 12 }), hint: 'Jack: 10 A. Dial: 10 A. Probes on the right side of M1 and on battery minus. Then close the switch.', test: c => near(reads(c, 'a10'), V / 12),
        use: 'Commonly used for small motors, fans and pumps, or any current you are not sure about.' },
      { name: 'Put it away', kind: 'do', text: 'Leave the meter safe for the next person: probes off, red lead back in VΩ, dial off.', hint: 'Use Clear probes, then set the jack to VΩ, then turn the dial to Off.',
        test: c => { const m = c.board.meter; return m.mode === 'off' && m.jack === 'V' && !m.red && !m.black; },
        use: 'A lead left in a current jack turns the next voltage reading into a short circuit.' },
      ...[
        ['A car battery goes flat overnight. You want to see which fuses are passing current without pulling any out.', 'DC millivolts', 'Current through a fuse leaves a tiny voltage across it.'],
        ['A lamp cord is unplugged and in your hand. You want to know whether one of its wires is broken inside.', 'Continuity', 'It is a yes-or-no question about a path, with the power off.'],
        ['A resistor has no readable bands and you need its value.', 'Resistance', 'You want a number in ohms from a loose part.'],
        ['A plug-in supply is marked 12 V DC. You want to check that it really gives 12 V.', 'DC volts', 'You want the voltage between its two output contacts.'],
        ['A sensor should use about 50 µA while asleep.', 'Microamps', 'Look at the unit.'],
      ].map(([text, want, hint]) => ({ name: 'Which setting?', kind: 'choice', text: `Which setting? ${text}`, options: () => ['DC volts', 'DC millivolts', 'Resistance', 'Continuity', 'Diode test', 'Microamps'], want: () => want, hint })),
    ],
    learned: 'Volts, millivolts, ohms, continuity, diode, capacitance and temperature all use the VΩ jack. Only current moves the red lead, and it always moves back afterward.',
    real: { need: ['Multimeter. Not every meter has every setting', '9 V battery and clip', '680 Ω, 1 kΩ and 2.2 kΩ resistors', 'A spare glass or blade fuse', 'A 1N4001 diode', 'A 100 µF capacitor rated 16 V or more', 'Breadboard and jumper wires'],
      steps: ['Measure the battery on DC volts.', 'Measure each resistor on ohms, loose.', 'Test the fuse on continuity, out of any holder.', 'Test the diode both ways on diode test.', 'Join the capacitor to the 1 kΩ resistor for a few seconds to drain it, check it with the voltmeter, then measure it on capacitance.',
        'If the meter came with a temperature probe, read the air, then hold the tip between your fingers.', 'Put the battery, the 680 Ω resistor and the meter in one loop and read the current on mA. It should be about 13 mA.', 'Put the red lead back in VΩ and turn the dial off.'],
      note: 'Skip the 10 A step, because a 9 V battery cannot supply it. Never put the probes across the battery with the red lead in a current jack. Use only a new small capacitor, not one taken from equipment. Never measure anything that plugs into the wall.' },
  },
  {
    id: 'ac-settings', module: null, guide: true, theory: true, wiring: false, tracks: ['electrical', 'automotive'], title: 'The AC settings, on screen only', time: 8,
    goal: 'See how AC volts, frequency, a non-contact tester and a clamp behave on a 120 V circuit, and how each one can fool you.',
    modes: ['acv', 'volts', 'hz', 'ncv', 'clamp'],
    steps: [
      { at: 'ncv', name: 'Non-contact voltage', kind: 'do', text: 'Non-contact tester. The switch is open and the lamp is off. Hold the tester at the left side of S1, where the wire comes from the outlet.',
        board: () => mainsBoard(false), hint: 'Dial to NCV, choose Tester tip, and tap the left side of S1.', test: c => c.board.meter.mode === 'ncv' && /^(S1\.a|OUT1\.a)$/.test(c.board.meter.red) && c.view.meter.value === 1,
        use: 'It is live, though the lamp is off. Electricians use this for a first look before opening something up.' },
      { name: 'Non-contact voltage', kind: 'do', text: 'Now hold it at the lamp, on the right side of S1.', hint: 'Tap the right side of S1, or the left side of L1.', test: c => c.board.meter.mode === 'ncv' && /^(S1\.b|L1\.a)$/.test(c.board.meter.red) && c.view.meter.value === 0 },
      { name: 'Non-contact voltage', kind: 'choice', text: 'The tester is silent there. Does that prove the wire is dead?', options: () => ['Yes, silence means dead', 'No, silence is not proof'], want: () => 'No, silence is not proof',
        hint: 'Think of a weak battery in the tester, a shielded cable, or someone closing the switch.', use: 'It can miss shielded or buried wires. Proof takes a meter that was checked on a known source before and after, with the power locked off.' },
      { at: 'acv', name: 'AC volts', kind: 'do', text: 'AC volts. Measure across the outlet.', board: () => mainsBoard(false), hint: 'Dial to AC volts, with the probes on both sides of OUT1.', test: c => near(reads(c, 'acv', 'OUT1'), 120, 0.02),
        use: 'Electricians use this to check outlets, panels and equipment, and to prove a circuit is dead.' },
      { name: 'AC volts', kind: 'do', text: 'Leave the probes on the outlet and turn the dial to DC volts.', hint: 'Only the dial changes. Keep both probes on OUT1.', test: c => c.board.meter.mode === 'volts' && c.across('OUT1'),
        use: 'It reads zero on a live 120 V outlet. This mistake can kill, so check the dial before you believe a zero.' },
      { at: 'hz', name: 'Frequency', kind: 'do', text: 'Frequency. Read the outlet\'s frequency.', board: () => mainsBoard(false), hint: 'Dial to Hz, with the probes on both sides of OUT1.', test: c => reads(c, 'hz', 'OUT1') === 60,
        use: 'Technicians use this on generators and motor drives.' },
      { at: 'clamp', name: 'Clamp', kind: 'do', text: 'Clamp. Close the switch so the lamp lights, then clamp around one wire of the lamp and read the current.', board: () => mainsBoard(false),
        hint: 'Dial to the clamp, choose Clamp, and tap one side of L1.', test: c => c.board.meter.mode === 'clamp' && !c.board.meter.black && near(c.view.meter.value, 0.5) },
      { name: 'Clamp', kind: 'do', text: 'Now clamp around both of the lamp\'s wires at once, as if around the whole cord.', hint: 'Choose Second wire and tap the other side of L1.',
        test: c => c.board.meter.mode === 'clamp' && c.board.closed && new Set([c.board.meter.red, c.board.meter.black, 'L1.a', 'L1.b']).size === 2 && c.view.meter.value === 0,
        use: 'The current going out and the current coming back cancel, so it reads zero while the lamp is on. Electricians clamp one wire at a time.' },
      { name: 'Which setting?', kind: 'choice', text: 'Which one lets an electrician read a motor\'s current without opening the circuit?', options: () => ['AC volts', 'Frequency', 'Non-contact voltage', 'Clamp'], want: () => 'Clamp', hint: 'It reads the magnetic field around a wire.' },
    ],
    learned: 'Each of these can show nothing on a live wire: a tester with a weak battery, a dial on DC, a clamp around both wires. That is why electricians check the tool on a known source before and after.',
  },
  /* Automotive service. On the screen only: a typical car, with the factory manual named as the last word. */
  walkLab({ id: 'lift-a-car', module: 'volta.service.lifting', title: 'Lift a car and hold it up', time: 8, job: 'lift',
    goal: 'Take a car from the ground to a height you could trust, and back down, in the right order.',
    ask: [choose('You push on the body, and the car rocks on one stand. What now?', ['Push the stand in with a foot', 'Lower it and set the stands again', 'Work quickly on the other side'], 1, 'Nothing under a car should be moved while it carries weight.', 'A stand that rocks is standing badly, or on bad ground.'),
      { kind: 'answer', text: 'Think about the load. This car weighs the number shown here, and 60% of that sits on its front wheels. How many pounds do the two front stands carry together?', make: rand => ({ load: pick([3000, 3500, 4000], rand) }), show: b => `The car weighs ${comma(b.load)} lb.`, unit: 'lb', tol: 0.02, want: b => b.load * 0.6, work: b => `${comma(b.load)} × 0.6 = ${comma(b.load * 0.6)} lb`, hint: '60% is 0.6 of the whole weight.' }],
    learned: 'Solid ground, chocks, the right lifting point, stands on both sides, a push test. The jack lifts, and the stands hold.' }),
  walkLab({ id: 'change-the-oil', module: 'volta.service.fluids', title: 'Change the oil and filter', time: 9, job: 'oil',
    goal: 'Drain, change the filter, fill and check, without a leak and without a dry engine.',
    ask: [choose('A different car: its dipstick shows oil well above MAX. What is right?', ['Leave it, more oil is safer', 'Drain some until it is between the marks', 'Add thinner oil'], 1, 'The mark is a limit, not a goal to beat.', 'Too much oil can be whipped into foam by the crankshaft, and foam does not lubricate.'),
      choose('The schedule says every 5,000 miles or 6 months, whichever comes first. The last change was 3,000 miles and 7 months ago. When is the next one?', ['In 2,000 miles', 'In 5 months', 'Now'], 2, 'Check both limits. The first one reached decides.', 'The time limit has passed, so the miles do not matter.')],
    learned: 'Catch it, drain it, close it, change the filter, clean its seat, fill it, look for leaks, check the level. Grade, amount and torque come from the manual.' }),
  walkLab({ id: 'replace-the-belt', module: 'volta.service.belts', title: 'Replace the belt', time: 9, job: 'belt',
    goal: 'Record the path, release the spring, change the belt, and prove that it runs true.',
    ask: [choose('A modern EPDM belt has 85,000 miles on it and shows no cracks. Is it good?', ['Yes, no cracks means no wear', 'Not proven: check how deep its grooves have worn', 'Yes, belts last as long as the engine'], 1, 'This rubber wears away like a tire. It rarely cracks.', 'A groove gauge shows worn ribs that an eye would miss.')],
    learned: 'Photo first. Respect the tensioner. Clean, dry grooves, every rib seated, and hands away before the start.' }),
  walkLab({ id: 'change-a-wheel', module: 'volta.service.tires', title: 'Change a wheel', time: 10, job: 'wheel',
    goal: 'Change a wheel so that it sits flat and stays on.',
    ask: [{ kind: 'answer', text: 'The manual gives a torque in ft·lb, and your torque wrench is 1.25 ft long. How hard do you pull at its end, in pounds?', make: rand => ({ torque: pick([75, 90, 100, 120], rand) }), show: b => `Torque from the manual: ${b.torque} ft·lb.`, unit: 'lb', tol: 0.02, want: b => b.torque / 1.25, work: b => `${b.torque} ÷ 1.25 = ${num(b.torque / 1.25)} lb`, hint: 'Torque = force × length, so force = torque ÷ length.' },
      choose('The old tire is worn in the middle, and its edges are still good. What was wrong?', ['Too much air', 'Too little air', 'The wheels pointed the wrong way'], 0, 'Think of a balloon. Which part touches the road when it is blown up too hard?', 'Too much air wears the middle. Too little wears both edges.')],
    learned: 'Loosen on the ground, lift, stand, clean the hub, start the nuts by hand, tighten in a star with a torque wrench, and check again after 50 to 100 miles.' }),
  walkLab({ id: 'set-the-pressures', module: 'volta.service.tpms', title: 'Set the tire pressures', time: 9, job: 'pressure',
    goal: 'Find out why the lamp is on, cure the cause, and let the system see it.',
    ask: [{ kind: 'answer', text: 'US rules say that the lamp must come on when a tire is 25% below the label. Which pressure is that for this car?', make: rand => ({ cold: pick([32, 36, 40, 44], rand) }), show: b => `The label says ${b.cold} psi.`, unit: 'psi', tol: 0.02, want: b => b.cold * 0.75, work: b => `${b.cold} × 0.75 = ${num(b.cold * 0.75)} psi`, hint: '25% below leaves 75%.' },
      { kind: 'answer', text: 'The tires were set on a warm day. Overnight it gets colder. About what do they read in the morning, if they lose 1 psi for every 10 °F?', make: rand => ({ cold: 35, drop: pick([30, 40, 50, 60], rand) }), show: b => `Set to ${b.cold} psi. The night is ${b.drop} °F colder.`, unit: 'psi', tol: 0.01, want: b => b.cold - b.drop / 10, work: b => `${b.drop} ÷ 10 = ${b.drop / 10} psi lost, so ${b.cold} − ${b.drop / 10} = ${b.cold - b.drop / 10} psi`, hint: 'Find how many times 10 °F fits into the drop.' }],
    learned: 'Read the lamp, read the label, measure all four, find the leak. The lamp comes late, so check once a month.' }),
  walkLab({ id: 'bleed-a-brake', module: 'volta.service.hydraulics', title: 'Bleed a brake', time: 10, job: 'bleed',
    goal: 'Get the air out of a brake line, without letting any back in.',
    ask: [{ kind: 'answer', text: 'The pushrod presses on a master cylinder piston of 0.8 square inches. What is the pressure in the lines, in psi?', make: rand => ({ push: pick([240, 400, 560, 640], rand) }), show: b => `Force on the piston: ${b.push} lb.`, unit: 'psi', tol: 0.02, want: b => b.push / 0.8, work: b => `${b.push} ÷ 0.8 = ${num(b.push / 0.8)} psi`, hint: 'Pressure = force ÷ area.' },
      choose('This car\'s manual says to begin at the wheel farthest from the master cylinder. It sits in front of the driver, on the left. Which wheel is that?', ['Left front', 'Right front', 'Right rear'], 2, 'Follow the longest line: to the back, and to the other side.', 'Some cars use another order, and many with ABS need a scan tool too. The manual decides.')],
    learned: 'Press, open, close, release. The valve is shut before the pedal comes up. The reservoir never runs dry, and the car does not move until the pedal is firm.' }),
  walkLab({ id: 'replace-brake-pads', module: 'volta.service.discs', title: 'Replace disc brake pads', time: 10, job: 'pads',
    goal: 'Measure, open the caliper, change the pads, and get the pedal back before the car moves.',
    ask: [choose('The disc is stamped "MIN TH 22 mm". Yours measures 21.6 mm and looks smooth. What now?', ['Fit the pads, it is smooth', 'Replace the disc', 'Have it machined flat'], 1, 'Compare the two numbers.', 'Below its limit a disc overheats and can crack. Machining would make it thinner still.'),
      choose('How much heat must the brakes take from 60 mph, compared with 30 mph?', ['The same', 'Twice as much', 'Four times as much'], 2, 'The energy goes with the speed times itself.', 'Twice the speed is 2 × 2 = 4 times the energy.')],
    learned: 'Measure first, wet the dust, support the caliper, push the piston back slowly, torque the bolts. Then pump the pedal before the car moves.' }),
  walkLab({ id: 'test-the-booster', module: 'volta.service.power-brakes', title: 'Test the brake booster', time: 8, job: 'booster',
    goal: 'Find out with your foot whether the power assist works, holds, and is fed.',
    ask: [choose('Another car: you hold the pedal and start the engine, and the pedal does not move at all. What does it tell you?', ['There is air in the lines', 'The booster gets no vacuum, or does not work', 'The pads are worn'], 1, 'What should have pushed the pedal down a little?', 'Check the hose, the check valve and the vacuum first. The booster itself comes last.')],
    learned: 'Empty it, start with your foot on the pedal, feel the drop. Then switch off, wait, and feel if the help is still there.' }),
  walkLab({ id: 'find-the-speed-sensor', module: 'volta.service.abs', title: 'Find a dead wheel speed sensor', time: 10, job: 'sensor',
    goal: 'Prove which part has failed before you replace it, and prove afterward that it is fixed.',
    ask: [choose('An older car has passive sensors. The good ones measure about 1,400 Ω. This one reads OL. What is wrong?', ['Its coil or cable is broken', 'It is only dirty', 'It needs a 12 V supply'], 0, 'OL means that the meter found no path at all.', 'A passive sensor is a coil, so ohms can show a break in it.'),
      choose('Can you check an active sensor in the same way, with ohms?', ['Yes, in the same way', 'No, check its supply and its signal', 'Yes, but only while driving'], 1, 'There are electronics inside it, not a bare coil.', 'Ohms say nothing useful about electronics, and could even damage them.')],
    learned: 'Read the data, look, measure the supply, and only then replace. Clean the seat, and prove the repair on the road.' }),
  walkLab({ id: 'turn-an-engine', module: 'volta.service.four-stroke', title: 'Turn an engine through its four strokes', time: 8, job: 'strokes',
    goal: 'Follow one cylinder through two turns of the crankshaft, and say what opens, what burns and what pushes.',
    ask: [{ kind: 'answer', text: 'Each cylinder fires once in two turns. How many times does one cylinder fire in a minute?', make: rand => ({ rpm: pick([800, 1800, 2400, 3000], rand) }), show: b => `The crankshaft turns at ${b.rpm} rpm.`, unit: 'times', tol: 0.02, want: b => b.rpm / 2, work: b => `${b.rpm} ÷ 2 = ${num(b.rpm / 2)} times a minute`, hint: 'One power stroke for every two turns.' },
      choose('The piston moves up, and both valves are closed. Which stroke is it?', ['Exhaust', 'Compression', 'Intake'], 1, 'On the exhaust stroke the piston moves up too. What is different?', 'Up with the exhaust valve open is exhaust. Up with everything closed is compression.')],
    learned: 'Intake, compression, power, exhaust. Two turns of the crankshaft, one of the camshaft, and only one stroke that gives work.' }),
  walkLab({ id: 'replace-a-timing-belt', module: 'volta.service.timing', title: 'Replace a timing belt', time: 10, job: 'timing',
    goal: 'Change the belt without losing the marks, and prove it by hand before the starter turns.',
    ask: [choose('While you turn a fresh belt by hand, the crankshaft suddenly blocks. What now?', ['Push harder, new belts are stiff', 'Stop, and check every mark again', 'Try the starter'], 1, 'What could be in the way inside?', 'A valve may be touching a piston. With your hand you feel it. The starter would bend it.'),
      choose('The timing belt of a car with an interference engine breaks at 60 mph. What is likely?', ['Nothing, it just stops', 'Bent valves', 'The brakes fail'], 1, 'The pistons keep moving, and the valves stand still.', 'Valves that stand open are hit by the pistons.')],
    learned: 'Marks first, then the tensioner, then the belt. Nothing turns while it is off. Two turns by hand prove it.' }),
  walkLab({ id: 'measure-oil-pressure', module: 'volta.service.lubrication', title: 'Measure the oil pressure', time: 9, job: 'oilpress',
    goal: 'Find out whether an oil lamp is telling the truth, without risking the engine.',
    ask: [{ kind: 'answer', text: 'By the common rule of 10 psi per 1,000 rpm, what is the least pressure you want to see, in psi?', make: rand => ({ rpm: pick([1500, 2500, 3000, 3500], rand) }), show: b => `The warm engine turns at ${b.rpm} rpm.`, unit: 'psi', tol: 0.02, want: b => b.rpm / 100, work: b => `${b.rpm} ÷ 1000 × 10 = ${num(b.rpm / 100)} psi`, hint: 'How many thousands of rpm are there? Take 10 psi for each.' },
      choose('A gauge shows good pressure cold, and almost nothing when hot and at idle. The oil and the level are right. What fits best?', ['A bad oil lamp', 'Worn bearings or a worn pump', 'Too much oil'], 1, 'Hot oil is thin. Where could it escape too easily?', 'Worn parts leave wide gaps. Cold, thick oil hides them, and hot oil runs straight through.')],
    learned: 'Engine off, level first, then a real gauge. The hot idle reading is the hard test. Judge the engine by the gauge, not by the lamp.' }),
  walkLab({ id: 'find-a-coolant-leak', module: 'volta.service.cooling', title: 'Find a coolant leak', time: 10, job: 'coolant',
    goal: 'Open a cooling system without being burned, find where it loses coolant, and prove the repair.',
    ask: [{ kind: 'answer', text: 'Water boils at 212 °F at sea level, and each psi of pressure adds about 3 °F. At what temperature does it boil under this cap?', make: rand => ({ cap: pick([8, 10, 14, 18], rand) }), show: b => `The cap is marked ${b.cap} psi.`, unit: '°F', tol: 0.005, want: b => 212 + 3 * b.cap, work: b => `212 + ${b.cap} × 3 = ${212 + 3 * b.cap} °F`, hint: 'Pressure × 3, then add it to 212.' },
      choose('The needle falls in ten minutes, but nothing drips anywhere, not even in the cabin. What do you suspect?', ['A bad gauge, so ignore it', 'A leak inside the engine, such as the head gasket', 'A dirty radiator'], 1, 'Coolant can also leak into a cylinder or into the oil.', 'The next tests look for exhaust gas in the coolant.')],
    learned: 'Cold first, rag second, cap third. Pressure up to the number on the cap, light on every joint, pressure out before the repair.' }),
  walkLab({ id: 'measure-compression', module: 'volta.service.engine-condition', title: 'Measure the compression', time: 10, job: 'compression',
    goal: 'Compare four cylinders fairly, and find out whether the rings or the valves leak.',
    ask: [{ kind: 'answer', text: 'All cylinders should be within 10% of the best one. What is the lowest reading that still passes, in psi?', make: rand => ({ best: pick([150, 160, 180, 200], rand) }), show: b => `The best cylinder reads ${b.best} psi.`, unit: 'psi', tol: 0.02, want: b => b.best * 0.9, work: b => `${b.best} × 0.9 = ${num(b.best * 0.9)} psi`, hint: 'Take 10% away, so 90% is left.' },
      choose('Two cylinders side by side are low, and oil changes neither. What fits best?', ['Worn rings in both', 'A head gasket that leaks between them', 'A weak battery'], 1, 'What do two neighbors share?', 'The gasket between them is thin. Gas passes from one to the other.')],
    learned: 'Fuel and ignition off, throttle open, equal turns. Compare the cylinders with each other. Oil tells rings from valves.' }),
  walkLab({ id: 'track-a-misfire', module: 'volta.service.ignition', title: 'Track a misfire without touching the ignition', time: 10, job: 'misfire',
    goal: 'Find the cylinder and the likely cause with your eyes and a scan tool, and know where to stop.',
    ask: [choose('A technician moves the coil of cylinder 3 to cylinder 1. Now the car stores P0301 instead of P0303. What is bad?', ['Cylinder 1', 'The coil', 'The injector of cylinder 3'], 1, 'What has moved along with the fault?', 'The fault followed the coil, so it is the coil.'),
      choose('The technician moves it back, and the misfire stays in cylinder 3 with any coil and any plug. What is left?', ['Fuel or compression in cylinder 3', 'The battery', 'The oxygen sensor'], 0, 'A cylinder needs air, fuel, compression and spark.', 'The code names a cylinder. It never names a part.')],
    learned: 'A flashing lamp means stop. Code, freeze frame and live counts name the cylinder. Ignition parts are for a technician.' }),
  walkLab({ id: 'find-a-vacuum-leak', module: 'volta.service.fuel', title: 'Find a vacuum leak from the fuel trims', time: 10, job: 'trims',
    goal: 'Let two numbers tell you where to look, then let smoke show you the hole.',
    ask: [{ kind: 'answer', text: 'What is the total fuel trim, in percent?', make: rand => ({ st: pick([8, 9], rand), lt: pick([12, 14], rand) }), show: b => `Short-term trim: +${b.st}%. Long-term trim: +${b.lt}%.`, unit: '%', tol: 0.02, want: b => b.st + b.lt, work: b => `${b.st} + ${b.lt} = ${b.st + b.lt}%`, hint: 'Add the two.' },
      choose('Trims are +3% at idle and +24% when the engine works hard. What fits best?', ['A small vacuum leak', 'Too little fuel arrives, such as from a weak pump', 'A stuck-open injector'], 1, 'When does the engine need the most fuel?', 'A weak pump keeps up at idle and falls behind under load. A vacuum leak shows the other way round.')],
    learned: 'High at idle and normal at speed means a vacuum leak. Smoke at very low pressure shows it. The same reading proves the repair.' }),
  walkLab({ id: 'find-a-boost-leak', module: 'volta.service.induction', title: 'Find a boost leak', time: 10, job: 'boost',
    goal: 'Find out where the pressure goes before anyone blames the turbocharger.',
    ask: [{ kind: 'answer', text: 'How much boost is missing, in psi?', make: rand => ({ wanted: pick([18, 20], rand), got: pick([11, 12], rand) }), show: b => `Wanted: ${b.wanted} psi. Measured: ${b.got} psi.`, unit: 'psi', tol: 0.02, want: b => b.wanted - b.got, work: b => `${b.wanted} − ${b.got} = ${b.wanted - b.got} psi`, hint: 'Take the measured figure from the wanted one.' },
      choose('All the pipes are tight, but boost is still low. The wastegate is stuck. In which position?', ['Closed', 'Open', 'It makes no difference'], 1, 'The wastegate lets exhaust go around the turbine.', 'Stuck open, too little gas drives the turbine. Stuck closed, the boost would go too high.')],
    learned: 'Compare wanted and measured boost. Let it cool. Low pressure and soapy water find the joint. The turbo is the last suspect.' }),
  walkLab({ id: 'judge-a-converter', module: 'volta.service.emissions', title: 'Judge a catalytic converter', time: 9, job: 'catalyst',
    goal: 'Compare the sensors in front of and behind a converter, and rule out what could fool them.',
    ask: [choose('Another car: no leak anywhere, both sensors are good, and the rear signal still copies the front one. What now?', ['The converter no longer works', 'The front sensor is too fast', 'Nothing is wrong'], 0, 'You have ruled out the things that could fool the rear sensor.', 'Now it is proven. But find out what killed it, such as a misfire or burned oil, or the next one dies too.'),
      choose('A friend offers to replace the converter with a plain pipe. What is right?', ['Fine, if the lamp is off', 'No, that is illegal tampering', 'Fine on old cars'], 1, 'Who makes the rules about emission controls?', 'Federal law forbids removing or disabling emission controls.')],
    learned: 'Front sensor busy, rear sensor calm. If the rear one copies the front, look for leaks before you condemn the converter.' }),
  walkLab({ id: 'ready-for-inspection', module: 'volta.service.monitors', title: 'Get the monitors ready', time: 10, job: 'monitors',
    goal: 'Repair the cause, clear the code, and let the car prove by itself that it is fixed.',
    ask: [choose('A used car has no lamp on and no code stored, but six monitors are not ready. What could that mean?', ['It is in perfect order', 'Someone erased the codes a short time ago', 'Its battery is new, so it is fine'], 1, 'What sets all monitors back at once?', 'Erasing codes or disconnecting the battery does that. Drive it, and see what comes back.'),
      choose('Your lamp goes out right after you erase the code. Is the car repaired?', ['Yes', 'Not proven until the monitor for that fault has run and passed'], 1, 'The lamp only shows what the computer remembers.', 'When the monitor has run again without a new code, the repair is proven.')],
    learned: 'Write down the code and the freeze frame, repair, erase, then drive a mixed trip from a cold start. Ready and no code is the proof.' }),
  walkLab({ id: 'through-a-converter', module: 'volta.service.converter', title: 'Follow torque through a converter', time: 9, job: 'tconv',
    goal: 'Drive a cut-open torque converter from standstill to highway speed, and see when it multiplies, slips and locks.',
    ask: [{ kind: 'answer', text: 'How large is the slip, in rpm?', make: rand => ({ pumpRpm: pick([1900, 2100, 2400], rand), turbRpm: pick([1650, 1720, 1780], rand) }), show: b => `The pump turns at ${b.pumpRpm} rpm, and the turbine at ${b.turbRpm} rpm.`, unit: 'rpm', tol: 0.005, want: b => b.pumpRpm - b.turbRpm, work: b => `${b.pumpRpm} − ${b.turbRpm} = ${b.pumpRpm - b.turbRpm} rpm`, hint: 'Slip is pump speed minus turbine speed.' },
      choose('A car drives well, but its engine shudders and dies each time it stops in Drive. What fits best?', ['The lock-up clutch does not let go', 'The stator turns freely', 'The brakes are worn'], 0, 'What joins the engine to the wheels without any slip?', 'Locked at a stop, it stalls the engine, like a manual car with the pedal up.')],
    learned: 'Pump on the engine, turbine on the gears, stator between them. The stator doubles torque at a start, and the lock-up clutch ends the slip at speed.' }),
  walkLab({ id: 'planetary-gearset', module: 'volta.service.planetary', title: 'Get five results from one gearset', time: 10, job: 'planet',
    goal: 'Hold one part, turn another, and count what comes out: low, high, overdrive, reverse and direct.',
    ask: [{ kind: 'answer', text: 'The ring is held and the sun drives. How many turns of the sun make one turn of the carrier?', make: rand => ({ sunT: pick([24, 30, 36], rand), ringT: pick([72, 108], rand) }), show: b => `The sun has ${b.sunT} teeth, and the ring has ${b.ringT} teeth.`, unit: 'turns', tol: 0.02, want: b => 1 + b.ringT / b.sunT, work: b => `1 + ${b.ringT} ÷ ${b.sunT} = ${num(1 + b.ringT / b.sunT)} turns`, hint: 'Divide the teeth of the ring by the teeth of the sun, then add 1.' },
      choose('Which part is held for reverse?', ['The ring', 'The carrier', 'None'], 1, 'The planets must spin where they are, and turn the direction round.', 'With the carrier held, the planets reverse the direction.')],
    learned: 'Hold one, turn one, and take the third as the output. Ring held is low, sun held is higher, carrier held is reverse, two joined is direct.' }),
  walkLab({ id: 'check-sealed-fluid', module: 'volta.service.auto-shift', title: 'Check a sealed transmission', time: 10, job: 'atf',
    goal: 'Find out why an automatic slips, and set a fluid level that has no dipstick.',
    ask: [choose('The overflow plug is open at 75 °F, and nothing comes out. The window is 97 to 115 °F. What does that prove?', ['The level is too low', 'Nothing yet', 'The level is too high'], 1, 'What does fluid do when it warms up?', 'Cold fluid takes less room. Warm it into the window, then look.'),
      choose('A scan tool shows an engine code for a lean mixture and a transmission code. Which comes first?', ['The transmission code', 'The engine code', 'Erase both and drive'], 1, 'The computer sets the oil pressure of the transmission from the load of the engine.', 'A wrong engine signal can make a healthy transmission shift badly.')],
    learned: 'Codes first, then the level, at the right temperature, with the engine idling. Low fluid always has a reason.' }),
  walkLab({ id: 'replace-a-clutch', module: 'volta.service.clutch', title: 'Replace a clutch', time: 11, job: 'clutch',
    goal: 'Read a worn clutch, and put a new one in the exact middle.',
    ask: [choose('The engine speeds up on a hill, and the car does not. Which fault is that?', ['The clutch drags', 'The clutch slips', 'A synchronizer is worn'], 1, 'Does the clutch hold too little, or does it not let go?', 'It slips: full engine speed, too little grip.'),
      choose('The gears grind in every gear with the pedal down, even in reverse. What fits best?', ['The clutch does not let go fully', 'One synchronizer is worn', 'The tires are worn'], 0, 'One synchronizer serves only one or two gears.', 'If the clutch drags, the shaft keeps turning, and every gear suffers.')],
    learned: 'Wet the dust, loosen evenly, read the old parts, clean steel, center the disc, tighten crosswise. Replace the bearing while you are there.' }),
  walkLab({ id: 'replace-a-drive-axle', module: 'volta.service.axles', title: 'Replace a drive axle', time: 12, job: 'axle',
    goal: 'Find the joint that clicks, and change the axle without hurting yourself, the seal or the bearing.',
    ask: [choose('A front-wheel-drive car clunks when you go from gas to no gas, straight ahead. Which joint do you suspect?', ['The outer joint', 'The inner joint', 'A wheel bearing'], 1, 'The outer joint complains in turns.', 'Play in the inner joint shows when the load changes.'),
      choose('A steady hum grows with speed, in every gear and with no gas. What is more likely than an axle joint?', ['A wheel bearing or a tire', 'The clutch', 'The battery'], 0, 'What turns with the wheel all the time?', 'CV joints click or clunk. A steady hum belongs to bearings and tires.')],
    learned: 'Big nut on the ground, stands before hands, pan before the bar. Push at the joint, never pull on the shaft. New nut, tightened on the ground.' }),
  walkLab({ id: 'all-wheel-drive-binds', module: 'volta.service.differential', title: 'Find out why all-wheel drive binds', time: 11, job: 'awd',
    goal: 'Explain a car that hops in tight turns, with nothing more than a gauge and a tape.',
    ask: [{ kind: 'answer', text: 'In a turn, the two wheels of an axle average the speed of the differential\'s cage. How fast does the outer wheel turn, in rpm?', make: rand => ({ cage: pick([200, 240, 300], rand), inside: pick([170, 180, 185], rand) }), show: b => `The cage turns at ${b.cage} rpm, and the inner wheel at ${b.inside} rpm.`, unit: 'rpm', tol: 0.005, want: b => 2 * b.cage - b.inside, work: b => `2 × ${b.cage} − ${b.inside} = ${2 * b.cage - b.inside} rpm`, hint: 'The outer wheel gains what the inner one loses.' },
      choose('A pickup has part-time four-wheel drive and no center differential. Where may it be used?', ['On dry pavement', 'On snow, mud and sand', 'Only when parked'], 1, 'The front and rear axle travel different distances in a turn. What lets them slip?', 'On loose ground the tires can slip a little. On dry pavement the driveline winds up.')],
    learned: 'Front and rear travel different ways in a turn. Tires that do not match do the same all day. Measure round the tread before you blame the coupling.' }),
  walkLab({ id: 'replace-a-strut', module: 'volta.service.ride', title: 'Replace a strut', time: 11, job: 'strut',
    goal: 'Tell a worn damper from a broken spring, and change both without ever freeing the spring.',
    ask: [{ kind: 'answer', text: 'How large is the difference in ride height, in inches?', make: rand => ({ hi: pick([28.5, 27.9], rand), lo: pick([27.5, 27.1], rand) }), show: b => `Left front: ${b.hi} in. Right front: ${b.lo} in.`, unit: 'in', tol: 0.02, want: b => +(b.hi - b.lo).toFixed(2), work: b => `${b.hi} − ${b.lo} = ${num(+(b.hi - b.lo).toFixed(2))} in`, hint: 'Take the lower one from the higher one.' },
      choose('That is more than half an inch. What do you suspect?', ['A weak or broken spring', 'A worn damper', 'Worn brake pads'], 0, 'Which part carries the weight of the car?', 'The spring holds the car up. The damper only calms it.')],
    learned: 'The spring carries, the damper calms. Bounce, measure, look. Never touch the center nut. Both sides, then an alignment.' }),
  walkLab({ id: 'replace-a-tie-rod-end', module: 'volta.service.steering', title: 'Find play in the steering', time: 11, job: 'tierod',
    goal: 'Let the direction of the play name the part, and change a tie rod end without losing its length.',
    ask: [choose('A wheel in the air has play at 12 and 6 o\'clock, and also at 3 and 9. What do you check first?', ['The tie rod', 'The wheel bearing', 'The steering fluid'], 1, 'Which part is loose in every direction?', 'A loose bearing lets the wheel rock every way. A tie rod only lets it steer.'),
      choose('A car with hydraulic steering whines while you turn the wheel. What comes first?', ['A new steering rack', 'Check the fluid level', 'An alignment'], 1, 'What is the cheapest thing that makes a pump whine?', 'Low fluid lets the pump draw air. Then find out where the fluid went.')],
    learned: 'Top and bottom is bearing or ball joint. Side to side is steering. Mark, count the turns, press it out, and go to the alignment rack.' }),
  walkLab({ id: 'align-four-wheels', module: 'volta.service.alignment', title: 'Align four wheels', time: 10, job: 'align',
    goal: 'Read toe, camber and caster, and set them in the order that works.',
    ask: [{ kind: 'answer', text: 'What is the total toe of this axle, in degrees?', make: rand => ({ tl: pick([0.05, 0.1, 0.15], rand), tr: pick([0.04, 0.08], rand) }), show: b => `Left front: ${b.tl}° toe-in. Right front: ${b.tr}° toe-in.`, unit: '°', tol: 0.02, want: b => +(b.tl + b.tr).toFixed(2), work: b => `${b.tl} + ${b.tr} = ${num(+(b.tl + b.tr).toFixed(2))} °`, hint: 'Both are toe-in, so add them.' },
      choose('The steering wheel stands crooked on a straight road, but the car does not pull. What is most likely?', ['Too little air in all tires', 'Front toe was set with the steering wheel off center', 'Worn brake pads'], 1, 'What did the holder on the steering wheel do?', 'The toe is right in total, but it is shared out unevenly.')],
    learned: 'Pressure and joints first. Rear before front. Hold the steering wheel level. Read again after the last nut.' }),
  walkLab({ id: 'balance-a-wheel', module: 'volta.service.wheels', title: 'Balance a wheel', time: 9, job: 'balance',
    goal: 'Take a shake out of the steering wheel, and know when a weight is not the answer.',
    ask: [choose('A wheel balances to zero and still shakes the car at 60 mph. What do you check next?', ['Whether tire, rim and hub run true', 'The battery', 'The engine oil'], 0, 'What can a weight not cure?', 'A wheel that is not round, or a hub that wobbles, shakes even when it is balanced.'),
      choose('A growl gets louder in a gentle curve to the left. Which wheel bearing do you suspect first?', ['The left one', 'The right one', 'Both rear ones'], 1, 'In a curve to the left, which side carries more weight?', 'The weight moves to the right side, and a worn bearing there growls louder.')],
    learned: 'Clean, center, measure the runout, hood down, spin, weight, spin again. Shake grows with speed: balance. Growl changes in curves: bearing.' }),
  walkLab({ id: 'test-the-charging', module: 'volta.service.charging', title: 'Find out why a car cranks slowly', time: 10, job: 'crank',
    goal: 'Find lost voltage before you buy a starter, and prove that the alternator does its work.',
    ask: [{ kind: 'answer', text: 'How much voltage does the starter really get?', make: rand => ({ bat: pick([10.8, 11, 11.2], rand), plus: pick([0.2, 0.3], rand), gnd: pick([1.2, 1.5, 1.8], rand) }), show: b => `While cranking. Battery: ${b.bat} V. Lost in the positive cable: ${b.plus} V. Lost in the ground path: ${b.gnd} V.`, unit: 'V', tol: 0.02, want: b => +(b.bat - b.plus - b.gnd).toFixed(1), work: b => `${b.bat} − ${b.plus} − ${b.gnd} = ${num(+(b.bat - b.plus - b.gnd).toFixed(1))} V`, hint: 'Take both losses away from the battery voltage.' },
      choose('The engine runs, and the battery reads 12.3 V, falling slowly. What does that say?', ['The battery is being charged', 'The alternator is not charging', 'The starter is worn'], 1, 'Current flows into a battery only from a higher voltage.', 'A charging system that works holds the battery well above 13 V, unless a computer lowers it on purpose.')],
    learned: 'Rest, crank, loss, charge, load, ripple. Volts that are lost on the way never reach the starter.' }),
  walkLab({ id: 'replace-a-battery', module: 'volta.service.battery', title: 'Test and replace a battery', time: 10, job: 'batt',
    goal: 'Tell an empty battery from a worn one, and change it without a spark.',
    ask: [{ kind: 'answer', text: 'How much of its rated strength does this battery still have, in percent?', make: rand => ({ rated: 600, has: pick([330, 420, 540], rand) }), show: b => `Label: ${b.rated} CCA. The tester measured ${b.has} CCA.`, unit: '%', tol: 0.02, want: b => b.has / b.rated * 100, work: b => `${b.has} ÷ ${b.rated} = ${num(b.has / b.rated * 100)}%`, hint: 'Divide what it has by what the label promises.' },
      choose('A battery rests at 12.1 V. The tester says: charge, then test again. Why not replace it at once?', ['An empty battery tests weak even if it is healthy', 'Testers are always wrong the first time', 'It is under warranty'], 0, 'Full and healthy are two things.', 'First fill it, then judge its strength. And find out what emptied it.')],
    learned: 'Negative off first and on last. Same type, held down, and tell the car about it.' }),
  walkLab({ id: 'fast-turn-signal', module: 'volta.service.lights', title: 'Fix a turn signal that flashes too fast', time: 9, job: 'lights',
    goal: 'Measure both sides of a dim lamp, and find the place where the voltage is lost.',
    ask: [{ kind: 'answer', text: 'How many volts are left for the bulb?', make: rand => ({ feed: pick([11.8, 12, 12.4], rand), back: pick([3.5, 5.2, 6.1], rand) }), show: b => `Lamp on. Power wire to body: ${b.feed} V. Ground wire to body: ${b.back} V.`, unit: 'V', tol: 0.02, want: b => +(b.feed - b.back).toFixed(1), work: b => `${b.feed} − ${b.back} = ${num(+(b.feed - b.back).toFixed(1))} V`, hint: 'The bulb gets the difference between its two sides.' },
      choose('You press the brake, and the turn signal on the same side glows faintly too. What is the best suspect?', ['A bad shared ground', 'A blown fuse', 'The brake pedal switch'], 0, 'What do the lamps in one housing share?', 'With a bad ground, the current looks for another way back, through the other bulb.')],
    learned: 'Full voltage in, and several volts left on the ground side: the fault is behind the bulb, not in it.' }),
  walkLab({ id: 'silent-window', module: 'volta.service.body', title: 'Find out why a window does not move', time: 10, job: 'window',
    goal: 'Use a scan tool to split a body circuit into what the computer hears and what it does.',
    ask: [choose('The output test does nothing, and the live data show "switch pressed" correctly. Where do you look?', ['At the switch', 'At the output side: wiring, motor, and their power', 'At the key'], 1, 'The input is proven. What is left?', 'The computer hears the switch. So look at what comes after the computer.'),
      choose('The horn, the wipers and the mirrors all stopped at the same moment. What do you check first?', ['Each part by itself', 'The horn button', 'What they share: a fuse, a ground, a module, or the network'], 2, 'Several faults at once are usually one fault.', 'Look in the wiring diagram for the point that all of them have in common.')],
    learned: 'Live data prove the input. The output test proves the output. What is left is the fault.' }),
  walkLab({ id: 'catch-a-dropout', module: 'volta.service.scope', title: 'Catch a dropout with an oscilloscope', time: 10, job: 'scope',
    goal: 'Set height, width and trigger, read a signal by counting squares, and catch a fault that a meter misses.',
    ask: [{ kind: 'answer', text: 'What is the frequency of this signal, in hertz?', make: rand => pick([{ wide: 4, per: 5 }, { wide: 2, per: 2 }, { wide: 5, per: 10 }], rand), show: b => `One repeat is ${b.wide} squares wide. The time per square is ${b.per} ms.`, unit: 'Hz', tol: 0.02, want: b => 1000 / (b.wide * b.per), work: b => `${b.wide} × ${b.per} ms = ${b.wide * b.per} ms, and 1000 ÷ ${b.wide * b.per} = ${num(1000 / (b.wide * b.per))} Hz`, hint: 'First the time of one repeat in ms. Then divide 1000 by it.' },
      choose('The wave runs across the screen and will not stand still. What do you set?', ['The trigger', 'The brightness', 'The volts per square'], 0, 'What decides where each sweep begins?', 'The trigger starts each sweep at the same point of the wave.')],
    learned: 'Height, width, trigger, then count squares. Wiggle while you watch.' }),
  walkLab({ id: 'read-ac-pressures', module: 'volta.service.aircon', title: 'Read the pressures of an air conditioner', time: 10, job: 'aircon',
    goal: 'See why two gauges and a thermometer say more than a can of refrigerant.',
    ask: [{ kind: 'answer', text: 'By the rule of thumb, what is the highest normal pressure on the high side?', make: rand => ({ air: pick([70, 90, 100], rand) }), show: b => `Outside air: ${b.air} °F. Rule: 2.2 to 2.5 times the outside temperature.`, unit: 'psi', tol: 0.02, want: b => b.air * 2.5, work: b => `${b.air} × 2.5 = ${num(b.air * 2.5)} psi`, hint: 'Use the upper of the two factors.' },
      choose('Both sides are too low while it runs, and the air is hardly cool. What fits best?', ['Too much refrigerant', 'Too little refrigerant', 'A blocked condenser'], 1, 'What happens to the pressure when something is missing?', 'Both low: too little inside. It did not wear out, so there is a leak.')],
    learned: 'Both high: heat or too much. Both low: too little. High side hot, low side cold, and only trained people open it.' }),
  walkLab({ id: 'warm-on-one-side', module: 'volta.service.airflow', title: 'Cure an air conditioner that is warm on one side', time: 9, job: 'airflow',
    goal: 'Separate a fault of the air from a fault of the refrigerant.',
    ask: [choose('The blower works only on its highest speed. What is the usual suspect?', ['The blower motor', 'The part that sets the speed: resistor or control module', 'The cabin filter'], 1, 'On the highest speed, the motor proves that it is good.', 'On the highest speed many cars feed the motor directly. The lower speeds go through a resistor or a module.'),
      choose('The air is cold, smells musty, and water drips onto the right-hand carpet. What is likely?', ['Too little refrigerant', 'A blocked drain under the evaporator', 'A bad actuator'], 1, 'Cold fins collect water from the air. Where should it go?', 'The water should drip out under the car. If the drain is blocked, it runs inside.')],
    learned: 'Air first: blower, filter, doors. Only then the refrigerant.' }),
  walkLab({ id: 'service-refrigerant', module: 'volta.service.refrigerant', title: 'Service refrigerant by the rules', time: 10, job: 'recover',
    goal: 'Follow the legal order: certificate, test, recover, repair, vacuum, charge, record.',
    ask: [choose('A customer says: "Just top it up, it was low last summer too." What is the honest answer?', ['Fill it, as the customer wishes', 'It leaks, so find and repair the leak first', 'Add a little too much, so that it lasts'], 1, 'The system is closed. Where did it go?', 'Refrigerant is not used up. If some is missing, there is a leak.'),
      choose('The identifier shows a mixture of two refrigerants. What now?', ['Recover it into the normal tank', 'Let it out slowly behind the shop', 'Keep it apart, in a container of its own, and send it away to be handled'], 2, 'What would it do to the next car?', 'A mixture would spoil the tank and every car filled from it. And letting it out is illegal.')],
    learned: 'Nothing goes into the air. Zero pressure before a joint is opened. Charge by weight.' }),
  walkLab({ id: 'follow-diesel-fuel', module: 'volta.service.diesel', title: 'Follow the fuel through a diesel', time: 10, job: 'rail',
    goal: 'See fuel go from tank to flame, and learn why nobody looks for a leak by hand.',
    ask: [choose('A mechanic feels a small sting in a finger near a diesel\'s pipe. There is hardly any blood. What now?', ['A bandage, and go on', 'The emergency room at once, and say that it was a high-pressure injection', 'Wait and see if it swells'], 1, 'The jet is as thin as a needle. Where did the fuel go?', 'Fuel under the skin destroys tissue from inside. It may hurt little at first. Every hour counts.'),
      choose('What decides how much power a diesel makes?', ['How far the throttle lets air in', 'How strong the spark is', 'How much fuel is injected'], 2, 'Which of the three does a diesel not have?', 'The air is not held back. More fuel gives more power.')],
    learned: 'Water out, air out, pressure up. Hot air lights the fuel. Cardboard looks for leaks, never a hand.' }),
  walkLab({ id: 'find-a-glow-plug', module: 'volta.service.glow', title: 'Find a dead glow plug', time: 9, job: 'glow',
    goal: 'Use two kinds of measurement to find one broken heater out of four.',
    ask: [{ kind: 'answer', text: 'How much current does one glow plug take at this moment?', make: rand => ({ volts: 12, ohms: pick([0.8, 1, 1.5], rand) }), show: b => `Voltage at the plug: ${b.volts} V. Its resistance: ${b.ohms} Ω.`, unit: 'A', tol: 0.02, want: b => b.volts / b.ohms, work: b => `${b.volts} ÷ ${b.ohms} = ${num(b.volts / b.ohms)} A`, hint: 'Ohm\'s law: volts divided by ohms.' },
      choose('All four plugs measure well, and none of them gets hot. What do you check?', ['The injectors', 'The voltage at the relay output with the key on', 'The compression'], 1, 'What does a good heater still need?', 'Good plugs without power stay cold. Relay, fuse, wiring, and the order from the computer.')],
    learned: 'Power first, then each plug alone. The proof is the next cold start.' }),
  walkLab({ id: 'clean-a-soot-filter', module: 'volta.service.aftertreatment', title: 'Clean a diesel\'s soot filter', time: 10, job: 'soot',
    goal: 'Burn the soot out of a filter safely, and find out why it filled up.',
    ask: [choose('The soot filter of this van is clean again. What should its driver change?', ['Switch the engine off as soon as the fan runs', 'Use a thicker oil', 'Take a longer drive now and then, so that the cleaning can finish'], 2, 'Why were the last cleanings broken off?', 'The filter cleans itself on a steady drive. Short trips in town stop it each time.'),
      choose('The filter was cleaned twice in a week, and it is full again. What does that say?', ['The filter is bad', 'The engine makes too much soot', 'It needs more DEF'], 1, 'Where does the soot come from?', 'Look for the reason in the engine: an injector, a boost leak, a stuck EGR valve.')],
    learned: 'Oil, place, then heat. Soot burns, ash stays. DEF goes only under the blue cap.' }),
  walkLab({ id: 'diesel-no-start', module: 'volta.service.diesel-diag', title: 'Find out why a diesel does not start', time: 10, job: 'nostart',
    goal: 'Let smoke, cranking speed and rail pressure lead you to a cheap hose, past an expensive pump.',
    ask: [choose('Another diesel cranks, does not start, and sends out thick white smoke. What fits?', ['No fuel gets in', 'Fuel gets in and does not burn', 'Too little oil'], 1, 'White smoke is fuel in tiny drops. So did it arrive?', 'Fuel arrives, but it is too cold in there: glow plugs, compression, or a crank that turns too slowly.'),
      choose('Black smoke under full gas. Which pair of suspects fits?', ['Too much fuel, or too little air', 'Coolant in a cylinder, or water in the fuel', 'Worn rings, or too much oil'], 0, 'Black is soot. What makes soot?', 'Soot forms when there is not enough air for the fuel: a blocked air filter, a boost leak, a leaking injector.')],
    learned: 'Free checks, smoke, two numbers, low side, and only then the high side.' }),
  {
    id: 'free-build', module: null, title: 'Free build', time: 0,
    goal: 'An open board with every part and no instructions. Try your own ideas.',
    setup: () => makeBoard({ parts: [battery, sw, R('R1', 470), R('R2', 1000), R('R3', 2200), { id: 'D1', type: 'led' }, { id: 'L1', type: 'lamp', ohms: 150, watts: V * V / 150 }, { id: 'C1', type: 'capacitor', farads: 1e-3 }] }),
    steps: [],
  },
];
for (const l of LABS) l.setup ||= rand => l.steps[0].board(rand);
export const labById = id => LABS.find(l => l.id === id);
export const labFor = moduleId => LABS.find(l => l.module === moduleId);
/** The step whose board step i is done on. */
export const stationOf = (lab, i) => { while (i > 0 && !lab.steps[i]?.board) i--; return i; };

/** What a step's test gets to see. measured collects the parts read on ohms or continuity so far. */
export function context(board, measured = new Set()) {
  const view = board.house ? { ...look(board), house: flows(board.house) } : look(board), { red, black } = board.meter;
  const across = id => {
    const a = view.net[`${id}.a`], b = view.net[`${id}.b`], r = view.net[red], k = view.net[black];
    return a !== b && ((r === a && k === b) || (r === b && k === a));
  };
  if ((board.meter.mode === 'ohms' && view.meter.kind === 'value') || (board.meter.mode === 'cont' && /value|open/.test(view.meter.kind))) for (const p of board.parts) if (across(p.id)) measured.add(p.id);
  return { board, view, across, measured };
}
