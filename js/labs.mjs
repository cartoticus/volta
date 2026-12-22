/* The labs: one for each lesson, on a board the learner wires. No DOM.
   A lab is {id, module, title, time, goal, setup(rand), steps, learned, real}.
   Steps are done in order:
     do     - test(ctx) looks at the board itself, so any wiring that works is accepted
     answer - a number with a unit; want(board) is the right value, work(board) shows how
     choice - options(board) and want(board)
   A lab can also be a row of stations: a step with board(rand) puts its own board on the bench,
   which stays until the next step that has one. at names a station so a link can open it, and
   use is said when the step is done.
   ctx is {board, view, across(partId), measured}.

   Voltage rule: hands-on work stays at 24 V DC or below. Anything above that is theory: true,
   which shows the voltage warning, and has no real section. */
import { makeBoard, look, glow, partOf } from './board.mjs';
import { encodeOhms, formatOhms } from './circuit.mjs';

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
/** A loop with the load's return wire missing, for the meter to bridge. */
const gap = load => makeBoard({ parts: [battery, sw, load], wires: ['BAT1.a S1.a', `S1.b ${load.id}.a`] });
const mainsBoard = closed => makeBoard({ parts: [{ id: 'OUT1', type: 'outlet', volts: 120 }, sw, { id: 'L1', type: 'lamp', ohms: 240, watts: 60 }], closed, wires: ['OUT1.a S1.a', 'S1.b L1.a', 'L1.b OUT1.b'] });
const flipped = (board, closed) => { const b = { ...board, closed }; return { b, view: look(b) }; };
const litWhen = (board, closed) => { const { b, view } = flipped(board, closed); return glow(b, view, 'L1') > 0.8; };
const batteryOff = b => ['BAT1.a', 'BAT1.b'].some(t => !b.wires.some(w => w.a === t || w.b === t));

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
  const view = look(board), { red, black } = board.meter;
  const across = id => {
    const a = view.net[`${id}.a`], b = view.net[`${id}.b`], r = view.net[red], k = view.net[black];
    return a !== b && ((r === a && k === b) || (r === b && k === a));
  };
  if ((board.meter.mode === 'ohms' && view.meter.kind === 'value') || (board.meter.mode === 'cont' && /value|open/.test(view.meter.kind))) for (const p of board.parts) if (across(p.id)) measured.add(p.id);
  return { board, view, across, measured };
}
