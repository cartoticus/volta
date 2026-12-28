/* The models behind the security camera lessons, labs and gates: a shop seen from above, one cable from a camera to its
   recorder, a 12 V cable run, and a small system with one fault. No DOM. Distances are in feet. */

/* ---- where a camera goes ---- */
export const LENSES = [2.8, 4, 6, 12];                                                    // focal length, mm
export const CHIP = 4.8, ACROSS = 1920;                                                  // width of a 1/3 in. sensor in mm, and the pixels across a 1080p picture
export const LEVELS = [[80, 'identify a stranger'], [40, 'recognize someone you know'], [20, 'see what someone is wearing'], [8, 'notice that someone is there'], [0, 'see almost nothing']];      // pixels per foot
export const widthAt = (feet, lens) => feet * CHIP / lens;
export const perFoot = (feet, lens) => ACROSS / widthAt(feet, lens);
export const levelOf = px => LEVELS.find(([n]) => px >= n - 1e-9)[1];

export const SHOP = { w: 40, d: 30, fitting: [0, 0, 9, 9] };                              // the glass front is along y = 0; the fitting rooms are a corner
export const PLACES = { left: ['Left wall', 0, 20], back: ['Back wall', 20, 30], frontLeft: ['Front, left of the door', 10, 1.5], frontRight: ['Front, right corner', 38, 2] };
export const TARGETS = { counter: ['the counter', 30, 20], door: ['the door', 20, 0] };
export const makeSite = (over = {}) => ({ place: 'left', lens: 2.8, target: 'counter', ...over });
const turnTo = (dx, dy) => Math.atan2(dy, dx), apart = (a, b) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** What the camera gets: how far, how wide, how fine, and whether it looks into the light or into the fitting rooms. */
export function siteView(s) {
  const [, x, y] = PLACES[s.place], [, tx, ty] = TARGETS[s.target], aim = turnTo(tx - x, ty - y), half = Math.atan(CHIP / 2 / s.lens), feet = Math.hypot(tx - x, ty - y), px = perFoot(feet, s.lens);
  const [x1, y1, x2, y2] = SHOP.fitting, spots = Array.from({ length: 361 }, (_, i) => [x1 + (x2 - x1) * (i % 19) / 18, y1 + (y2 - y1) * Math.floor(i / 19) / 18]);
  return { feet, width: widthAt(feet, s.lens), px, level: levelOf(px), aim, half,
    dark: s.target === 'door' && apart(aim, -Math.PI / 2) < Math.PI / 3,                  // the bright street is behind the face
    prying: spots.some(([a, b]) => apart(turnTo(a - x, b - y), aim) <= half) };
}

/* ---- one cable from a camera to its recorder ---- */
export const CABLES = { coax: 'RG-59 coax with a power pair', tv: 'Cable-TV coax with a steel center', cat: 'Cat5e network cable, solid copper', clad: 'Cat5e network cable, copper-clad aluminum' };
export const ENDS = { bnc: 'BNC plugs', rj45: 'RJ45 plugs', balun: 'A balun at each end' };
export const REACH = { coax: 1000, balun: 650, net: 328 };
export const POE = { low: 44, high: 57 };                                                 // volts DC at the source
export const makeLink = (over = {}) => ({ camera: 'coax', feet: 300, cable: '', ends: '', middle: false, ...over });
/** Does a picture arrive, and if not, why? */
export function linkResult(l) {
  const no = why => ({ ok: false, why }), net = l.camera === 'net', data = /cat|clad/.test(l.cable);
  if (!l.cable || !l.ends) return no('Choose a cable and what goes on its ends.');
  if (l.ends === 'bnc' && data) return no('A BNC plug is made for coax. It does not fit a cable with four twisted pairs.');
  if (l.ends !== 'bnc' && !data) return no(`${l.ends === 'rj45' ? 'An RJ45 plug' : 'A balun'} is made for twisted pairs. It does not fit coax.`);
  if (net) {
    if (l.ends !== 'rj45') return no('A network camera has an RJ45 jack, and so does the switch.');
    if (l.cable === 'clad') return no('The camera keeps restarting. Aluminum has more resistance than copper, and too little power gets through.');
    const run = l.middle ? l.feet / 2 : l.feet;
    return run > REACH.net ? no(`No link. This is ${run} ft without a stop, and the limit is ${REACH.net} ft.`) : { ok: true, why: 'Pictures and power arrive on one cable.' };
  }
  if (l.ends === 'rj45') return no('This camera and its recorder have BNC jacks. An RJ45 plug does not fit them.');
  if (l.middle) return no('A network switch cannot pass on the signal of a coax camera.');
  if (l.cable === 'tv') return no('The picture is weak and unsteady. A steel center has too much resistance for this signal.');
  const most = l.ends === 'balun' ? REACH.balun : REACH.coax;
  return l.feet > most ? no(`The picture is too weak. The limit here is ${most} ft.`) : { ok: true, why: l.ends === 'balun' ? 'The baluns carry the picture over one twisted pair. Power needs its own pair or its own cable.' : 'The picture arrives on the coax, and the power on the pair beside it.' };
}

