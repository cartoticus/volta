/* A breadboard on top of the lab board: parts' legs and jumpers go in holes, and the metal strips under
   the holes do the joining. Pure functions, no DOM.

   Holes are "a1" to "j14", and "+1" to "+14" and "-1" to "-14" on the two rails. Each strip is a point on
   the board (see board.mjs): "plus", "minus", "5a-e", "5f-j". The battery pack, with its own switch S1, is
   already on the rails. */
import { makeBoard, nets, terminals } from './board.mjs';

export const ROWS = 14, COLS = 'abcdefghij';
const rows = Array.from({ length: ROWS }, (_, i) => i + 1);
export const HOLES = rows.flatMap(n => ['+', '-', ...COLS].map(c => c + n));
export const stripOf = hole => ({ '+': 'plus', '-': 'minus' }[hole[0]] || hole.slice(1) + (hole[0] <= 'e' ? 'a-e' : 'f-j'));
const POINTS = ['plus', 'minus', ...rows.flatMap(n => [`${n}a-e`, `${n}f-j`])];
const pointName = t => ({ plus: 'the + rail', minus: 'the − rail' }[t] || `row ${t.replace(/([a-j])-/, ', $1 to ')}`);
/** A typed hole, such as "B7" or "+ 3", tidied. Null when there is no such hole. */
export function readHole(text) { const h = String(text).toLowerCase().replace(/\s/g, '').replace(/[−–]/g, '-'); return HOLES.includes(h) ? h : null; }
export const holeName = h => h.replace('-', '−');

/** parts: as for makeBoard, without the battery. legs: {'R1.a': 'b3'}. jumpers: ['+2 a3']. volts: null leaves the pack out. */
export function makeBread({ parts, legs = {}, jumpers = [], closed = false, volts = 9 }) {
  const pack = volts ? [{ id: 'BAT1', type: 'battery', volts }, { id: 'S1', type: 'switch' }] : [];
  const board = makeBoard({ parts: [...pack, ...parts], closed });
  board.points = POINTS; board.pointName = pointName;
  board.bread = { legs: { ...legs }, jumpers: jumpers.map(j => j.split(' ')), probe: {} };
  return sync(board);
}
/** Works out what the strips join. Call it after changing legs or jumpers. */
export function sync(board) {
  const { legs, jumpers } = board.bread, leg = (a, b) => ({ a, b, leg: true });
  board.wires = [...(board.parts[0]?.type === 'battery' ? [leg('BAT1.a', 'S1.a'), leg('S1.b', 'plus'), leg('BAT1.b', 'minus')] : []),
    ...Object.entries(legs).map(([t, h]) => leg(t, stripOf(h))), ...jumpers.map(jumper => ({ a: stripOf(jumper[0]), b: stripOf(jumper[1]), jumper }))];
  return board;
}
export const loose = board => board.parts.filter(p => !['battery', 'switch'].includes(p.type));     // what goes in the holes
export const isPlaced = (board, p) => terminals(p).every(t => board.bread.legs[t]);
/** What is in a hole: a terminal, 'jumper', or null. */
export const inHole = (board, hole) => Object.keys(board.bread.legs).find(t => board.bread.legs[t] === hole) || (board.bread.jumpers.some(j => j.includes(hole)) ? 'jumper' : null);
export function lift(board, id) { for (const t of Object.keys(board.bread.legs)) if (t.startsWith(id + '.')) delete board.bread.legs[t]; sync(board); }
/** The leg in words, for "Tap a hole for ...". */
export function legName(board, t) {
  const p = board.parts.find(x => x.id === t.split('.')[0]), side = t.split('.')[1];
  if (p.type === 'transistor') return `${p.id}'s ${side}`;
  if (p.type === 'led') return `${p.id}'s ${side === 'a' ? 'anode, the long leg' : 'cathode, the short leg'}`;
  if (p.type === 'capacitor') return `${p.id}'s ${side === 'a' ? 'plus' : 'minus'} leg`;
  return `${p.id}'s ${side === 'a' ? 'first' : 'second'} leg`;
}

/* ---- comparing a board with a diagram ----
   joints: one list for each joint in the diagram. An entry is '+', '-', a terminal such as 'D1.a', or a part
   such as 'R1', for a part that works either way round. Each result is one of these. */
export const JOINED = 'Joined as drawn', APART = 'Not all joined', EXTRA = 'Joined to something it should not be';
export function compare(board, joints) {
  const net = nets(board), either = [...new Set(joints.flat().filter(x => !/[+.-]/.test(x)))];
  let best = null;
  for (let way = 0; way < 2 ** either.length; way++) {           // each such part both ways round, and the kindest reading counts
    const used = {}, side = id => { const flip = way >> either.indexOf(id) & 1, second = used[id]; used[id] = true; return `${id}.${!!second !== !!flip ? 'b' : 'a'}`; };
    const real = joints.map(j => j.map(x => (x === '+' ? 'plus' : x === '-' ? 'minus' : either.includes(x) ? side(x) : x)));
    const got = real.map((j, i) => {
      if (j.some(t => net[t] !== net[j[0]])) return APART;
      return real.some((other, k) => k !== i && other.some(t => net[t] === net[j[0]])) ? EXTRA : JOINED;
    });
    const right = got.filter(x => x === JOINED).length;
    if (!best || right > best.right) best = { right, got };
  }
  return best.got;
}
