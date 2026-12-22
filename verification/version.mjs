import { readFileSync } from 'node:fs';
const read = f => readFileSync(new URL('../' + f, import.meta.url), 'utf8');
const { VERSION, CHANGES } = await import('../js/version.mjs');
const claims = {
  'js/version.mjs': VERSION,
  'js/version.mjs changelog': CHANGES[0].v,
  'sw.js': read('sw.js').match(/volta-v([\d.]+)/)?.[1],
  'package.json': JSON.parse(read('package.json')).version,
  'modules/index.json': JSON.parse(read('modules/index.json')).generated_for.split(' ')[1],
};
const bad = Object.entries(claims).filter(([, v]) => v !== VERSION);
console.log(bad.length ? `version drift: ${JSON.stringify(claims)}` : `version: all ${Object.keys(claims).length} places say ${VERSION}`);
process.exit(bad.length ? 1 : 0);
