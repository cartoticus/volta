/* The switch between everything, electrical, automotive and mechanical. It only changes what is listed:
   gates, prerequisites, credit and due reviews work the same either way.

   Content carries tracks: the views it is listed in besides Everything. "shared" means all of
   them, and so does having no tracks. Automotive is a part of electrical, so a vehicle topic
   carries both. */
import { state, save } from './arc.mjs';

export const FOCUS = { all: 'Everything', electrical: 'Electrical', automotive: 'Automotive', mechanical: 'Mechanical' };
export const focus = () => (state.focus in FOCUS ? state.focus : 'all');
export function setFocus(name) { if (name in FOCUS) { state.focus = name; save(); } }
export const inFocus = (item, to = focus()) => to === 'all' || !item.tracks?.length || item.tracks.includes('shared') || item.tracks.includes(to);

/* The college theory track is optional. It is listed only after the learner adds it, and only that:
   its gates, credit and due reviews work the same whether it is listed or not. */
export const isTheory = m => m.dag_branch.startsWith('ee.theory');
export const theoryOn = () => state.theory === true;
export function setTheory(on) { state.theory = on; save(); }

/* The mechanical starter set is a track of its own: a beginner can start there without any electrical lesson. */
export const isMech = m => m.dag_branch.startsWith('me.');

/* The automotive service lessons: how the mechanical side of a car is looked after. Theory, with walkthroughs on the screen. */
export const isService = m => m.dag_branch.startsWith('auto.');

/* The master electrician lessons are listed unless the learner hides the ones still waiting for a qualified reviewer.
   The switch is saved on this device only, like everything else here. Which lessons it holds back is arc.held(). */
export const isMaster = m => m.dag_branch === 'ee.master';
export const hidingUnreviewed = () => state.hideUnreviewed === true;
export function setHiding(on) { state.hideUnreviewed = on; save(); }

/* Show only what changed from the 2023 to the 2026 code. It changes what is listed, never what is earned. */
export const changesOnly = () => state.changesOnly === true;
export function setChangesOnly(on) { state.changesOnly = on; save(); }

/* The glossary file is written elsewhere and replaced whole, so automotive terms are picked here,
   by topic, with a few terms picked out of topics that are mostly about something else. */
const TOPICS = new Set(['Automotive electrical', 'Electricity basics', 'Circuits and analysis', 'Components',
  'Semiconductors and analog electronics', 'Measurement and troubleshooting', 'Magnetism and electromagnetics',
  'Building, soldering and repair', 'Engineering foundations']);
const TERMS = new Set(['electric-shock', 'ground', 'fuse', 'circuit-breaker', 'overload', 'overcurrent', 'ground-fault', 'arc-flash',
  'lockout-tagout', 'live-dead-live-test', 'isolation', 'personal-protective-equipment', 'awg', 'ampacity', 'bonding', 'splice',
  'insulation-rating', 'ip-rating', 'interrupting-rating', 'wire-connector', 'wire-stripper', 'stranded-wire',
  'amp-hour', 'state-of-charge', 'depth-of-discharge', 'c-rate', 'lithium-ion-battery', 'battery-management-system', 'fuel-cell',
  'sine-wave', 'frequency', 'hertz', 'period', 'amplitude', 'peak-to-peak', 'rms', 'three-phase-power', 'turns-ratio', 'primary-winding',
  'secondary-winding', 'electric-motor', 'generator', 'stator', 'rotor', 'armature', 'commutator', 'brushless-motor', 'stepper-motor',
  'inrush-current', 'efficiency', 'busbar', 'signal', 'noise', 'sampling-rate', 'sensor', 'transducer', 'actuator', 'thermocouple',
  'encoder', 'proximity-sensor', 'open-loop-control', 'closed-loop-control', 'setpoint', 'analog-signal', 'digital-signal', 'binary', 'bit',
  'byte', 'hexadecimal', 'logic-level', 'pull-up-resistor', 'microcontroller', 'adc', 'pwm', 'duty-cycle', 'firmware', 'eeprom', 'ram',
  'flash-memory', 'baud-rate', 'internal-combustion-engine', 'four-stroke-cycle', 'compression-ratio', 'air-fuel-ratio', 'thermostat',
  'stored-energy']);
const NOT = new Set(['breadboard', 'gerber-file']);
export function termInFocus(term, to = focus()) {
  if (to === 'all') return true;
  if (to === 'electrical') return term.f !== 'mechanical';
  if (to === 'mechanical') return term.f !== 'electrical' || term.d === 'Electricity basics';   // goes with the shared lessons
  return term.lvl !== 'a' && !NOT.has(term.slug) && (TOPICS.has(term.d) || TERMS.has(term.slug));
}
export const AUTOMOTIVE_TERMS = [...TERMS, ...NOT];      // for the test that every slug still exists
export const AUTOMOTIVE_TOPICS = [...TOPICS];
