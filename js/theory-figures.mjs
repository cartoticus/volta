/* Drawings for the college theory track. Most are one shape: columns joined by a top and a bottom
   wire, with a part in each column and between each pair. figures.mjs passes its drawing helpers in. */
export function theoryFigures({ SYMBOL, wire, text, turn, spot, earth, svg }) {
  const coil = '<path class="w" d="M-30 0H-20a5 6 0 0 1 10 0a5 6 0 0 1 10 0a5 6 0 0 1 10 0a5 6 0 0 1 10 0H30"/>';
  const S = { ...SYMBOL, coil,
    ac: '<path class="w" d="M-30 0H-15M15 0H30"/><circle class="w" r="15"/>',
    amps: '<path class="w" d="M-30 0H-15M15 0H30M-8 0H4"/><circle class="w" r="15"/><path class="fill" d="M10 0L2 -5V5Z"/>' };
  const TOP = 50, BOT = 200, MID = 125, wave = (x, y) => `<path class="w" d="M${x - 8} ${y}q4 -9 8 0t8 0"/>`;
  const arrow = (x, y, deg) => turn(x, y, deg, '<path class="flowhead" d="M6 0L-4 -5V5Z"/>');

  /** cols: a part (or null, or 'wire') for each column; tops: a part or 'wire' between neighbours.
      A part is {k: symbol, n: name, v: value, flip}. flip puts a source's + at the bottom, or points a current source up. */
  function ladder({ xs, cols, tops, nodes = {}, ground, extra = '' }) {
    let d = `M${xs[0]} ${BOT}H${xs.at(-1)}`, out = '';
    cols.forEach((p, i) => {
      if (!p) return;
      if (p === 'wire') { d += `M${xs[i]} ${TOP}V${BOT}`; return; }
      const x = xs[i]; d += `M${x} ${TOP}V${MID - 30}M${x} ${MID + 30}V${BOT}`;
      out += turn(x, MID, p.flip ? 270 : 90, S[p.k]) + (p.k === 'ac' ? wave(x, MID) : '') + (p.plus ? text(x - 13, MID + (p.flip ? 24 : -14), '+', 'lbl') : '')
        + text(x + 20, MID - 3, p.n, 'lbl', 'start') + text(x + 20, MID + 14, p.v, 'small', 'start');
    });
    tops.forEach((p, i) => {
      const a = xs[i], b = xs[i + 1], x = (a + b) / 2;
      if (!p) return;
      if (p === 'wire') { d += `M${a} ${TOP}H${b}`; return; }
      d += `M${a} ${TOP}H${x - 30}M${x + 30} ${TOP}H${b}`;
      out += turn(x, TOP, 0, S[p.k]) + text(x, TOP - 18, p.n, 'lbl') + text(x, TOP + 25, p.v, 'small');
    });
    for (const [i, name] of Object.entries(nodes)) out += spot(xs[i], TOP) + text(xs[i], TOP - 16, name, 'tag');
    xs.forEach((x, i) => { if (i && i < xs.length - 1 && cols[i]) out += (nodes[i] ? '' : spot(x, TOP)) + spot(x, BOT); });
    return wire(d) + out + (ground === undefined ? '' : earth(ground, BOT)) + extra;
  }
  const R = (n, v) => ({ k: 'resistor', n, v }), V = (n, flip) => ({ k: 'battery', n, v: '', plus: true, flip }), THREE = [40, 165, 290], FOUR = [28, 116, 204, 292];
  const three = o => ladder({ xs: THREE, ...o });
  const flow = (label, x, y, deg, lx, ly, anchor) => arrow(x, y, deg) + text(lx, ly, label, 'tag', anchor);
  const branch = flow('I1', 58, TOP, 0, 58, TOP - 9) + flow('I2', 272, TOP, 180, 272, TOP - 9) + flow('I3', 165, 78, 90, 155, 83, 'end');
  const mesh = (x, name) => `<path class="flow" d="M${x - 20} 143A23 23 0 1 1 ${x + 14} 147"/>` + arrow(x + 12, 149, 140) + text(x, 130, name, 'tag');
  /** One op-amp stage. Inverting: the signal goes through a to the − input. Otherwise a goes from − to ground. */
  function stage(y, { title, inverting, a, b, vin }) {
    const m = y + 70, p = y + 106, tip = 262, mid = y + 88, top = y + 30;
    return text(12, y + 8, title, 'tag', 'start') + `<path class="w" d="M182 ${m - 22}V${p + 22}L${tip} ${mid}Z"/>` + text(194, m + 5, '−', 'lbl') + text(194, p + 5, '+', 'lbl')
      + wire(`M182 ${m}H140V${top}H165M225 ${top}H290V${mid}M${tip} ${mid}H318`) + turn(195, top, 0, S.resistor) + text(236, top - 10, `${b[0]} ${b[1]}`, 'lbl') + spot(140, m) + spot(290, mid) + text(334, mid - 10, 'Vout', 'lbl', 'end')
      + (inverting ? wire(`M140 ${m}H115M55 ${m}H30M182 ${p}H160V${p + 18}`) + turn(85, m, 0, S.resistor) + text(85, m - 16, a[0], 'lbl') + text(85, m + 26, a[1], 'small') + text(30, m - 10, 'Vin', 'lbl') + text(30, m + 20, vin, 'small') + earth(160, p + 18)
        : wire(`M140 ${m}H115M55 ${m}H40V${m + 14}M182 ${p}H120`) + turn(85, m, 0, S.resistor) + text(85, m - 16, a[0], 'lbl') + text(85, m + 26, a[1], 'small') + earth(40, m + 14) + text(114, p + 9, 'Vin', 'lbl', 'end') + text(114, p + 25, vin, 'small', 'end'));
  }
  const curve = (f, x0, y0, w, h, n = 60) => 'M' + Array.from({ length: n + 1 }, (_, i) => `${(x0 + w * i / n).toFixed(1)} ${(y0 - h * f(5 * i / n)).toFixed(1)}`).join('L');
  const axes = (x, y, w, h) => `<path class="w faint" d="M${x} ${y - h - 10}V${y}H${x + w + 8}"/>`;

  const FIG = {
    'two-loop': { cap: 'Two loops that share R3. The arrows are chosen before solving.', list: ['A 10 V source, + at the top, feeds R1, 2 Ω, to the top joint. I1 flows through R1 toward the joint.', 'A 9 V source, + at the top, feeds R2, 3 Ω, to the same joint. I2 flows through R2 toward the joint.', 'R3, 2 Ω, goes from the top joint down to the return wire. I3 flows down through it.'],
      body: () => [340, 215, three({ cols: [V('10 V'), R('R3', '2 Ω'), V('9 V')], tops: [R('R1', '2 Ω'), R('R2', '3 Ω')], extra: branch })] },
    'gate-kirchhoff': { cap: 'Two sources and three resistors.', list: ['A 22 V source, + at the top, feeds R1, 4 Ω, to joint A. I1 flows through R1 toward A.', 'An 8 V source, + at the top, connects through R2, 2 Ω, to joint A. I2 is drawn through R2 toward A.', 'R3, 5 Ω, goes from A down to the return wire. I3 flows down through it.'],
      body: () => [340, 215, three({ cols: [V('22 V'), R('R3', '5 Ω'), V('8 V')], tops: [R('R1', '4 Ω'), R('R2', '2 Ω')], nodes: { 1: 'A' }, extra: branch })] },
    'two-node': { cap: 'Two unknown nodes, A and B. The bottom wire is 0 V.', list: ['A 12 V source, + at the top, feeds R1, 1 kΩ, to node A.', 'R2, 4 kΩ, goes from A to 0 V.', 'R3, 1 kΩ, joins A to B.', 'R4, 3 kΩ, goes from B to 0 V.'],
      body: () => [340, 230, three({ cols: [V('12 V'), R('R2', '4 kΩ'), R('R4', '3 kΩ')], tops: [R('R1', '1 kΩ'), R('R3', '1 kΩ')], nodes: { 1: 'A', 2: 'B' }, ground: 165 })] },
    'gate-node': { cap: 'Two unknown nodes and two sources. The bottom wire is 0 V.', list: ['A 20 V source, + at the top, feeds R1, 2 kΩ, to node A.', 'R2, 6 kΩ, goes from A to 0 V.', 'R3, 1 kΩ, joins A to B.', 'R4, 2 kΩ, goes from B to 0 V.', 'A 16 V source, + at the top, feeds R5, 2 kΩ, to node B.'],
      body: () => [340, 230, ladder({ xs: FOUR, cols: [V('20 V'), R('R2', '6 kΩ'), R('R4', '2 kΩ'), V('16 V')], tops: [R('R1', '2 kΩ'), R('R3', '1 kΩ'), R('R5', '2 kΩ')], nodes: { 1: 'A', 2: 'B' }, ground: 160 })] },
    'two-mesh': { cap: 'One circulating current in each pane, both clockwise.', list: ['Left mesh: a 14 V source, + at the top, then R1, 2 Ω, then R2, 4 Ω, down the middle.', 'Right mesh: R2, shared, and R3, 8 Ω, down the right side.', 'Ia circulates clockwise on the left and Ib clockwise on the right.'],
      body: () => [340, 215, three({ cols: [V('14 V'), R('R2', '4 Ω'), R('R3', '8 Ω')], tops: [R('R1', '2 Ω'), 'wire'], extra: mesh(118, 'Ia') + mesh(243, 'Ib') })] },
    'gate-mesh': { cap: 'Two meshes. Note where each source has its +.', list: ['Left mesh, clockwise from the bottom left: an 18 V source with + at the top, then R1, 4 Ω, then down through R2, 6 Ω.', 'Right mesh, clockwise from the bottom of R2: up through R2, shared, then R3, 5 Ω, then R4, 1 Ω, then down through a 6 V source with + at the bottom.', 'Ia circulates clockwise on the left and Ib clockwise on the right.'],
      body: () => [340, 215, three({ cols: [V('18 V'), R('R2', '6 Ω'), V('6 V', true)], tops: [R('R1', '4 Ω'), null], extra: mesh(118, 'Ia') + mesh(243, 'Ib') + wire('M165 50H166M226 50H228M288 50H290') + turn(196, 50, 0, S.resistor) + turn(258, 50, 0, S.resistor) + text(196, 32, 'R3', 'lbl') + text(196, 75, '5 Ω', 'small') + text(258, 32, 'R4', 'lbl') + text(258, 75, '1 Ω', 'small') })] },
    thevenin: { cap: 'The same thing, seen from the two terminals.', list: ['Top: a 15 V source, + at the top, feeds R1, 2 kΩ, to a joint. R2, 3 kΩ, goes from the joint to the return wire. R3, 0.8 kΩ, goes from the joint to terminal X. The return wire is terminal Y.', 'Bottom: a 9 V source, + at the top, in series with 2 kΩ, between the same terminals X and Y.'],
      body: () => [340, 455, three({ cols: [V('15 V'), R('R2', '3 kΩ'), null], tops: [R('R1', '2 kΩ'), R('R3', '0.8 kΩ')] }) + ends(0) + text(165, 242, 'BEHAVES LIKE', 'tag') + `<g transform="translate(0 238)">${ladder({ xs: [40, 290], cols: [V('9 V'), null], tops: [R('Rth', '2 kΩ')] })}${ends(0)}</g>`] },
    'gate-thevenin': { cap: 'Find what terminals X and Y look like from outside.', list: ['An 18 V source, + at the top, feeds R1, 3 kΩ, to a joint.', 'R2, 6 kΩ, goes from the joint to the return wire.', 'R3, 1 kΩ, goes from the joint to terminal X.', 'The return wire is terminal Y.'],
      body: () => [340, 215, three({ cols: [V('18 V'), R('R2', '6 kΩ'), null], tops: [R('R1', '3 kΩ'), R('R3', '1 kΩ')] }) + ends(0)] },
    super: { cap: 'Two sources feed R3.', list: ['A 24 V source, + at the top, feeds R1, 6 Ω, to the top joint.', 'An 18 V source, + at the top, feeds R2, 3 Ω, to the same joint.', 'R3, 6 Ω, goes from the joint down to the return wire.'],
      body: () => [340, 215, three({ cols: [V('24 V'), R('R3', '6 Ω'), V('18 V')], tops: [R('R1', '6 Ω'), R('R2', '3 Ω')] })] },
    'gate-super': { cap: 'A voltage source and a current source. The arrow shows which way the 1 A flows.', list: ['A 20 V source, + at the top, feeds R1, 4 Ω, to joint A.', 'R2, 6 Ω, goes from A down to the return wire.', 'A 1 A current source sits between A and the return wire. Its arrow points down, from A to the return wire.'],
      body: () => [340, 215, three({ cols: [V('20 V'), R('R2', '6 Ω'), { k: 'amps', n: '1 A', v: '' }], tops: [R('R1', '4 Ω'), 'wire'], nodes: { 1: 'A' } })] },
    opamps: { cap: 'Both send the output back to the − input. They differ in where the signal goes in.', list: ['Inverting: Vin goes through Rin to the − input. Rf joins the output to the − input. The + input goes to ground.', 'Noninverting: Vin goes straight to the + input. Rf joins the output to the − input. Rg goes from the − input to ground.'],
      body: () => [340, 330, stage(12, { title: 'INVERTING', inverting: true, a: ['Rin', ''], b: ['Rf', ''], vin: '' }) + stage(178, { title: 'NONINVERTING', a: ['Rg', ''], b: ['Rf', ''], vin: '' })] },
    'gate-opamp': { cap: 'Two op-amp circuits. The supply wires are not drawn.', list: ['Circuit 1: Vin, 1.5 V, goes through Rin, 3 kΩ, to the − input. Rf, 12 kΩ, joins the output to the − input. The + input goes to ground.', 'Circuit 2: Vin, 2 V, goes to the + input. Rf, 14 kΩ, joins the output to the − input. A 2 kΩ resistor, Rg, goes from the − input to ground.'],
      body: () => [340, 330, stage(12, { title: 'CIRCUIT 1', inverting: true, a: ['Rin', '3 kΩ'], b: ['Rf', '12 kΩ'], vin: '1.5 V' }) + stage(178, { title: 'CIRCUIT 2', a: ['Rg', '2 kΩ'], b: ['Rf', '14 kΩ'], vin: '2 V' })] },
    sudden: { cap: 'After a switch closes. The solid line cannot jump. The dashed line can.', list: ['Capacitor: its voltage starts at zero and climbs smoothly to a steady value. Its current jumps up at once, then fades to zero.', 'Inductor: its current starts at zero and climbs smoothly to a steady value. Its voltage jumps up at once, then fades to zero.'],
      body: () => { const one = (x, t, a, b) => text(x + 60, 20, t, 'tag') + axes(x, 140, 120, 90) + `<path class="flow" d="${curve(u => 1 - Math.exp(-u), x, 140, 120, 80)}"/><path class="w" stroke-dasharray="5 5" d="M${x} 140V60${curve(u => Math.exp(-u), x, 140, 120, 80).slice(1).replace(/^[^L]*/, '')}"/>` + text(x + 118, 54, a, 'small', 'end') + text(x + 118, 130, b, 'small', 'end') + text(x + 60, 160, 'time', 'small');
        return [340, 172, one(28, 'CAPACITOR', 'voltage', 'current') + one(194, 'INDUCTOR', 'current', 'voltage')]; } },
    'gate-sudden': { cap: 'Each switch has been open for a long time, and then closes.', list: ['Circuit 1: a 12 V source, + at the top, a switch, a 6 Ω resistor and a capacitor in one loop. The capacitor holds 3 V, with + at the top, on the side of the resistor.', 'Circuit 2: a 12 V source, + at the top, a switch, a 4 Ω resistor and an ideal inductor in one loop.'],
      body: () => [340, 410, loopOf('CIRCUIT 1', V('12 V'), R('', '6 Ω'), { k: 'capacitor', n: 'C', v: '3 V', plus: true }) + `<g transform="translate(0 205)">${loopOf('CIRCUIT 2', V('12 V'), R('', '4 Ω'), { k: 'coil', n: 'L', v: '0 A' })}</g>`] },
    settle: { cap: 'How much of the gap has been covered after each time constant.', list: ['After 1 time constant, 63%.', 'After 2, 86%.', 'After 3, 95%.', 'After 5, more than 99%.'],
      body: () => { const x = 44, y = 190, w = 270, h = 150, at = t => [x + w * t / 5, y - h * (1 - Math.exp(-t))];
        return [340, 225, axes(x, y, w, h) + `<path class="w faint" stroke-dasharray="4 4" d="M${x} ${y - h}H${x + w}"/><path class="flow" d="${curve(u => 1 - Math.exp(-u), x, y, w, h)}"/>` + text(x + w, y - h - 9, 'final value', 'small', 'end') + text(x - 6, y + 4, 'start', 'small', 'end')
          + [[1, '63%'], [2, '86%'], [3, '95%']].map(([t, s]) => spot(...at(t)) + text(at(t)[0] + 8, at(t)[1] + 19, s, 'lbl', 'start')).join('') + [1, 2, 3, 4, 5].map(t => text(x + w * t / 5, y + 18, `${t}τ`, 'small')).join('')]; } },
    'gate-transient': { cap: 'Two circuits. Each switch closes at t = 0.', list: ['Circuit 1: a 20 V source, + at the top, and a switch feed R1, 4 kΩ, to a joint. R2, 12 kΩ, goes from the joint to the return wire. A 20 µF capacitor also goes from the joint to the return wire. It is at 5 V at t = 0, with + at the top.', 'Circuit 2: a 12 V source, + at the top, a switch, a 4 Ω resistor and a 0.2 H inductor in one loop.'],
      body: () => [340, 410, text(12, 16, 'CIRCUIT 1', 'tag', 'start') + ladder({ xs: [28, 188, 280], cols: [V('20 V'), R('R2', '12 kΩ'), { k: 'capacitor', n: '20 µF', v: '5 V', plus: true }], tops: [null, 'wire'], extra: wire('M28 50H38M98 50H118M178 50H188') + turn(68, 50, 0, S.switchOpen) + turn(148, 50, 0, S.resistor) + text(148, 32, 'R1', 'lbl') + text(148, 75, '4 kΩ', 'small') })
        + `<g transform="translate(0 205)">${loopOf('CIRCUIT 2', V('12 V'), R('', '4 Ω'), { k: 'coil', n: '0.2 H', v: '' })}</g>`] },
    impedance: { cap: 'R along, X up. The long side is the size of the impedance.', list: ['The horizontal side is R, 30 Ω.', 'The upright side is the total reactance, 60 − 20 = 40 Ω.', 'The long side is the impedance, 50 Ω, at an angle of 53° from the horizontal.'],
      body: () => [340, 252, triangle('R = 30 Ω', 'X = 40 Ω', '50 Ω', '53°', 150, 200, 1)] },
    'gate-phasor': { cap: 'One loop, driven by a sine wave.', list: ['A source of 15 V RMS at ω = 2000 rad/s.', 'In series: an 80 Ω resistor, a 10 mH inductor and a 6.25 µF capacitor.'],
      body: () => [340, 215, ladder({ xs: [40, 280], cols: [{ k: 'ac', n: '15 V', v: 'RMS' }, { k: 'capacitor', n: '6.25', v: 'µF' }], tops: [null], extra: wire('M40 50H70M130 50H190M250 50H280') + turn(100, 50, 0, S.resistor) + turn(220, 50, 0, S.coil) + text(100, 32, 'R', 'lbl') + text(100, 75, '80 Ω', 'small') + text(220, 32, 'L', 'lbl') + text(220, 75, '10 mH', 'small') })] },
    power: { cap: 'The power triangle for the worked example.', list: ['The horizontal side is real power, 24 W.', 'The upright side is reactive power, 18 VAR.', 'The long side is apparent power, 30 VA, at an angle of 37° from the horizontal.'],
      body: () => [340, 215, triangle('P = 24 W', 'Q = 18 VAR', 'S = 30 VA', '37°', 200, 150, 1)] },
  };
  const ends = () => `<circle class="w" cx="294" cy="${TOP}" r="4"/><circle class="w" cx="294" cy="${BOT}" r="4"/>` + text(308, TOP + 5, 'X', 'tag', 'start') + text(308, BOT + 5, 'Y', 'tag', 'start');
  const loopOf = (title, source, r, part) => text(12, 16, title, 'tag', 'start') + ladder({ xs: [40, 270], cols: [source, part], tops: [null], extra: wire('M40 50H60M120 50H170M230 50H270') + turn(90, 50, 0, S.switchOpen) + turn(200, 50, 0, S.resistor) + text(200, 75, r.v, 'small') });
  const triangle = (base, up, long, angle, w, h) => { const x = 50, y = h + 20; return `<path class="w" d="M${x} ${y}H${x + w}V${y - h}"/><path class="flow" d="M${x} ${y}L${x + w} ${y - h}"/><path class="w faint" d="M${x + w - 12} ${y}V${y - 12}H${x + w}"/>` + text(x + w / 2, y + 24, base, 'lbl') + text(x + w + 10, y - h / 2, up, 'lbl', 'start') + text(x + w / 2 - 12, y - h / 2 - 12, long, 'lbl', 'end') + text(x + 26, y - 7, angle, 'small', 'start'); };
  return Object.fromEntries(Object.entries(FIG).map(([id, f]) => {
    const alt = `${f.cap} The words under the drawing describe it in full.`;
    return [id, { cap: f.cap, alt, list: f.list, draw: () => { const [w, h, body] = f.body(); return svg(w, h, alt, body); } }];
  }));
}
