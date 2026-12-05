// Seeds scripts/builder-data/summaries.json from pass B (the reader's own-words summaries, blurbs and question paraphrases).
// The result is committed and is the only source of display wording; the book's exact wording never leaves work/.
// The DATA-PLAN sample rows (tests/unit/fixtures/builder-sample.json) keep their already-checked wording.
// Usage: node scripts/builder-data/pull-summaries.mjs
import path from 'node:path';
import { ROOT, WORK, readJson, writeJson, slug } from './lib.mjs';

const res = readJson(path.join(ROOT, 'scripts/builder-data/resolutions.json'));
const alias = (id) => res.bIdAlias[id] ?? id;
const b = (f) => readJson(path.join(WORK, 'b', f + '.json'));
const S = {};
const put = (k, v) => { if (typeof v === 'string' && v.trim()) S[k] = v.trim(); };

for (const c of b('classes')) {
  put(`classes/${c.id}/hopeFeature`, c.hopeFeature?.summary);
  for (const f of c.classFeatures ?? []) put(`classes/${c.id}/${slug(f.name)}`, f.summary);
}
for (const s of b('subclasses')) {
  for (const tier of ['foundation', 'specialization', 'mastery']) for (const f of s[tier] ?? []) put(`subclasses/${s.id}/${slug(f.name)}`, f.summary);
}
for (const q of b('questions')) {
  q.background.forEach((x, i) => put(`questions/${q.classId}/background/${i}`, x));
  q.connections.forEach((x, i) => put(`questions/${q.classId}/connections/${i}`, x));
}
for (const a of b('ancestries')) {
  const id = alias(a.id);
  put(`ancestries/${id}/blurb`, a.blurb);
  for (const f of a.features) put(`ancestries/${id}/${slug(f.name)}`, f.summary);
}
for (const c of b('communities')) {
  put(`communities/${c.id}/blurb`, c.blurb);
  put(`communities/${c.id}/${slug(c.feature.name)}`, c.feature.summary);
}
for (const c of b('domain-cards')) put(`domain-cards/${c.id}`, c.summary);
for (const w of b('weapons')) put(`weapons/${w.id}`, w.feature?.summary);
for (const a of b('armor')) put(`armor/${a.id}`, a.feature?.summary);

// rewordings made after the copy check (a run of 12+ words taken from the page)
for (const [k, v] of Object.entries(readJson(path.join(ROOT, 'scripts/builder-data/summaries-edits.json')))) put(k, v);

// the checked sample wording wins
const fx = readJson(path.join(ROOT, 'tests/unit/fixtures/builder-sample.json'));
for (const c of fx.classes) {
  put(`classes/${c.id}/hopeFeature`, c.hopeFeature.summary);
  for (const f of c.classFeatures) put(`classes/${c.id}/${f.id}`, f.summary);
}
for (const s of fx.subclasses) for (const tier of ['foundation', 'specialization', 'mastery']) for (const f of s[tier]) put(`subclasses/${s.id}/${f.id}`, f.summary);
for (const a of fx.ancestries) {
  put(`ancestries/${a.id}/blurb`, a.blurb);
  for (const f of a.features) put(`ancestries/${a.id}/${f.id}`, f.summary);
}
writeJson(path.join(ROOT, 'scripts/builder-data/summaries.json'), Object.fromEntries(Object.entries(S).sort(([x], [y]) => x.localeCompare(y))));
console.log(`${Object.keys(S).length} summaries`);
