/* A test only counts if it fails when the thing it guards is removed.
   Each case breaks one line in a scratch copy and expects the named test to go red.
   Run: node verification/fault-injection.mjs */
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawn } from 'node:child_process';

const ROOT = new URL('..', import.meta.url).pathname;
const U = 'unit', B = 'browser';
const CASES = [
  ['hints forgotten on reopen', 'js/arc.mjs', 'if (a && Date.now() - a.started < ATTEMPT_LIFE) return a;', '', B, 'skill gate'],
  ['confidence not required', 'js/arc.mjs', "return { error: 'Record your confidence first.' }", '{}', B, 'unfinished or unreadable'],
  ['blanks accepted', 'js/arc.mjs', "if (!raw) return { error: 'Fill in every blank.' };", '', B, 'unfinished or unreadable'],
  ['unreadable numbers scored', 'js/arc.mjs', 'if (!t.ok) return', 'if (false) return', B, 'unfinished or unreadable'],
  ['retake skips the day-1 wait', 'js/arc.mjs', 'state.cards[id].due = new Date(Date.now() + DAY).toISOString();', ';', B, 'slipped review'],
  ['every lapse counted as recalled', 'js/arc.mjs', "{ type: 'DRILL', q, next", "{ type: 'DRILL', q: 5, next", B, 'slipped review'],
  ['other apps\' caches deleted', 'sw.js', "k.startsWith('volta-') && k !== CACHE", 'k !== CACHE', B, 'offline'],
  ['no cache refill', 'sw.js', "if (e.data === 'ensure')", 'if (false)', B, 'offline'],
  ['a module missing offline', 'sw.js', 'modules.map(m => need', 'modules.slice(1).map(m => need', B, 'offline'],
  ['content wider than a phone', 'css/app.css', 'main.wrap{', '.trace{min-width:420px}main.wrap{', B, 'layout holds at 300px'],
  ['a view hides a needed lesson', 'modules/index.json', '"shared"', '"electrical"', U, 'no view ever'],
  ['reading earns a percentage', 'js/arc.mjs', "if (!['PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING'", "if (!['PHASE_2_GATE', 'PHASE_3_SYNTHESIS', 'CONSOLIDATION_PENDING'", B, 'percentages'],
  ['field filter ignored', 'js/app.mjs', 'arc.modules.filter(m => inFocus(m))', 'arc.modules', B, 'field switch'],
  ['wires that do not join', 'js/board.mjs', 'if (!w.broken) up[root(w.a)]', 'if (w.broken) up[root(w.a)]', 'labs', 'series divides'],
  ['LEDs never burn out', 'js/board.mjs', 's.part[p.id].amps > LIMIT.led', 'false', 'labs', 'consequences'],
  ['ohms allowed on a live board', 'js/board.mjs', 'Math.abs(s.probe) > LIVE', 'false', 'labs', 'dead circuit'],
  ['capacitors never drain', 'js/lab-view.mjs', 'advance(board, dt / 5)', 'advance(board, 0)', B, 'prove it dead'],
  ['reading a lesson wipes the lab', 'js/app.mjs', "if ($('.lab', main)?.dataset.labOpen === labId) return;", '', B, 'light a lamp'],
  ['a lab over 24 V', 'js/labs.mjs', 'const V = 9;', 'const V = 48;', 'labs', 'no lab goes over'],
  ['voltage warning missing from the AC lab', 'js/lab-view.mjs', "lab.theory ? DANGER : ''", "''", B, 'meter guide'],
  ['jack ignored', 'js/board.mjs', "const jackOf = m => m.jack || jackFor(m.mode);", "const jackOf = m => jackFor(m.mode);", 'labs', 'the jack decides'],
  ['a zero-volt AC trap gone', 'js/board.mjs', "show(isAC ? 0 : s.probe, 2)", "show(s.probe, 2)", 'labs', 'each setting reads'],
  ['a guide setting with no station', 'js/labs.mjs', "at: 'temp',", '', U, 'meter guide'],
  ['tools ignore the field switch', 'js/app.mjs', 'kit.items.filter(i => inFocus(i))', 'kit.items', B, 'tools and materials'],
  ['a tool over 24 V', 'data/kit.json', '12 V vehicles', '120 V outlets', U, 'tools and materials'],
  ['voltage warning missing', 'js/app.mjs', "g.theory ? DANGER", "false ? DANGER", B, 'dangerous-voltage'],
  ['review notice missing', 'js/app.mjs', '`${reviewNotice(m)}<div', '`<div', B, 'reviewed by AI only'],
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
