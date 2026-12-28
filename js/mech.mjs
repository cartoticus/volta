/* The models behind the mechanical starter set: a scale, a free-body diagram, a beam, three simple machines, a bar in a
   testing machine, a material for a job, a bolted joint, and a part to inspect. No DOM. The numbers are for learning. */

export const G = { earth: 9.8, moon: 1.6 }, LB = 4.45;                                   // N per kg, and N in one pound of force
export const round = (x, digits = 0) => Number(x.toFixed(digits));
export const comma = x => Number(x).toLocaleString('en-US');

/* ---- a scale ---- */
export const makeScale = (over = {}) => ({ mass: 5, place: 'earth', tool: 'spring', unit: 'N', ...over });
export const weightOf = s => s.mass * G[s.place];
/** What the scale shows. A balance compares masses, so gravity drops out. */
export const scaleReads = s => (s.tool === 'balance' ? { value: s.mass, unit: 'kg' } : { value: round(s.unit === 'lb' ? weightOf(s) / LB : weightOf(s), 1), unit: s.unit });

/* ---- a free-body diagram ---- */
/** Each force: its name, whether it belongs, why (not), and its arrow from (x, y) on the object along (dx, dy). */
export const SCENES = {
  lamp: { name: 'the lamp', words: 'A lamp hangs still from a cord.', forces: {
    weight: ['Weight, down', true, '', 0, 26, 0, 44], cord: ['Pull of the cord, up', true, '', 0, -26, 0, -44],
    hook: ['Pull of the hook in the ceiling', false, 'The hook holds the cord. It does not touch the lamp.', 14, -26, 0, -36], floor: ['Push of the floor, up', false, 'The lamp does not touch the floor.', -14, 26, 0, -20] } },
  crate: { name: 'the crate', words: 'Someone pushes a heavy crate to the right. It does not move.', forces: {
    weight: ['Weight, down', true, '', 0, 26, 0, 44], floor: ['Push of the floor, up', true, '', 0, -26, 0, -44], hand: ['Push of the hands, right', true, '', -74, 0, 44, 0], friction: ['Friction, left', true, '', -26, 22, -44, 0],
    down: ['Push of the crate on the floor', false, 'That force acts on the floor. Our object is the crate.', 16, 26, 0, 36], motion: ['Force of motion, right', false, 'Nothing gives that force. And the crate is not even moving.', 26, 0, 44, 0] } },
  magnet: { name: 'the magnet', words: 'A magnet sticks to the side of a steel door, and does not slide. The door is on its left.', forces: {
    weight: ['Weight, down', true, '', 0, 26, 0, 44], pull: ['Magnetic pull, toward the door', true, '', -26, 8, -44, 0], door: ['Push of the door, away from it', true, '', 26, 8, 44, 0], friction: ['Friction, up', true, '', 0, -26, 0, -44],
    glue: ['Stickiness', false, 'Name the thing that pushes or pulls. The magnetic pull and the friction do the work here.', -26, -12, -36, 0], slide: ['Friction, down', false, 'Friction acts against the slide that would start. That slide would be down.', 14, 26, 0, 36] } },
  sled: { name: 'the sled', words: 'A sled slides to the right over snow and slows down. Nobody pulls it any more.', forces: {
    weight: ['Weight, down', true, '', 0, 26, 0, 44], snow: ['Push of the snow, up', true, '', 0, -26, 0, -44], friction: ['Friction, left', true, '', -26, 22, -44, 0],
    motion: ['Force of motion, right', false, 'Speed is not a force. Nothing pushes the sled forward, and that is why it slows down.', 26, 0, 44, 0], rope: ['Pull of the rope, right', false, 'Nobody pulls the rope any more.', 26, -14, 36, 0] } },
};
export const makeScene = (scene, over = {}) => ({ scene, on: [], checked: false, ...over });
/** What is wrong with the diagram, or '' when it is right. An arrow too many is named; a missing one is only counted. */
export function sceneFault({ scene, on }) {
  const { forces, name } = SCENES[scene], extra = on.find(id => !forces[id][1]), missing = Object.keys(forces).filter(id => forces[id][1] && !on.includes(id)).length;
  if (extra) return `“${forces[extra][0]}” does not belong. ${forces[extra][2]}`;
  return missing ? `Every arrow belongs, but ${missing === 1 ? 'one is' : `${missing} are`} missing. What else touches or pulls ${name}?` : '';
}

/* ---- a beam: coins on a pivot, two forces on a pivot, or a shelf on two brackets ---- */
export const makeBeam = (over = {}) => ({ mode: 'coins', leftCoins: 3, leftMark: 4, coins: 1, mark: 1, ...over });
/** Above zero when the right side goes down. */
export const tipOf = b => b.coins * b.mark - b.leftCoins * b.leftMark;
export const holdForce = b => b.left * b.leftArm / b.rightArm;
/** What each bracket of a shelf carries. at is the distance of the load from the left bracket. */
export const brackets = ({ load, at, span }) => { const right = load * at / span; return { left: load - right, right }; };

/* ---- simple machines, without friction ---- */
export const LEVER = 2;                                                                   // meters
export const makeMachine = (kind, over = {}) => ({ kind, ...{ lever: { load: 240, pivot: 1 }, pulley: { load: 120, parts: 1 }, gears: { teeth: 12, driven: 12, rpm: 600, torque: 2, idler: false } }[kind], ...over });
export const leverEffort = m => m.load * m.pivot / (LEVER - m.pivot);
export const ropePull = m => m.load / m.parts;
export const gearsOut = m => { const ratio = m.driven / m.teeth; return { ratio, rpm: m.rpm / ratio, torque: m.torque * ratio, same: m.idler }; };

