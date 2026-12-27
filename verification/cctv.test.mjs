/* Security cameras: every gate and worked example worked out again from its own words and numbers, and the models
   behind the labs checked by a second method. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CABLES, CCTV_GATE, ENDS, FAULTS_CCTV, LENSES, PLACES, hasPicture, linkResult, makeLink, makeRun, makeSite, makeSystem, runView, siteView, systemVolts, thinnest } from '../js/cctv.mjs';
import { GATE_PLACES } from '../js/cctv-art.mjs';
import { figure } from '../js/figures.mjs';
import { labById, LABS } from '../js/labs.mjs';

const json = p => JSON.parse(readFileSync(new URL('../' + p, import.meta.url)));
const index = json('modules/index.json').modules, by = slug => json('modules/' + index.find(m => m.id === 'volta.cctv.' + slug).file), SLUGS = ['placing', 'cable', 'power', 'fault'];
const near = (x, want, tol = 0.01, note = '') => assert.ok(Math.abs(x - want) <= Math.abs(want) * tol + 1e-9, `${note} ${x} is not ${want}`);
function gate(slug, want, tol = 0.012) {
  const { accept, slot_labels: labels } = by(slug).gate.validation_payload; assert.equal(accept.length, want.length, slug);
  accept.forEach((keys, i) => { for (const k of keys) typeof want[i] === 'string' ? assert.equal(k, want[i], labels[i]) : near(Number(k), want[i], tol, labels[i]); });
}
/** Each number has to be in the worked example, in this order. */
function says(slug, ...values) { let from = 0; const text = by(slug).content.reading_markdown.split('## Worked example')[1]; for (const v of values) { const at = text.indexOf(String(v), from); assert.ok(at >= 0, `${slug}: ${v} is not in the example, or is out of order`); from = at; } }

