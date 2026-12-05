// Seeds summaries-hf.json (our own wording) and names-hf.json (the page's spelling of each name, with spaces) from pass B of Hope & Fear.
// Pass A reads names off the OCR, which runs words together ("MarkedforDeath"); build-hf.mjs looks each one up here by its space-less form.
// The book's exact wording never leaves work/. Usage: node scripts/builder-data/pull-summaries-hf.mjs
import path from 'node:path';
import { ROOT, WORK, readJson, writeJson, slug } from './lib.mjs';

const b = (f) => readJson(path.join(WORK, 'b-hf', f + '.json'));
const S = {}, N = {};
const put = (k, v) => { if (typeof v === 'string' && v.trim()) S[k] = v.trim(); };
const name = (n) => { if (n) N[n.replace(/\s+/g, '').toLowerCase()] = n; };

for (const c of b('classes')) {
  name(c.name); name(c.hopeFeature?.name);
  put(`classes/${c.id}/hopeFeature`, c.hopeFeature?.summary);
  for (const f of c.classFeatures ?? []) { name(f.name); put(`classes/${c.id}/${slug(f.name)}`, f.summary); }
}
for (const s of b('subclasses')) {
  name(s.name);
  for (const tier of ['foundation', 'specialization', 'mastery']) for (const f of s[tier] ?? []) { name(f.name); put(`subclasses/${s.id}/${slug(f.name)}`, f.summary); }
  for (const st of s.stances ?? []) { name(st.name); put(`stances/${slug(st.name)}`, st.summary); }
}
for (const q of b('questions')) {
  q.background.forEach((x, i) => put(`questions/${q.classId}/background/${i}`, x));
  q.connections.forEach((x, i) => put(`questions/${q.classId}/connections/${i}`, x));
}
for (const a of b('ancestries')) {
  name(a.name); put(`ancestries/${a.id}/blurb`, a.blurb);
  for (const f of a.features) { name(f.name); put(`ancestries/${a.id}/${slug(f.name)}`, f.summary); }
}
for (const c of b('communities')) {
  name(c.name); put(`communities/${c.id}/blurb`, c.blurb);
  name(c.feature.name); put(`communities/${c.id}/${slug(c.feature.name)}`, c.feature.summary);
}
for (const c of b('domain-cards')) { name(c.name); put(`domain-cards/${c.id}`, c.summary); }
for (const w of b('weapons')) { name(w.name); if (w.feature) name(w.feature.name); put(`weapons/${w.id}`, w.feature?.summary); }
for (const a of b('armor')) { name(a.name); if (a.feature) name(a.feature.name); put(`armor/${a.id}`, a.feature?.summary); }

// rewordings made after the copy check (a run of 12+ words taken from the page)
const edits = readJson(path.join(ROOT, 'scripts/builder-data/summaries-hf-edits.json'));
for (const [k, v] of Object.entries(edits)) put(k, v);
const sorted = (o) => Object.fromEntries(Object.entries(o).sort(([x], [y]) => x.localeCompare(y)));
writeJson(path.join(ROOT, 'scripts/builder-data/summaries-hf.json'), sorted(S));
writeJson(path.join(ROOT, 'scripts/builder-data/names-hf.json'), sorted(N));
console.log(`${Object.keys(S).length} summaries, ${Object.keys(N).length} names`);