/* ---- a 12 V cable run ---- */
export const SUPPLY_V = 12, LEAST = 10.8;                                                 // volts; 10% may be lost
export const WIRES = { 16: 4.0, 18: 6.4, 20: 10.2, 22: 16.1 };                           // AWG and ohms for each 1,000 ft of one wire
export const dropOf = (feet, awg, amps) => 2 * feet / 1000 * WIRES[awg] * amps;
export const makeRun = (over = {}) => ({ feet: 240, awg: 20, day: 0.2, night: 0.5, dark: false, ...over });
export function runView(r) { const amps = r.dark ? r.night : r.day, drop = dropOf(r.feet, r.awg, amps), volts = SUPPLY_V - drop; return { amps, drop, volts, works: volts >= LEAST }; }
/** The thinnest wire that is good enough at night, or 0. A higher gauge number is a thinner wire. */
export const thinnest = r => Math.max(0, ...Object.keys(WIRES).map(Number).filter(w => SUPPLY_V - dropOf(r.feet, w, r.night) >= LEAST));

/* ---- a system with one fault ---- */
export const FAULTS_CCTV = { fuse: 'The fuse in the supply box has blown', power: 'A power wire is broken', joint: 'A bad joint in the power cable', reversed: 'The power wires are swapped at the camera', camera: 'The camera has failed', coax: 'The coax is broken', input: 'The recorder input has failed' };
export const makeSystem = (fault = '', over = {}) => ({ fault, dark: false, spare: false, other: false, lead: false, at: '', day: 0.2, night: 0.5, loop: 1, extra: 4, ...over });
/** The gate's system. Its numbers are not used in the lesson or in the lab. */
export const CCTV_GATE = { fault: 'joint', night: 0.6, loop: 0.5, extra: 3.5 };
/** Volts with everything connected: at the supply box, and at the camera's own plug. */
export function systemVolts(s, at) {
  const box = s.fault === 'fuse' ? 0 : SUPPLY_V; if (at === 'box') return box;
  if (!box || s.fault === 'power') return 0;
  if (s.fault === 'reversed') return -SUPPLY_V;                                           // a camera guarded against this draws nothing
  if (s.fault === 'camera' && !s.spare) return SUPPLY_V;                                  // and neither does a dead one
  return SUPPLY_V - (s.dark ? s.night : s.day) * (s.loop + (s.fault === 'joint' ? s.extra : 0));
}
/** The picture on the monitor. spare is a good camera in place of this one, lead a short test cable, other another input on the recorder. */
export function hasPicture(s) {
  return systemVolts(s, 'camera') >= LEAST && (s.fault !== 'camera' || s.spare) && (s.fault !== 'coax' || s.lead) && (s.fault !== 'input' || s.other);
}