/* ---- a bar in a testing machine ---- */
export const METALS = { steel: { name: 'Steel', E: 30e6, yields: 35000 }, aluminum: { name: 'Aluminum', E: 10e6, yields: 40000 } };      // psi
export const BAR = 100;                                                                   // inches long
export const makeBar = (over = {}) => ({ metal: 'steel', area: 0.2, load: 0, worst: 0, ...over });
/** worst is the highest stress this bar has seen: past yield, part of the stretch stays. */
export function barView(b) {
  const { E, yields } = METALS[b.metal], stress = b.load / b.area, worst = Math.max(b.worst, stress), kept = Math.max(0, worst - yields) / (E / 20) * BAR;
  return { stress, kept, stretch: stress / E * BAR + kept, factor: stress ? yields / stress : Infinity, yielded: kept > 0 };
}

/* ---- a material for a job ---- */
/** density in g/cm³, stiffness in GPa, yield strength in MPa. Typical values for one grade of each. */
export const MATERIALS = {
  steel: { name: 'Plain steel', density: 7.8, stiff: 210, yields: 200, rusts: true, tough: true },
  stainless: { name: 'Stainless steel', density: 7.8, stiff: 210, yields: 240, tough: true },
  aluminum: { name: 'Strong aluminum', density: 2.7, stiff: 70, yields: 500, tough: true },
  nylon: { name: 'Nylon', density: 1.1, stiff: 3, yields: 40, tough: true, insulates: true },
  glass: { name: 'Glass', density: 2.5, stiff: 65, yields: 0, clear: true, insulates: true },
  spruce: { name: 'Spruce wood', density: 0.6, stiff: 9, yields: 48, tough: true, swells: true, insulates: true },
};
export const JOBS = {
  boat: { words: 'A bracket on a boat. It gets wet every day, and it has to give as little as possible under its load.', needs: [['Stands water', m => !m.rusts && !m.swells], ['Stiffer than 150 GPa', m => m.stiff > 150], ['Survives a knock', m => m.tough]], best: 'stainless' },
  drone: { words: 'An arm for a drone. It has to be light, and a hard landing must not leave it bent.', needs: [['Lighter than 3 g/cm³', m => m.density < 3], ['Yields above 300 MPa', m => m.yields > 300], ['Survives a knock', m => m.tough]], best: 'aluminum' },
  knob: { words: 'A knob beside open 12 V terminals, in a damp shed. It gets dropped, and it carries almost no load.', needs: [['Blocks electricity', m => m.insulates], ['Stands water', m => !m.rusts && !m.swells], ['Survives a knock', m => m.tough]], best: 'nylon' },
  glider: { words: 'The frame of a model glider, flown on dry days. It has to be as light as possible, and stiffer than plastic.', needs: [['Lighter than 1 g/cm³', m => m.density < 1], ['Stiffer than 5 GPa', m => m.stiff > 5], ['Survives a knock', m => m.tough]], best: 'spruce' },
};
export const makeJob = (job, over = {}) => ({ job, pick: '', ...over });
export const judge = j => JOBS[j.job].needs.map(([need, ok]) => ({ need, ok: ok(MATERIALS[j.pick]) }));
export const fits = j => !!j.pick && judge(j).every(x => x.ok);

/* ---- one 1/2-13 bolt that clamps a bracket ---- */
export const BOLT = { size: 0.5, area: 0.1419 }, K = { dry: 0.2, oiled: 0.15 }, PROOF = { 2: 55000, 5: 85000, 8: 120000 };      // inches, in², psi
export const TORQUES = [0, 25, 50, 75, 100], SIDE = 1500, GRIP = 0.2;                     // ft·lb, the push sideways in lb, and friction between the faces
export const makeBolt = (over = {}) => ({ torque: 0, oiled: false, grade: 5, ...over });
export const clampOf = b => b.torque * 12 / (K[b.oiled ? 'oiled' : 'dry'] * BOLT.size);
export function boltView(b) {
  const clamp = clampOf(b), limit = PROOF[b.grade] * BOLT.area, grip = clamp * GRIP;
  return { clamp, limit, grip, slides: grip < SIDE, spoiled: clamp > limit };
}

/* ---- a part to inspect ---- */
/** Each size: name, target, how far under and how far over it may be. */
export const SIZES = { width: ['Width', 60, 0.3, 0.3], hole: ['Hole', 8, 0, 0.2], thick: ['Thickness', 5, 0.1, 0.1], place: ['Hole position', 20, 0.2, 0.2] };
export const limitsOf = id => { const [, size, under, over] = SIZES[id]; return [round(size - under, 2), round(size + over, 2)]; };
const inside = { width: [59.8, 60.25, 60.3], hole: [8.05, 8.1, 8.2], thick: [4.95, 5.05, 5.1], place: [19.85, 20.1, 20.2] }, outside = { width: [59.6, 60.4], hole: [7.95, 8.25], thick: [4.85, 5.15], place: [19.7, 20.3] };
/** A part with one bad size, or with none when bad is ''. */
export function makePart(bad = '', rand = Math.random) {
  const from = list => list[Math.floor(rand() * list.length)];
  return { at: '', sizes: Object.fromEntries(Object.keys(SIZES).map(id => [id, from(id === bad ? outside[id] : inside[id])])) };
}
export const badSize = p => Object.keys(SIZES).find(id => { const [low, high] = limitsOf(id); return p.sizes[id] < low - 1e-9 || p.sizes[id] > high + 1e-9; }) || '';
