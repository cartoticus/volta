/* Solder joints drawn from the side, cut through the middle. Strings only, no DOM.
   Used by the soldering lab, the lesson pictures and a gate, so a joint always looks the same. */
import { SOUND, NO_PAD, NO_LEG, LITTLE, MUCH, MOVED, BRIDGE, LIFTED, isLiquid, verdict } from './solder.mjs';

/* The top of the pad is y = 0 and the leg is x = 0. The pad is 56 wide with a hole for the leg. */
const PAD = 28, LEG = 4;
const pad = (w = PAD) => `<path class="sj-pad" d="M${-w} 0H${-LEG - 2}V5H${-w}ZM${LEG + 2} 0H${w}V5H${LEG + 2}Z"/>`;
const leg = (x, top = -44) => `<path class="sj-leg" d="M${x - LEG} 34V${top + 3}Q${x} ${top - 2} ${x + LEG} ${top + 3}V34Z"/>`;
const board = (x1, x2, holes) => `<path class="sj-board" d="${[x1, ...holes.flatMap(h => [h - LEG - 2, h + LEG + 2]), x2].reduce((d, x, i, a) => (i % 2 ? d : `${d}M${x} 5H${a[i + 1]}V24H${x}Z`), '')}"/>`;
const fillet = (w, h, bend = 0.16) => `M${-w} 0Q${-LEG - w * bend} ${-h * 0.14} ${-LEG} ${-h}H${LEG}Q${LEG + w * bend} ${-h * 0.14} ${w} 0Z`;
const SHAPE = {
  [SOUND]: fillet(26, 33),
  [LITTLE]: `M${-LEG - 5} 0Q${-LEG - 1} -2 ${-LEG} -9H${LEG}V0Z`,
  [MUCH]: 'M-27 0C-44 -16 -34 -54 0 -54C34 -54 44 -16 27 0Z',
  [NO_PAD]: 'M-4 -6C-16 -4 -21 -12 -19 -20C-17 -31 -8 -34 -4 -35H4C8 -34 17 -31 19 -20C21 -12 16 -4 4 -6Z',
  [NO_LEG]: 'M-27 0C-27 -13 -20 -19 -14 -17C-10 -15 -9 -8 -9 0ZM27 0C27 -13 20 -19 14 -17C10 -15 9 -8 9 0Z',
  [MOVED]: 'M-26 0L-21 -5L-17 -4L-13 -12L-9 -11L-4 -28H4L8 -15L13 -14L16 -6L21 -7L26 0Z',
};
const crack = '<path class="sj-crack" d="M-20 -2L-14 -6L-11 -4L-6 -14L-4 -12M4 -16L9 -8L13 -9L18 -3"/><path class="sj-grain" d="M-16 -3h.1M-11 -8h.1M-8 -3h.1M-7 -18h.1M7 -21h.1M8 -4h.1M13 -4h.1M12 -10h.1M6 -11h.1"/>';
const solder = (kind, cls = '') => `<path class="sj-solder ${cls}" d="${SHAPE[kind]}"/>`;

/** One finished joint, 120 wide and about 100 high around 0,0. dull: the surface lead-free solder often has. */
export function jointArt(kind, { dull = false } = {}) {
  const shine = '<path class="sj-shine" d="M-15 -4Q-8 -7 -7 -20"/>';
  if (kind === BRIDGE) return `${board(-56, 56, [-24, 24])}<g transform="translate(-24)">${pad(20)}</g><g transform="translate(24)">${pad(20)}</g>${leg(-24)}${leg(24)}
    <path class="sj-solder" d="M-44 0Q-30 -5 -28 -33H-20Q-17 -13 0 -13Q17 -13 20 -33H28Q30 -5 44 0Z"/>`;
  if (kind === LIFTED) return `${board(-56, 56, [0])}<g transform="translate(0 -1) rotate(10 28 4)">${leg(0)}<path class="sj-pad" d="M-28 -1H-6V4H-28ZM6 -1H28V4H6Z"/>${solder(SOUND)}${shine}</g>`;
  return `${board(-56, 56, [0])}${pad()}${leg(0)}${solder(kind, kind === MOVED || dull ? 'dull' : '')}${kind === MOVED ? crack : ''}${kind === SOUND && !dull ? shine : ''}`;
}

/** The joint in the lab, at any moment. */
export function liveArt(j) {
  const now = verdict(j), wet = isLiquid(j);
  const kind = now || (!j.solder ? null : !j.bond.pad ? NO_PAD : !j.bond.leg ? NO_LEG : j.solder < 2 ? LITTLE : j.solder > 3 ? MUCH : SOUND);
  const warm = side => (j.heat[side] >= 2 ? ' hot' : j.heat[side] ? ' warm' : '');
  const iron = j.iron && `<g class="sj-iron" transform="translate(${{ pad: 20, leg: 5, both: 7 }[j.iron]} ${{ pad: -2, leg: -36, both: -4 }[j.iron]})"><path class="tip" d="M0 0L16 -24L24 -18Z"/><path class="rod" d="M16 -24L24 -18L48 -50L40 -56Z"/></g>`;
  if (j.lifted) return j.solder ? jointArt(LIFTED) : `${board(-56, 56, [0])}${j.out ? '' : leg(0)}<g transform="translate(0 -1) rotate(10 28 4)"><path class="sj-pad" d="M-28 -1H-6V4H-28ZM6 -1H28V4H6Z"/></g>`;
  return `${board(-56, 56, [0])}${pad().replace('sj-pad', `sj-pad${warm('pad')}`)}${j.out ? '' : leg(0).replace('sj-leg', `sj-leg${warm('leg')}`)}
    ${kind && !(j.out && kind !== NO_PAD && !j.solder) ? solder(j.out ? NO_LEG : kind, wet ? 'wet' : kind === MOVED ? 'dull' : '') : ''}${kind === MOVED && !j.out ? crack : ''}${iron || ''}`;
}
/** The same joint in words. */
export function liveWords(j) {
  const heat = side => (j.heat[side] >= 2 ? 'hot enough to melt solder' : j.heat[side] ? 'warm' : 'cool');
  const look = { [SOUND]: 'It curves smoothly from the edge of the pad up to the leg.', [NO_PAD]: 'It clings to the leg in a ball, with a gap above the pad.', [NO_LEG]: 'It lies on the pad, with a gap around the leg.', [LITTLE]: 'It is a thin smear on one side, and part of the hole is open.',
    [MUCH]: 'It is a fat ball that hides the leg.', [MOVED]: 'It is rough and cracked.', [LIFTED]: 'One edge of the pad stands up off the board.' };
  return `${j.out ? 'The leg is out.' : `The pad is ${heat('pad')}, and the leg is ${heat('leg')}.`} ${j.lifted ? look[LIFTED] : !j.solder ? 'There is no solder.' : isLiquid(j) ? 'The solder is liquid.' : j.out ? 'Solder is left on the pad.' : `The solder is solid. ${look[verdict(j)] || ''}`}${j.out ? '' : j.held ? '' : ' Nothing is holding the part.'}`;
}
