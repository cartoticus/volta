/* Three models for the second set of master electrician theory labs: lockout, a motor starter with one fault, and a
   house with a generator. Study only: they show what follows from what, never how to work on real equipment. No DOM. */

/* ---- a conveyor with two supplies and a drive that stays charged ---- */
export const LOCK = { main: 480, control: 120, stored: 680 };      // volts; the last is DC, on the capacitors inside the drive
export const POINTS = { proof: 'known live source', motor: 'motor terminals', drive: 'capacitors in the drive', control: 'control terminals' };
export const makeLock = (over = {}) => ({ traced: false, running: true, main: true, control: true, locked: { main: false, control: false }, charged: true, tried: false, tests: [], point: '', ...over });
export function lockVolts(l, point) {
  if (point === 'proof') return LOCK.control;
  if (point === 'motor') return l.main ? LOCK.main : 0;
  if (point === 'drive') return l.main || l.charged ? LOCK.stored : 0;
  return l.control ? LOCK.control : 0;
}
const NAMES = { main: '480 V switch', control: '120 V switch' };
/** Why a step may not be taken yet, or '' if it may. Stop and trace are always allowed. */
export function refusal(l, what) {
  const [verb, which] = what.split(':');
  if (verb === 'switch') {
    if (l.locked[which]) return `The ${NAMES[which]} is locked open. That is what the lock is for.`;
    if (!l.traced) return 'You do not know yet what else feeds this machine. Trace the sources first.';
    if (l.running && l[which]) return 'The conveyor is running. Stop it with its own button first, so that nothing is left halfway.';
  }
  if (verb === 'lock') {
    if (!l.traced) return 'A lock on one switch means little while you do not know how many there are. Trace the sources first.';
    if (l.main || l.control) return `The ${NAMES[l.main ? 'main' : 'control']} is still closed. A lock has to hold it open.`;
    if (l.locked.main && l.locked.control) return 'Both switches already have your lock.';
  }
  if (verb === 'wait') {
    if (l.main) return 'With the 480 V switch closed, the capacitors stay charged however long you wait.';
    if (!l.locked.main) return 'Someone could close the switch and charge them again. Lock it first.';
    if (!l.charged) return 'They have run down already.';
  }
  if (verb === 'try') {
    if (l.running) return 'It is running. Stop it first.';
    if (l.charged) return 'There is still energy stored in the drive. Let it run down first.';
    if (!l.locked.main) return 'With no lock on, a try proves nothing about the next minute. Lock first.';
  }
  return '';
}
/** Takes a step and says what happened. A refused step changes nothing. */
export function lockStep(l, what) {
  const no = refusal(l, what); if (no) return { ok: false, text: no };
  const [verb, which] = what.split(':'); l.tests = []; l.point = '';
  if (verb === 'trace') { l.traced = true; return { ok: true, text: 'Two supplies: 480 V from the switch on the wall, and 120 V for the controls from a panel in the hall. The drive also stores energy in its capacitors.' }; }
  if (verb === 'stop') { l.running = false; return { ok: true, text: 'The conveyor stands still. Everything in it is as live as before.' }; }
  l.tried = verb === 'try';
  if (verb === 'switch') { l[which] = !l[which]; if (l.main) l.charged = true; return { ok: true, text: `The ${NAMES[which]} is ${l[which] ? 'closed' : 'open'}.` }; }
  if (verb === 'lock') { l.locked = { main: true, control: true }; return { ok: true, text: 'Your lock and your tag are on both switches. You have the only key.' }; }
  if (verb === 'wait') { l.charged = false; return { ok: true, text: 'Several minutes have passed. The capacitors have run down.' }; }
  return { ok: true, text: l.main && l.control ? 'The conveyor starts.' : 'You press Start, and nothing moves. The control is back to off.' };
}
export function testPoint(l, point) { l.point = point; l.tests.push(point); return lockVolts(l, point); }
/** Is it proven dead? The tester is proven, all three places read zero, and the tester is proven again, with nothing changed in between. */
export function proven(l) {
  const first = l.tests.indexOf('proof'), last = l.tests.lastIndexOf('proof'), between = l.tests.slice(first + 1, last);
  return first >= 0 && last > first && ['motor', 'drive', 'control'].every(p => between.includes(p) && lockVolts(l, p) === 0);
}

