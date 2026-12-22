#!/usr/bin/env node
/**
 * RELEASE.json: the version and the SHA-256 of every shipped file.
 *
 *   node tools/release.mjs                    write RELEASE.json (do this last, before tagging)
 *   node tools/release.mjs --check            every shipped file matches it, and none is missing from it
 *   node tools/release.mjs --check a.mjs ...  only these files match it
 *
 * An app copies RELEASE.json, this file and the parts it uses into one folder, keeping the paths,
 * then runs the last form in its own tests. It has no dependencies.
 */
import { createHash } from 'node:crypto';
import { readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { join, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..'), SHIPPED = ['spec', 'engine', 'schema', 'conformance', 'modules', 'tools'];
const walk = d => existsSync(join(root, d)) ? readdirSync(join(root, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(`${d}/${e.name}`) : [`${d}/${e.name}`]) : [];
const hash = p => createHash('sha256').update(readFileSync(join(root, p))).digest('hex');
const args = process.argv.slice(2);

if (args[0] !== '--check') {
  const { version } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'));
  const files = Object.fromEntries(SHIPPED.flatMap(walk).sort().map(p => [p, hash(p)]));
  writeFileSync(join(root, 'RELEASE.json'), JSON.stringify({ name: 'arc', version, files }, null, 2) + '\n');
  console.log(`RELEASE.json: ARC ${version}, ${Object.keys(files).length} files`);
} else {
  const { version, files } = JSON.parse(readFileSync(join(root, 'RELEASE.json'), 'utf8')), asked = args.slice(1), bad = [];
  for (const p of asked.length ? asked : Object.keys(files)) {
    if (!files[p]) bad.push(`${p} is not part of ARC ${version}`);
    else if (!existsSync(join(root, p))) bad.push(`${p} is missing`);
    else if (hash(p) !== files[p]) bad.push(`${p} differs from ARC ${version}`);
  }
  if (!asked.length) for (const p of SHIPPED.flatMap(walk)) if (!files[p]) bad.push(`${p} is not in RELEASE.json`);
  bad.forEach(b => console.log(`  FAIL ${b}`));
  console.log(bad.length ? `${bad.length} problems against ARC ${version}` : `ARC ${version}: ${asked.length || Object.keys(files).length} files match the release`);
  process.exit(bad.length ? 1 : 0);
}