test('placing: the gate and the example, by similar triangles and from the drawing', () => {
  const wide = (ft, f) => ft / f * 4.8, fine = (ft, f) => 1920 / wide(ft, f);
  const shortest = [2.8, 4, 6, 12].find(f => fine(40, f) >= 80), at = Object.fromEntries(Object.entries(GATE_PLACES).map(([k, place]) => [k, siteView(makeSite({ place, target: 'door', lens: 6 }))]));
  const good = Object.keys(at).filter(k => !at[k].dark && !at[k].prying), nosy = Object.keys(at).filter(k => !at[k].dark && at[k].prying); assert.equal(good.length, 1); assert.equal(nosy.length, 1);
  gate('placing', [wide(40, 6), fine(40, 6), 'Recognizing someone you already know', `${shortest} mm`, good[0], nosy[0], 'Leave the microphones off until the recording law is checked']);
  assert.ok(fine(40, 6) >= 40 && fine(40, 6) < 80); says('placing', wide(25, 4), fine(25, 4), 1920 / 80, wide(25, 6), fine(25, 6));
});
test('placing: a place that looks into the fitting rooms or the light does so with every lens, and the good place with none', () => {
  for (const lens of LENSES) { for (const [place, dark, prying] of [['frontRight', false, true], ['frontLeft', false, false], ['back', true, null]]) { const v = siteView(makeSite({ place, lens, target: 'door' })); assert.equal(v.dark, dark, `${place} ${lens}`); if (prying !== null) assert.equal(v.prying, prying, `${place} ${lens}`); } }
  for (const place of Object.keys(PLACES)) { const near2 = siteView(makeSite({ place, lens: 4 })), far = siteView(makeSite({ place, lens: 12 })); near(near2.width / far.width, 3); near(near2.px * near2.width, 1920); }
});
test('cable: each line of the gate, against the reading\'s limits and the lab model', () => {
  const b = by('cable').gate.validation_payload.buckets, all = Object.values(b).flat(), ft = re => Number(all.find(x => re.test(x)).match(/(\d+) ft/)[1]); assert.equal(all.length, 12); assert.equal(new Set(all).size, 12);
  assert.equal(linkResult(makeLink({ feet: ft(/HD-TVI/), cable: 'coax', ends: 'bnc' })).ok, true); assert.equal(linkResult(makeLink({ camera: 'net', feet: ft(/^Reaches/), cable: 'cat', ends: 'rj45' })).ok, true);
  assert.equal(linkResult(makeLink({ feet: ft(/steel center/), cable: 'tv', ends: 'bnc' })).ok, false); assert.equal(linkResult(makeLink({ camera: 'net', feet: ft(/^One network cable/), cable: 'cat', ends: 'rj45' })).ok, false); says('cable', 420, 'under 1,000 ft', 260, 'under 328 ft');
});
test('cable: of every way to join a camera, only the matching ones give a picture, and each refusal says why', () => {
  const works = (camera, feet, middle) => Object.keys(CABLES).flatMap(cable => Object.keys(ENDS).filter(ends => { const r = linkResult(makeLink({ camera, feet, cable, ends, middle })); assert.match(r.why, /^[A-Z].*\.$/); return r.ok; }).map(ends => `${cable}+${ends}`));
  assert.deepEqual(works('coax', 300, false), ['coax+bnc', 'cat+balun', 'clad+balun']); assert.deepEqual(works('coax', 800, false), ['coax+bnc']); assert.deepEqual(works('net', 328, false), ['cat+rj45']); assert.deepEqual(works('net', 329, false), []); assert.deepEqual(works('net', 550, true), ['cat+rj45']); assert.deepEqual(works('coax', 300, true), []);
});
test('power: the gate and the example, one wire at a time', () => {
  const ends = (ft, ohms, amps) => { const r = ft * ohms / 1000; return 12 - 2 * r * amps; }, WIRE = { '22 AWG': 16.1, '20 AWG': 10.2, '18 AWG': 6.4, '16 AWG': 4 };
  const night = ends(200, 10.2, 0.55), day = ends(200, 10.2, 0.2); assert.ok(night < 10.8 && day > 10.8);
  gate('power', [4 * 0.55, 4 * 0.55 / 0.8, 12 - night, night, 'It gives a picture by day and restarts at night', Object.keys(WIRE).find(w => ends(200, WIRE[w], 0.55) >= 10.8)], 0.02);
  says('power', '4 A', '5 A', (12 - ends(150, 10.2, 0.5)).toFixed(2), ends(150, 10.2, 0.5).toFixed(2), (12 - ends(150, 6.4, 0.5)).toFixed(2), ends(150, 6.4, 0.5).toFixed(2));
  for (const feet of [100, 220, 260]) for (const awg of [16, 18, 20, 22]) near(runView(makeRun({ feet, awg, dark: true })).volts, ends(feet, WIRE[`${awg} AWG`], 0.5));
  for (const feet of [220, 240, 260]) { const r = makeRun({ feet }); assert.equal(runView(r).works, true, 'fine by day'); assert.equal(runView({ ...r, dark: true }).works, false); assert.equal(thinnest(r), 16); }
});
test('fault: the gate is what its own bench shows, and every fault can be told from the others', () => {
  const s = makeSystem(CCTV_GATE.fault, CCTV_GATE), v = (at, dark) => systemVolts({ ...s, dark }, at); assert.equal(hasPicture(s), true); assert.equal(hasPicture({ ...s, dark: true }), false);
  gate('fault', [v('box', true), v('camera', false), v('camera', true), (v('box', true) - v('camera', true)) / 0.6, FAULTS_CCTV.joint, 'The voltage at the camera at night, with the picture on'], 0.001); says('fault', '0 V', '12.0 V', '11.7 V');
  assert.deepEqual(by('fault').gate.validation_payload.slot_options[4], Object.values(FAULTS_CCTV));
  const seen = f => { const m = makeSystem(f), out = []; for (const dark of [false, true]) { out.push(Math.sign(systemVolts({ ...m, dark }, 'box')), Math.sign(systemVolts({ ...m, dark }, 'camera'))); for (const swap of ['', 'spare', 'lead', 'other']) out.push(hasPicture({ ...m, dark, ...(swap && { [swap]: true }) })); } return out.join(); };
  assert.equal(new Set(['', ...Object.keys(FAULTS_CCTV)].map(seen)).size, 8);
  for (const extra of [3.5, 4, 4.5]) { const m = makeSystem('joint', { extra }); assert.equal(hasPicture(m), true); assert.equal(hasPicture({ ...m, dark: true }), false); }
});
test('the numbers on the real-parts bench, worked out by hand', () => {
  const camera = loads => { const load = 470 / loads; return 9 * load / (47 + load + 47); };      // the cable takes its share on the way out and on the way back
  near(camera(1), 7.5, 0.01); near(camera(2), 6.43, 0.01); assert.match(labById('power-the-far-camera').real.steps.join(' '), /7\.5 V.*6\.4 V/s); assert.ok(9 ** 2 / 470 < 0.25, 'cool enough for a quarter-watt part');
});
test('safety: every camera lesson says it has only an AI review, and more than 24 V DC is named only as Power over Ethernet, for study', () => {
  for (const s of SLUGS) {
    const m = by(s), text = JSON.stringify(m); assert.ok(!m.provenance.reviewed_by && !m.provenance.reviewed_at, s); assert.equal(m.dag_branch, 'ee.cctv');
    for (const line of m.content.reading_markdown.split('\n')) for (const [, v] of line.matchAll(/(\d+) V\b/g)) if (+v > 24) assert.match(`${line} ${m.content.reading_markdown}`, /Power over Ethernet|PoE/, line);
    for (const [, f] of text.matchAll(/!\[fig:([\w-]+)\]/g)) assert.ok(figure(f), f);
  }
  assert.match(by('placing').content.reading_markdown, /Never where people undress.*not legal advice/s);
  const mine = LABS.filter(l => /^volta\.cctv\./.test(l.module)); assert.equal(mine.length, 4); assert.deepEqual(mine.filter(l => l.poe).map(l => [l.id, l.theory, l.real]), [['cable-and-plugs', true, undefined]]);
});