/* ---- a three-wire motor starter with one fault ---- */
export const CONTROL = { volts: 120, line: 480 };
export const STARTER_FAULTS = { fuse: 'The control fuse has blown', stop: 'The Stop button does not conduct', start: 'The Start button does not conduct', coil: 'The coil is broken', overload: 'The overload relay has tripped', seal: 'The seal-in contact does not conduct', stuck: 'The Start button is stuck in', welded: 'The main contacts have welded' };
export const makeStarter = (fault = '', over = {}) => { const s = { fault, start: false, stop: false, pulled: false, ran: false, dropped: false, point: 0, ...over }; settleStarter(s); return s; };
/** Which contacts conduct now. Start and its seal-in contact are side by side. */
export const contacts = s => ({ fuse: s.fault !== 'fuse', stop: !s.stop && s.fault !== 'stop', start: s.fault === 'stuck' || (s.start && s.fault !== 'start'), seal: s.pulled && s.fault !== 'seal', coil: s.fault !== 'coil', overload: s.fault !== 'overload' });
/** Lets the coil pull in or drop out until nothing changes. */
export function settleStarter(s) {
  for (let i = 0; i < 4; i++) { const c = contacts(s), pulled = c.fuse && c.stop && (c.start || c.seal) && c.coil && c.overload; if (pulled === s.pulled) break; s.pulled = pulled; }
  if (s.pulled) s.ran = true; else if (s.ran) s.dropped = true;
  return s;
}
export const motorRuns = s => s.pulled || (s.fault === 'welded' && s.ran);
/** Volts from a point to the neutral side: 1 after the fuse, 2 after Stop, 3 after Start, 4 between the coil and the overload contact. */
export function starterVolts(s, point) {
  const c = contacts(s), v1 = c.fuse ? CONTROL.volts : 0, v2 = c.stop ? v1 : 0, v3 = c.start || c.seal ? v2 : 0, v4 = c.coil && !c.overload ? v3 : 0;
  return [0, v1, v2, v3, v4][point];
}

/* ---- a house, a street and a generator ---- */
export const STREET = 7200;
export const makeTransfer = (kind, over = {}) => ({ kind, utility: true, gen: false, main: true, inlet: false, pos: 'utility', clash: false, ...over });
/** What feeds the house, and what is on the wires in the street. */
export function feeds(t) {
  const toStreet = t.kind === 'switch' ? t.pos === 'utility' : t.main, toGen = t.kind === 'switch' ? t.pos === 'generator' : t.inlet, u = t.utility && toStreet, g = t.gen && toGen;
  return { house: u && g ? 'both' : u ? 'utility' : g ? 'generator' : 'nothing', street: t.utility ? 'utility' : g && toStreet ? 'backfeed' : 'dead' };
}
/** Flips one thing. An interlock refuses what would join the two sources, and so does the transfer switch by its shape. */
export function flipTransfer(t, what) {
  if (t.kind === 'interlock' && ((what === 'main' && !t.main && t.inlet) || (what === 'inlet' && !t.inlet && t.main))) return `The metal slide blocks it. Turn off the ${what === 'main' ? 'generator breaker' : 'main breaker'} first.`;
  if (what.startsWith('pos:')) t.pos = what.slice(4); else t[what] = !t[what];
  if (feeds(t).house === 'both') { t.clash = true; t.gen = false; return 'The generator and the utility were joined, out of step. The generator is wrecked and has stopped.'; }
  if (what === 'gen') t.clash = false;
  return '';
}
