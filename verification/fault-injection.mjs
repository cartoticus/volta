/* A test only counts if it fails when the thing it guards is removed.
   Each case breaks one line in a scratch copy and expects the named test to go red.
   Run: node verification/fault-injection.mjs */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
const U = 'unit', B = 'browser', G = 'guess-status', C = 'car', CB = 'car-browser', T = 'theory', TB = 'theory-browser', BT = 'build', BB = 'build-browser';
const CASES = [
  ['hints forgotten on reopen', 'js/arc.mjs', 'if (a && Date.now() - a.started < ATTEMPT_LIFE) return a;', '', B, 'skill gate'],
  ['confidence not required', 'js/arc.mjs', "return { error: 'Record your confidence first.' }", '{}', B, 'unfinished or unreadable'],
  ['blanks accepted', 'js/arc.mjs', "if (!raw) return", "if (false) return", B, 'unfinished or unreadable'],
  ['breadboard gate scored with parts still in the tray', 'js/app.mjs', 'loose(board).every(p => isPlaced(board, p)) ? compare(board, gate.joints) : null', 'compare(board, gate.joints)', BB, 'build gate'],
  ['unreadable numbers scored', 'js/arc.mjs', 'if (!t.ok) return', 'if (false) return', B, 'unfinished or unreadable'],
  ['retake skips the day-1 wait', 'js/arc.mjs', 'state.cards[id].due = new Date(Date.now() + DAY).toISOString();', ';', B, 'slipped review'],
  ['every lapse counted as recalled', 'js/arc.mjs', "{ type: 'DRILL', q, next", "{ type: 'DRILL', q: 5, next", B, 'slipped review'],
  ['other apps\' caches deleted', 'sw.js', "k.startsWith('volta-') && k !== CACHE", 'k !== CACHE', B, 'offline'],
  ['no cache refill', 'sw.js', "if (e.data === 'ensure')", 'if (false)', B, 'offline'],
  ['a module missing offline', 'sw.js', 'modules.map(m => need', 'modules.slice(1).map(m => need', B, 'offline'],
  ['content wider than a phone', 'css/app.css', 'main.wrap{', '.trace{min-width:420px}main.wrap{', B, 'layout holds at 300px'],
  ['a view hides a needed lesson', 'modules/index.json', '"shared"', '"electrical"', U, 'no view ever'],
  ['reading earns a percentage', 'js/arc.mjs', "if (!['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING'", "if (!['PHASE_2_GATE', 'PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING'", B, 'percentages'],
  ['field filter ignored', 'js/app.mjs', 'onPath().filter(m => inFocus(m))', 'onPath()', B, 'field switch'],
  ['wires that do not join', 'js/board.mjs', 'if (!w.broken) up[root(w.a)]', 'if (w.broken) up[root(w.a)]', 'labs', 'series divides'],
  ['LEDs never burn out', 'js/board.mjs', 's.part[p.id].amps > LIMIT.led', 'false', 'labs', 'consequences'],
  ['ohms allowed on a live board', 'js/board.mjs', 'Math.abs(s.probe) > LIVE', 'false', 'labs', 'dead circuit'],
  ['capacitors never drain', 'js/lab-view.mjs', 'advance(board, dt / 5)', 'advance(board, 0)', B, 'prove it dead'],
  ['reading a lesson wipes the lab', 'js/app.mjs', "if ($('.lab', main)?.dataset.labOpen === labId) return;", '', B, 'light a lamp'],
  ['a lab over 24 V', 'js/labs.mjs', 'const V = 9;', 'const V = 48;', 'labs', 'no lab goes over'],
  ['voltage warning missing from the AC lab', 'js/lab-view.mjs', "lab.theory ? DANGER : ''", "''", B, 'meter guide'],
  ['a symbol turns the dial instead of explaining it', 'js/meter-view.mjs', 'pop.showModal();', 'action.run(id);', B, 'each symbol opens'],
  ['the dial turns the wrong way', 'js/meter-view.mjs', 'turn(+b.dataset.turn)', 'turn(-b.dataset.turn)', B, 'meter dial'],
  ['a shut-off pack reads zero with no reason', 'js/lab-view.mjs', "const dead = board.tripped &&", "const dead = false &&", B, 'short circuit shows'],
  ['a reset offered while the short is still there', 'js/lab-view.mjs', "stillShort(board) ? ' disabled' : ''", "''", B, 'short circuit shows'],
  ['jack ignored', 'js/board.mjs', "const jackOf = m => m.jack || jackFor(m.mode);", "const jackOf = m => jackFor(m.mode);", 'labs', 'the jack decides'],
  ['a zero-volt AC trap gone', 'js/board.mjs', "show(isAC ? 0 : s.probe, 2)", "show(s.probe, 2)", 'labs', 'each setting reads'],
  ['a guide setting with no station', 'js/labs.mjs', "at: 'temp',", '', U, 'meter guide'],
  ['tools ignore the field switch', 'js/app.mjs', 'kit.items.filter(i => inFocus(i))', 'kit.items', B, 'tools and materials'],
  ['a tool over 24 V', 'data/kit.json', '12 V vehicles', '120 V outlets', U, 'tools and materials'],
  ['voltage warning missing', 'js/app.mjs', "g.theory ? DANGER", "false ? DANGER", B, 'dangerous-voltage'],
  ['review notice missing', 'js/app.mjs', '${reviewNotice(m)}<div class="read">', '<div class="read">', B, 'reviewed by AI only'],
  ['ohms allowed on a live circuit', 'js/circuit.mjs', "if (power) return { kind: 'live' };", '', U, 'healthy loop'],
  ['meter ignores polarity', 'js/circuit.mjs', 'return [0, ...G.map((row, i) => row[n] / row[i])];', 'return [0, ...G.map((row, i) => -row[n] / row[i])];', U, 'healthy loop'],
  ['gate circuit fault moved', 'js/circuit.mjs', "part: 'L1'", "part: 'R1'", U, 'fault gate'],
  ['wrong gate key', 'modules/e1-05-resistor-color-code.arc-module.json', '"accept": [', '"accept": [["1"],', U, 'color code gate'],
  ['unknown source', 'docs/sources-registry.json', 'kuphaldt-dc', 'nobody', U, 'sources and figures'],
  ['the engine copy edited', 'arc/engine/arc-core.mjs', 'n.consecutive_failures = 0;', 'n.consecutive_failures = 1;', 'release'],
  ['the scheduler copy edited', 'arc/engine/arc-fsrs6.mjs', 'return q<3?1', 'return q<2?1', 'release'],
  ['the schema copy edited', 'arc/schema/arc-module.schema.json', '4.4.0', '4.3.0', 'release'],
  ['module overrides not passed', 'js/arc.mjs', ', params: params(m) }', ' }', 'arc', 'sets its own wait'],
  ['undeclared overrides hide the defaults', 'js/arc.mjs', '.filter(k => m[k] != null)', '', 'arc', 'sets none, or only one'],
  ['gate left out of a submission', 'js/arc.mjs', 'hints_used, latency_ms }, gate });', 'hints_used, latency_ms } });', 'arc', 'submissions are complete'],
  ['time left out of a submission', 'js/arc.mjs', '{ ...r.scored, hints_used, latency_ms }, gate', '{ ...r.scored, hints_used }, gate', 'arc', 'submissions are complete'],
  ['hints left out of a submission', 'js/arc.mjs', '{ ...r.scored, hints_used, latency_ms }, gate', '{ ...r.scored, latency_ms }, gate', 'arc', 'submissions are complete'],
  ['net count shown in the review result', 'js/app.mjs', "tally(r.scored, drill.type", "tally({ ...r.scored, right_picks: undefined }, drill.type", B, 'set questions'],
  ['net count shown in the attempts table', 'js/app.mjs', '<td>${tally(e)}</td>', '<td>${e.correct_count} of ${e.item_count}</td>', B, 'set questions'],
  ['old attempts shown without their count', 'js/app.mjs', 'r.right_picks ?? r.correct_count', 'r.right_picks', B, 'saved by 0.5.0'],
  ['engine missing offline', 'sw.js', "'./arc/engine/arc-core.mjs', ", '', 'arc', 'offline copy holds'],
  ['Read skips the guess', 'js/app.mjs', 'if (arc.guessPending(id)) return drawGuess', 'if (false) return drawGuess', G, 'every other route'],
  ['guess not asked while locked', 'js/arc.mjs', "!['LOCKED', 'PHASE_0_PREQUESTION'].includes(phase(id))", "!['PHASE_0_PREQUESTION'].includes(phase(id))", G, 'one guess per module'],
  ['people past the guess are asked', 'js/arc.mjs', "|| !['LOCKED', 'PHASE_0_PREQUESTION'].includes(phase(id))) return false;", ') return false;', G, 'past the guess'],
  ['the latest guess counts, not the first', 'js/arc.mjs', "{ if (!guessOf(id)) record({ module_id: id, site: 'prequestion', answer,", "{ record({ module_id: id, site: 'prequestion', answer: answer + 1,", G, 'one guess per module'],
  ['explanation skipped after closing', 'js/arc.mjs', 'return !g || (!g.seen && guessExplained(id));', 'return !g;', G, 'one guess per module'],
  ['guessing starts the module', 'js/arc.mjs', "record({ module_id: id, site: 'prequestion', answer, prompt: question(id).prompt }); }", "record({ module_id: id, site: 'prequestion', answer, prompt: question(id).prompt }); step(id, { type: 'PREREQ_RESOLVED' }); }", G, 'inside the module: basics'],
  ['guessing feeds the streak', 'js/arc.mjs', 'prompt: question(id).prompt }); }', 'prompt: question(id).prompt }); bumpStreak(); }', G, 'inside the module: basics'],
  ['wrong guess not explained', 'js/app.mjs', 'whyNot = q.why_not?.[mine]', "whyNot = ''", G, 'inside the module: basics'],
  ['a module without the new fields shows undefined', 'js/app.mjs', '(g && !arc.guessExplained(id))', 'false', G, 'without the new fields'],
  ['old answer replayed to a reworded question', 'js/arc.mjs', ': !q.reworded)', ': true)', G, 'saved by 0.5.1'],
  ['misses shown before a pass', 'js/app.mjs', 'if (!arc.answersOpen(id)) return', 'if (false) return', G, 'leaks nothing.*safety'],
  ['misses shown on a failed result', 'js/app.mjs', '${r.cleared && r.missed.length ?', '${r.missed.length ?', G, 'leaks nothing.*color-code'],
  ['misses still shown after a lapse', 'js/arc.mjs', "PASSED.includes(phase(id)) && phase(id) !== 'NEEDS_RECALIBRATION'", 'PASSED.includes(phase(id))', G, 'leaks nothing.*basics'],
  ['misses never shown', 'js/app.mjs', "const list = missList(id, arc.missesSoFar(id));", "const list = '';", G, 'leaks nothing.*multimeter'],
  ['a passing miss not shown', 'js/app.mjs', '${r.cleared && r.missed.length ?', '${false ?', G, 'a pass with one miss'],
  ['ideas depend on what was missed', 'js/app.mjs', "${r.cleared || !r.missed.length ? '' : ideas(m)}", "${r.cleared || !r.missed.length ? '' : ideas(m) + (r.missed[0].item || '')}", G, 'leaks nothing.*components'],
  ['misses not recorded', 'js/arc.mjs', 'state_after: after.state, missed });', 'state_after: after.state });', G, 'leaks nothing.*basics'],
  ['no ideas after a failed gate', 'js/app.mjs', "${r.cleared || !r.missed.length ? '' : ideas(m)}", '', G, 'leaks nothing.*basics'],
  ['a gate line quoted in a guess', 'modules/e1-00-voltage-current-resistance.arc-module.json', '"why": "', '"why": "A fuse melts because too much of this went through it. ', U, 'every guess is complete'],
  ['misses miscounted', 'js/arc.mjs', 'items.filter(it => draft[it] !== b)', 'items.filter(it => draft[it] === b)', U, 'recorded as missed'],
  ['status page moves the clock on', 'js/app.mjs', 'function openStatus(id) { open = { id };', 'function openStatus(id) { open = { id }; arc.tick();', G, 'changes nothing'],
  ['status page starts the gate clock', 'js/app.mjs', 'live = arc.openAttempt(id);', 'live = arc.attempt(id);', G, 'changes nothing'],
  ['rereading restarts the gate clock', 'js/app.mjs', 'open = { id, reader: true };', 'open = { id, reader: true }; delete arc.state.attempt[id]; arc.save();', G, 'changes nothing'],
  ['a fixed number of days for mastery', 'js/app.mjs', 'goal = arc.timing(id).mastery_interval_days', 'goal = 60', G, 'own mastery interval'],
  ['review mistakes saved', 'js/arc.mjs', "latency_ms, interval_days: days,", "missed: [], latency_ms, interval_days: days,", G, 'score-only'],
  ['no note about older attempts', 'js/app.mjs', "log.some(e => !e.missed)", 'false', G, 'saved by 0.5.1'],
  ['no way out of a locked module', 'js/app.mjs', 'go: () => openStatus(first) }', 'go: () => {} }', G, 'how to unlock'],
  ['status page wider than a phone', 'css/app.css', '.steps{list-style:none;', '.steps{min-width:420px;list-style:none;', G, 'hold at 300px'],
  ['the engine never told of an update', 'js/arc.mjs', '  applyUpdates();\n', '', 'updates', 'every phase'],
  ['module policy ignored', 'js/arc.mjs', 'Math.max(2 - at, POLICIES.indexOf(m.invalidation_policy))', '2 - at', 'updates', 'the stronger'],
  ['skipped updates lost', 'js/arc.mjs', 'Math.max(2 - at, POLICIES.indexOf(m.invalidation_policy))', 'POLICIES.indexOf(m.invalidation_policy)', 'updates', 'skipped'],
  ['an older copy counts as an update', 'js/arc.mjs', 'at >= 0 && is[at] > was[at]', 'at >= 0', 'updates', 'older copy'],
  ['the review card not moved', 'js/arc.mjs', "else if (phase(id) === 'PHASE_4_SPACED_QUEUE') state.cards", 'else if (false) state.cards', 'updates', 'every phase'],
  ['a withdrawn module keeps its card', 'js/arc.mjs', 'delete state.cards[id]; delete state.read[id];', '', 'updates', 'every phase'],
  ['an old hint counts at the new gate', 'js/arc.mjs', 'delete state.attempt[id];                ', '                ', 'updates', 'open attempt'],
  ['review tier read from the old dates', 'js/arc.mjs', 'engine.tierForInterval(fsm(id).interval_days)', 'engine.tierForInterval((Date.parse(state.cards[id]?.due) - Date.parse(state.cards[id]?.last_review)) / DAY || 0)', 'updates', 'easiest tier'],
  ['old misses shown against a new gate', 'js/arc.mjs', 'of currentGateLog(id)) for', 'of gateLog(id)) for', 'updates', 'old mistakes'],
  ['a withdrawn pass still listed', 'js/arc.mjs', "sinceUpdate(id, ['INVALIDATE'])", 'sinceUpdate(id, [])', 'updates', 'old mistakes'],
  ['the update notice never clears', 'js/arc.mjs', 'e.computed_q !== undefined)) return null;', 'false)) return null;', 'updates', 'notice'],
  ['the learner is not told', 'js/app.mjs', '`${updateNote(m)}<div', '`<div', 'updates-browser', 'mastered module'],
  ['a review opens without the notice', 'js/app.mjs', 'if (!told && arc.pendingUpdate(id))', 'if (false)', 'updates-browser', 'mastered module'],
  ['a lesson changed without a new version', 'modules/e1-00-voltage-current-resistance.arc-module.json', '"reading_markdown": "', '"reading_markdown": "New. ', 'updates', 'without a new version'],
  ['the car warning missing from lessons', 'js/app.mjs', "isCar(m) ? CAR_DANGER : ''", "''", CB, 'car warning'],
  ['the car warning missing from the bench', 'js/tools.mjs', 'how it failed.</p>${CAR_DANGER}', 'how it failed.</p>', CB, 'car warning'],
  ['the warning stops naming airbags', 'js/ui.mjs', 'airbag or seat belt tensioner wiring', 'other wiring', C, 'warning'],
  ['car gate fault moved', 'js/car-circuits.mjs', "{ part: 'G1', how: 'high', ohms: 1.5 }", "{ part: 'C1', how: 'high', ohms: 1.5 }", C, 'car fault gate'],
  ['the relay ignores its coil', 'js/car-circuits.mjs', 'coil.ohms < PULL_IN) break;', 'coil.ohms < -1) break;', C, 'open takes'],
  ['good car wiring loses voltage', 'js/car-circuits.mjs', 'const WIRE = 1e-5;', 'const WIRE = 1e-2;', C, 'healthy circuits'],
  ['unplugging the sensor does nothing', 'js/car-circuits.mjs', 'if (c.unplugged && p.id === c.load) return Infinity;', '', C, 'told from every other'],
  ['a gate bench that explains the settings', 'js/bench.mjs', 'help = false', 'help = () => null', B, 'the fault can be found'],
  ['the unplug control does nothing', 'js/bench.mjs', 's.unplugged ? unplug(c) : c', 'c', CB, 'unplugging'],
  ['a wrong call is told the answer', 'js/tools.mjs', "'Measure at the part that is misbehaving first,", "name + ' Measure at the part that is misbehaving first,", CB, 'found and named'],
  ['a gate diagram with no words', 'js/figures.mjs', 'FIG[id].list ?', 'false ?', C, 'gate diagrams'],
  ['the car gate bench missing', 'js/app.mjs', "if (gate.workspace === 'car-bench')", 'if (false)', CB, 'car gates'],
  ['hours not understood', 'js/numeric.mjs', 'hours', 'hrz', C, 'battery life'],
  ['theory listed before anyone adds it', 'js/focus.mjs', 'state.theory === true', 'true', TB, 'left alone'],
  ['the choice of track forgotten', 'js/focus.mjs', 'state.theory = on; save();', 'state.theory = on;', TB, 'choose your path'],
  ['an earned review dropped with the track', 'js/arc.mjs', "return modules.filter(m => ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(phase(m.id)))", "return modules.filter(m => (state.theory || !m.id.includes('theory')) && ['PHASE_4_SPACED_QUEUE', 'MASTERED'].includes(phase(m.id)))", TB, 'taking the track off'],
  ['the AC warning missing', 'js/app.mjs', "m.dag_branch === 'ee.theory.ac' ? GRID_DANGER : ''", "''", TB, 'warning'],
  ['paper-only note missing', 'js/app.mjs', "isTheory(m) ? PAPER_ONLY : ''", "''", TB, 'warning'],
  ['a main lesson that needs theory', 'modules/a2-00-car-power.arc-module.json', '"volta.ee.fault-finding"', '"volta.theory.kirchhoff"', T, 'nothing on the main path'],
  ['a wrong key: loop currents', 'modules/t3-00-kirchhoff.arc-module.json', '"-1"', '"1"', T, 'Kirchhoff'],
  ['a wrong key: node voltages', 'modules/t3-01-node-voltage.arc-module.json', '"12"', '"13"', T, 'node voltages'],
  ['a wrong key: mesh currents', 'modules/t3-02-mesh-current.arc-module.json', '"54"', '"36"', T, 'mesh currents'],
  ['a wrong key: Thévenin', 'modules/t3-03-thevenin-norton.arc-module.json', '"2.4"', '"6"', T, 'Thévenin'],
  ['a wrong key: superposition', 'modules/t3-04-superposition.arc-module.json', '"-0.4"', '"0.4"', T, 'superposition'],
  ['a wrong key: op-amps', 'modules/t3-05-op-amps.arc-module.json', '"-6"', '"6"', T, 'op-amps'],
  ['a wrong key: sudden changes', 'modules/t3-06-cap-inductor.arc-module.json', '"1.5"', '"2"', T, 'sudden changes'],
  ['a wrong key: transients', 'modules/t3-07-transients.arc-module.json', '"13.65"', '"12.97"', T, 'transients'],
  ['a wrong key: phasors', 'modules/t3-08-phasors.arc-module.json', '"37"', '"-37"', T, 'phasors'],
  ['a wrong key: AC power', 'modules/t3-09-ac-power.arc-module.json', '"1.12"', '"4"', T, 'AC power'],
  ['a wrong number in a worked example', 'modules/t3-07-transients.arc-module.json', '**6.92 V**', '**5.06 V**', T, 'transients'],
  ['a typographic minus refused', 'js/numeric.mjs', "replace(/^[-−–]\\s*/, '-')", "replace(/^x/, '-')", T, 'however a learner'],
  ['a theory drawing with labels on top of each other', 'js/theory-figures.mjs', "text(165, 242, 'BEHAVES LIKE'", "text(165, 270, 'BEHAVES LIKE'", TB, 'drawings hold at 300px'],
  ['a rail that is not joined', 'js/breadboard.mjs', "'+': 'plus'", "'+': 'plus' + hole.slice(1)", BT, 'a strip is five holes'],
  ['the gap ignored', 'js/breadboard.mjs', "(hole[0] <= 'e' ? 'a-e' : 'f-j')", "'a-e'", BT, 'a strip is five holes'],
  ['an extra joint accepted in the build gate', 'js/breadboard.mjs', '? EXTRA : JOINED', '? JOINED : JOINED', BT, 'takes any right layout'],
  ['a resistor accepted one way round only', 'js/breadboard.mjs', 'way < 2 ** either.length', 'way < 1', BT, 'takes any right layout'],
  ['transistor without a gain', 'js/board.mjs', 'forward: 150 / 151', 'forward: 0', BT, 'every case in the transistor gate'],
  ['transistors never fail', 'js/board.mjs', "(p.type === 'transistor' && (", "(false && (", BT, 'two diodes from the base'],
  ['a wrong key: transistor switch', 'modules/b4-03-transistor-switch.arc-module.json', 'X is joined to battery plus, and R1 is 1 kΩ', 'X is joined to battery minus, and R1 is 1 kΩ', BT, 'every case in the transistor gate'],
  ['a wrong key: LED resistor', 'modules/b4-02-diodes-leds.arc-module.json', '"400"', '"750"', BT, 'every number'],
  ['the mistake missing from the first gate', 'js/build-figures.mjs', "'h11 -14'", "'a11 -14'", BT, 'pictures do what'],
  ['the repair refused with the resistor turned', 'js/labs.mjs', 'Math.abs(Math.abs(c.view.part.R1.amps) -', 'Math.abs(c.view.part.R1.amps -', 'labs', 'either way round'],
  ['a capacitor filled without R1', 'js/labs.mjs', 'const throughR1 = c =>', 'const throughR1 = c => true ||', 'labs', 'charge through R1'],
  ['typed holes ignored', 'js/bread-view.mjs', "box.value = ''; use(h);", "box.value = '';", BB, 'from the keyboard'],
  ['the breadboard probes measure nothing', 'js/lab-view.mjs', 'h ? stripOf(h) : null', 'null', BB, 'find the strips'],
  ['prefixes ignored', 'js/numeric.mjs', 'm: 1e-3', 'm: 1', U, 'numbers are tidied'],
];
const run = (dir, suite, name) => new Promise(done => {
  const p = suite === 'release' ? spawn('npm', ['run', '-s', 'test:arc'], { cwd: dir })
    : spawn('node', ['--test', `--test-name-pattern=${name}`, `verification/${suite}.test.mjs`], { cwd: dir });
  let out = ''; p.stdout.on('data', d => { out += d; });
  p.on('close', code => done({ code, ran: !/(# |ℹ )tests 0\b/.test(out) }));
});
const copy = () => { const d = mkdtempSync(join(tmpdir(), 'volta-fi-')); cpSync(ROOT, d, { recursive: true, filter: s => !/\/(\.git|node_modules)(\/|$)/.test(s) }); return d; };
const only = process.argv[2], queue = CASES.filter(c => !only || new RegExp(only).test(c[0])), total = queue.length, bad = [];
await Promise.all([1, 2, 3].map(async () => {
  for (let c; (c = queue.shift());) {
    const [label, file, from, to, suite, name] = c, dir = copy(), path = join(dir, file), src = readFileSync(path, 'utf8');
    let note = '';
    const clean = await run(dir, suite, name);
    if (clean.code || !clean.ran) note = 'the test does not pass on the unbroken copy';
    else if (!src.includes(from)) note = 'the line to break was not found';
    else { writeFileSync(path, src.replace(from, to)); if ((await run(dir, suite, name)).code === 0) note = 'the test still passed'; }
    console.log(`${note ? 'MISS  ' : 'caught'}  ${label}${note ? ': ' + note : ''}`);
    if (note) bad.push(label);
    rmSync(dir, { recursive: true, force: true });
  }
}));
console.log(`${total - bad.length} of ${total} caught`);
process.exit(bad.length ? 1 : 0);
