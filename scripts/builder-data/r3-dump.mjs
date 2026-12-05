// R3a fact-check helper: writes every Hope and Fear row, all fields, one JSON line per row, grouped by area, for the checkers.
// Usage: node scripts/builder-data/r3-dump.mjs <outDir>
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'app', 'data', 'daggerheart');
const out = process.argv[2];
fs.mkdirSync(out, { recursive: true });
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f + '.json'), 'utf8'));
const strip = (k, v) => (k === 'book' ? undefined : v);
const groups = {
  classes: ['classes', 'questions'],
  subclasses: ['subclasses'],
  heritage: ['ancestries', 'communities'],
  gear: ['domain-cards', 'weapons', 'armor'],
};
for (const [g, files] of Object.entries(groups)) {
  const lines = [];
  for (const f of files) for (const r of load(f).filter((x) => x.book === 'hope-and-fear')) lines.push(`${f}\t${JSON.stringify(r, strip)}`);
  fs.writeFileSync(path.join(out, `${g}.txt`), lines.join('\n') + '\n');
  console.log(g, lines.length);
}
