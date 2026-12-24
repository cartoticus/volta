/* One solder joint, as a model: a leg through a hole in a copper pad, an iron, solder wire and braid.
   Pure functions, no DOM. Every action takes about a second, so nothing here needs quick hands.
   The numbers are round figures for teaching: metal is hot enough after two seconds under the iron,
   and ten seconds on one joint is too long. */

export const SOUND = 'Sound', NO_PAD = 'Not bonded to the pad', NO_LEG = 'Not bonded to the leg', LITTLE = 'Too little solder', MUCH = 'Too much solder',
  MOVED = 'Moved while cooling', BRIDGE = 'Solder bridge', LIFTED = 'Lifted pad';
/** Everything a learner is asked to tell apart. */
export const VERDICTS = [SOUND, NO_PAD, NO_LEG, LITTLE, MUCH, MOVED, BRIDGE, LIFTED];

const HOT = 2, TOP = 4, FLUX = 3, TOO_LONG = 10, ENOUGH = 2, PLENTY = 3, MOST = 6;
export const makeJoint = (over = {}) => ({ iron: null, heat: { pad: 0, leg: 0 }, bond: { pad: false, leg: false }, solder: 0, flux: 0, burn: 0, held: true, moved: false, lifted: false, out: false, ...over });
/** A finished sound joint, cold. */
export const soundJoint = () => makeJoint({ solder: ENOUGH, bond: { pad: true, leg: true } });

const hot = (j, side) => j.heat[side] >= HOT;
export const isLiquid = j => j.solder > 0 && (hot(j, 'pad') || hot(j, 'leg'));

/** What the joint is now, in one of the words above, or null while it is empty, liquid or taken apart. */
export function verdict(j) {
  if (j.lifted) return LIFTED;
  if (j.out || !j.solder || isLiquid(j)) return null;
  if (!j.bond.pad) return NO_PAD;
  if (!j.bond.leg) return NO_LEG;
  if (j.moved) return MOVED;
  return j.solder < ENOUGH ? LITTLE : j.solder > PLENTY ? MUCH : SOUND;
}

function second(j) {
  const was = isLiquid(j);
  for (const side of ['pad', 'leg']) {
    const on = j.iron === side || j.iron === 'both';
    j.heat[side] = on ? Math.min(TOP, j.heat[side] + 1) : Math.max(0, j.heat[side] - 1);
  }
  j.flux = Math.max(0, j.flux - 1);
  j.burn = j.iron ? j.burn + 1 : 0;
  if (j.burn >= TOO_LONG && j.iron !== 'leg') { j.lifted = true; j.iron = null; return 'That was about ten seconds on one joint. The heat broke the glue under the pad, and the pad came away from the board.'; }
  if (isLiquid(j)) {
    if (!was) j.moved = false;                              // melted again, so it can set properly this time
    if (j.flux) for (const side of ['pad', 'leg']) if (hot(j, side)) j.bond[side] = true;
    return '';
  }
  if (was && !j.held) { j.moved = true; return 'The solder set while the part was loose, and the part moved.'; }
  return was ? 'The solder has set.' : '';
}

/** Does one thing for one second, and returns what happened in words. */
export function act(j, what) {
  if (j.lifted) return 'This pad has lifted. Take a new pad and part.';
  if (j.out) return 'The part is out. Take a new pad and part.';
  if (what === 'hold') { j.held = !j.held; if (j.held) return 'The part is held still.'; return isLiquid(j) ? second(j) || 'You let go while the solder is still liquid.' : 'You let go of the part.'; }
  if (/^iron-/.test(what)) {
    j.iron = what.slice(5);
    const said = second(j), place = { pad: 'the pad only', leg: 'the leg only', both: 'the pad and the leg together' }[j.iron];
    return said || `The iron is on ${place}.${j.burn > 1 ? '' : j.iron === 'both' ? ' They start to warm up.' : ' It starts to warm up.'}`;
  }
  if (what === 'off') { j.iron = null; return second(j) || (isLiquid(j) ? 'The iron is off. The solder is still liquid, so keep the part still.' : 'The iron is off.'); }
  if (what === 'wait') { const said = second(j); return said || (isLiquid(j) ? 'The solder is liquid.' : j.iron ? 'The metal is getting hotter.' : 'Nothing changes.'); }
  if (what === 'feed') {
    if (!hot(j, 'pad') && !hot(j, 'leg')) return second(j) || 'The solder wire does not melt. The metal is not hot enough yet.';
    if (j.solder < MOST) j.solder++;
    j.flux = FLUX;
    return second(j) || (hot(j, 'pad') && hot(j, 'leg') ? 'The solder melts and flows onto both the pad and the leg.' : `The solder melts onto the ${hot(j, 'pad') ? 'pad' : 'leg'}, but it does not take to the ${hot(j, 'pad') ? 'leg' : 'pad'}, which is too cold.`);
  }
  if (what === 'braid') {                                    // the iron presses the braid onto the joint, and both come away together
    if (!j.solder) return 'There is no solder here to soak up.';
    j.iron = 'both'; let said = '';
    for (let i = 0; i < 3 && !j.lifted; i++) said = second(j);
    if (j.lifted) return said;
    j.solder = Math.max(0, j.solder - 3); j.iron = null; j.burn = 0; j.moved = false;
    if (!j.solder) j.bond = { pad: false, leg: false };
    j.heat = { pad: 1, leg: 1 };
    return j.solder ? 'The braid soaked up some solder and turned silver. Some is left. Use a fresh piece of braid.' : 'The braid soaked up the solder and turned silver. The hole is clear.';
  }
  if (what === 'pull') {
    if (isLiquid(j) || !j.solder) { j.out = true; j.iron = null; return j.solder ? 'The leg slides out while the solder is liquid. The hole is still full of solder.' : 'The leg slides out easily, and the pad is still flat on the board.'; }
    if (j.bond.pad) { j.lifted = true; j.iron = null; return 'The solder was still solid. The pull went into the pad, and tore it off the board.'; }
    j.out = true; return 'The leg pulls straight out. The solder never held it to the pad.';
  }
  return '';
}
