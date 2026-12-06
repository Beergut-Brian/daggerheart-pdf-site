// Run L1C: compare pass A (work/a-l1c) with pass B (work/b-l1c), then build transformations.json,
// suggested-traits.json and community-adjectives.json in app/data/daggerheart.
// Differences are written to work/diff-l1c.md; a difference not listed in resolutions-l1c.json stops the build.
// Usage: node scripts/builder-data/build-l1c.mjs
import path from 'node:path';
import { ROOT, WORK, norm, readJson, slug, writeJson } from './lib.mjs';

const OUT = path.join(ROOT, 'app/data/daggerheart');
const A = (f) => readJson(path.join(WORK, 'a-l1c', f));
const B = (f) => readJson(path.join(WORK, 'b-l1c', f));
const res = readJson(path.join(ROOT, 'scripts/builder-data/resolutions-l1c.json')); // { "<key>": { value, why } }
const diffs = [];
const unresolved = [];
const cmp = (key, a, b, store) => {
  const same = JSON.stringify(a) === JSON.stringify(b);
  if (same) return b;
  const r = res[key];
  diffs.push(`| ${key} | ${JSON.stringify(a)} | ${JSON.stringify(b)} | ${r ? JSON.stringify(r.value) + ' (' + r.why + ')' : '**UNRESOLVED**'} |`);
  if (!r) { unresolved.push(key); return b; }
  return r.value;
};

// ---- adjectives
const adjA = A('adjectives.json'), adjB = B('adjectives.json');
const adjectives = adjB.map((b) => {
  const a = adjA.find((x) => x.pdf === b.pdf && x.book === b.book);
  const id = slug(b.name);
  const list = cmp(`adjectives.${id}`, a?.adjectives ?? null, b.adjectives);
  if (list.length !== 6) unresolved.push(`adjectives.${id}: ${list.length} words`);
  cmp(`adjectives.${id}.name`, a?.name, b.name);
  return { communityId: id, book: b.book, src: { book: b.book, page: b.pdf - 1, pdf: b.pdf }, adjectives: list };
});

// ---- suggested traits (class guide)
const stA = A('suggested-traits.json'), stB = B('suggested-traits.json');
const weaponId = { 'Small Dagger': 'small-dagger', 'Round Shield': 'round-shield' };
const wid = (n) => weaponId[n] ?? slug(n);
const rangeId = (r) => ({ 'Very Close': 'veryClose', 'Very Far': 'veryFar' }[r] ?? r.toLowerCase());
const wrec = (w) => (w ? { weaponId: wid(w.name), name: w.name, trait: w.trait, range: rangeId(w.range), damage: { dice: w.dice, mod: w.mod, type: w.type } } : null);
const suggested = stB.map((b) => {
  const a = stA.find((x) => x.pdf === b.pdf);
  const k = `guide.${b.classId}`;
  cmp(`${k}.classId`, a?.classId, b.classId);
  const traits = cmp(`${k}.traits`, a?.traits, b.traits);
  const primary = cmp(`${k}.primary`, a?.primary, b.primary);
  const secondary = cmp(`${k}.secondary`, a?.secondary ?? null, b.secondary ?? null);
  const armor = cmp(`${k}.armor`, a?.armor, b.armor);
  return {
    classId: b.classId, traits, primaryWeapon: wrec(primary), secondaryWeapon: wrec(secondary),
    armor: { armorId: slug(armor.name), name: armor.name, baseThresholds: { major: armor.major, severe: armor.severe }, baseScore: armor.score },
    src: { guide: 'Class guide', pdf: b.pdf },
  };
});

// ---- transformations (H&F pdf 36-41). Pass A keeps the OCR text of the feature block; pass B has the page-image summaries.
const trA = A('transformations.json'), trB = B('transformations.json');
const tok = (s) => [...new Set((s.replace(/\s+/g, ' ').match(/\b\d*d\d+\b|\b\d+\b/gi) ?? []).map((x) => x.toLowerCase()))].sort();
const transformations = trB.rows.map((b) => {
  const a = trA.find((x) => x.pdf === b.pdf);
  cmp(`transformations.${b.id}.name`, norm(a.name), norm(b.name));
  const flat = a.exactFrom.replace(/\s+/g, '').toLowerCase();
  const wanted = b.features.map((f) => f.name);
  cmp(`transformations.${b.id}.featureNames`, wanted.filter((n) => flat.includes(`${n.replace(/\s+/g, '').toLowerCase()}:`)), wanted);
  b.features.forEach((f, i) => {
    const start = a.exactFrom.replace(/\s+/g, ' ').indexOf(`${f.name}: `);
    const nxt = b.features[i + 1] ? a.exactFrom.replace(/\s+/g, ' ').indexOf(`${b.features[i + 1].name}: `) : 1400;
    const seg = a.exactFrom.replace(/\s+/g, ' ').slice(start, nxt > start ? nxt : undefined).split(/ [A-Z]{3,}[ A-Z]{3,}/)[0];
    cmp(`transformations.${b.id}.${slug(f.name)}.numbers`, tok(seg), tok(f.summary));
  });
  return {
    id: b.id, name: b.name, book: 'hope-and-fear', src: { book: 'hope-and-fear', page: b.pdf - 1, pdf: b.pdf },
    blurb: b.blurb, needsGmPermission: true, questionCount: b.questionCount,
    features: b.features.map((f) => ({ id: slug(f.name), name: f.name, summary: f.summary, src: { book: 'hope-and-fear', page: b.pdf - 1, pdf: b.pdf } })),
  };
});

const md = ['| Field | Pass A | Pass B | Stored |', '|---|---|---|---|', ...diffs].join('\n');
import('node:fs').then((fs) => fs.writeFileSync(path.join(WORK, 'diff-l1c.md'), md + '\n'));
if (unresolved.length) { console.error('build refused, unresolved:\n' + unresolved.join('\n') + '\n' + md); process.exit(1); }
writeJson(path.join(OUT, 'transformations.json'), transformations);
writeJson(path.join(OUT, 'suggested-traits.json'), suggested);
writeJson(path.join(OUT, 'community-adjectives.json'), adjectives);
console.log(`built transformations ${transformations.length}, suggested-traits ${suggested.length}, community-adjectives ${adjectives.length}; ${diffs.length} diff lines`);
