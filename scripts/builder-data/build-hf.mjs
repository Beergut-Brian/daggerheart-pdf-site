// Adds the Hope & Fear rows (run D3) to app/data/daggerheart/*.json. Run after build.mjs (which writes the Core rows).
// Pass A (extract-a-hf.mjs, re-run here) + summaries-hf.json (our wording) + names-hf.json (the page's spelling of each name)
// + resolutions-hf.json (values read off the page images). The OCR text is written to work/exact-hf.json (internal, never shipped).
// Usage: node scripts/builder-data/build-hf.mjs   (build.mjs calls it)
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, WORK, loadBook, readJson, writeJson, slug } from './lib.mjs';

const OUT = path.join(ROOT, 'app/data/daggerheart');
const D = path.join(ROOT, 'scripts/builder-data');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'builder-a-hf-'));
execFileSync(process.execPath, [path.join(D, 'extract-a-hf.mjs'), tmp], { stdio: 'inherit' });
const A = (f) => readJson(path.join(tmp, f + '.json'));
const summaries = readJson(path.join(D, 'summaries-hf.json'));
const names = readJson(path.join(D, 'names-hf.json'));
const res = readJson(path.join(D, 'resolutions-hf.json'));
const meta = readJson(path.join(D, 'version-meta.json'));
const hf = loadBook('hope-and-fear');
const BOOK = 'hope-and-fear';
const exact = {};
const problems = [];
const sq = (s) => s.replace(/\s+/g, '').toLowerCase();

const src = (pdf, extra = {}) => ({ book: BOOK, page: pdf - 1, pdf, ...extra });
const summary = (key) => { const s = summaries[key]; if (!s) problems.push(`missing summary ${key}`); return s ?? '?'; };
const canon = (n) => { const k = sq(n); const c = res.nameFix[k] ?? names[k]; if (!c) problems.push(`no page spelling for "${n}"`); return c ?? n; };
const withEffects = (o, effects) => (effects?.length ? { ...o, effects } : o);
// the printable copies of a row (cards, sheets) when the name is on that page
// `probes` are strings that must all be on the printable page: a feature name plus its colon for a card, each word of a name for a table row
const also = (name, pdfs, probes = [name]) => {
  for (const p of pdfs) if (probes.every((x) => sq(hf.t(p)).includes(sq(x)))) return { alsoSrc: { book: BOOK, pdf: p, card: name } };
  return {};
};
const idOf = (name) => slug(canon(name));

const fix = (rows) => rows;
const subs = A('subclasses').map((s) => {
  const name = canon(s.name), id = slug(name);
  const tiers = {};
  for (const tier of ['foundation', 'specialization', 'mastery']) {
    const card = `${name} ${tier[0].toUpperCase()}${tier.slice(1)}`;
    tiers[tier] = s[tier].map((f) => {
      const fname = canon(f.name), fid = slug(fname);
      exact[`subclasses/${id}/${fid}`] = f.exact;
      return { ...withEffects({ id: fid, name: fname, summary: summary(`subclasses/${id}/${fid}`) }, f.effects), src: src(s.pdf, { card }) };
    });
  }
  const row = { id, classId: s.classId, name, book: BOOK, spellcastTrait: s.spellcastTrait, src: src(s.pdf), ...also(name, [200, 201, 202], [name, `${s.foundation[0].name}:`, `${s.mastery[0].name}:`]), ...tiers };
  if (s.stances) {
    row.stanceChoice = s.stanceChoice; row.focus = s.focus;
    row.stances = s.stances.map((st) => {
      const stn = canon(st.name), sid = slug(stn);
      exact[`stances/${sid}`] = st.exact;
      return { id: sid, name: stn, tier: st.tier, summary: summary(`stances/${sid}`), src: src(13), ...also(stn, [184], [`${stn}:`]) };
    });
  }
  return row;
});

const qs = A('questions');
const classes = A('classes').map((c) => {
  const q = qs.find((x) => x.classId === c.id);
  const mk = (f) => {
    const fname = canon(f.name), id = slug(fname);
    exact[`classes/${c.id}/${id}`] = f.exact;
    return { ...withEffects({ id, name: fname, summary: summary(`classes/${c.id}/${id}`) }, f.effects), src: src(c.pdf) };
  };
  exact[`classes/${c.id}/hopeFeature`] = c.hopeFeature.exact;
  const hn = canon(c.hopeFeature.name);
  const row = {
    id: c.id, name: c.name, book: BOOK, src: src(c.pdf),
    domains: c.domains, evasion: c.evasion, hp: c.hp, classItems: c.classItems,
    hopeFeature: { id: slug(hn), name: hn, cost: c.hopeFeature.cost, summary: summary(`classes/${c.id}/hopeFeature`), src: src(c.pdf) },
    classFeatures: c.classFeatures.map(mk),
    subclassIds: c.subclassIds.map((x) => slug(canon(x.replace(/-/g, ' ')))),
    backgroundQs: q.background.length, connectionQs: q.connections.length,
    qSrc: src(q.pdf),
  };
  for (const k of ['grantedWeapon', 'comboDie', 'patron']) if (c[k] !== undefined) row[k] = c[k];
  return row;
});
const questions = qs.map((q) => {
  exact[`questions/${q.classId}`] = { background: q.background, connections: q.connections };
  return {
    classId: q.classId, book: BOOK, src: src(q.pdf),
    background: q.background.map((_, i) => summary(`questions/${q.classId}/background/${i}`)),
    connections: q.connections.map((_, i) => summary(`questions/${q.classId}/connections/${i}`)),
  };
});

const ancestries = A('ancestries').map((a) => ({
  id: a.id, name: a.name, book: BOOK, src: src(a.pdf), ...also(a.name, [203], [a.name, `${a.features[0].name}:`, `${a.features[1].name}:`]),
  blurb: summary(`ancestries/${a.id}/blurb`),
  features: a.features.map((f) => {
    const fname = canon(f.name), id = slug(fname);
    exact[`ancestries/${a.id}/${id}`] = f.exact;
    return { ...withEffects({ id, name: fname, position: f.position, summary: summary(`ancestries/${a.id}/${id}`) }, f.effects), src: src(a.pdf) };
  }),
}));
const communities = A('communities').map((c) => {
  const fname = canon(c.feature.name), id = slug(fname);
  exact[`communities/${c.id}/${id}`] = c.feature.exact;
  return {
    id: c.id, name: c.name, book: BOOK, src: src(c.pdf), ...also(c.name, [204], [c.name, `${c.feature.name}:`]),
    blurb: summary(`communities/${c.id}/blurb`),
    feature: { ...withEffects({ id, name: fname, summary: summary(`communities/${c.id}/${id}`) }, c.feature.effects), src: src(c.pdf) },
  };
});
const cards = A('domain-cards').map((c) => {
  const name = canon(c.name), id = slug(name);
  exact[`domain-cards/${id}`] = c.exact;
  return { id, name, domain: c.domain, level: c.level, type: c.type, recall: c.recall, book: BOOK, src: src(c.pdf), ...also(name, [198], [name]), summary: summary(`domain-cards/${id}`) };
});
const weapons = A('weapons').map((w) => {
  if (w.feature) exact[`weapons/${w.id}`] = w.feature.exact;
  return {
    id: w.id, name: w.name, book: BOOK, src: src(w.pdf, {}), ...also(w.name, [183], w.name.split(' ')), tier: w.tier, slot: w.slot, category: w.category,
    trait: w.trait, range: w.range, damage: w.damage, burden: w.burden,
    feature: w.feature ? { name: canon(w.feature.name), summary: summary(`weapons/${w.id}`) } : null,
    effects: w.effects,
  };
});
const armor = A('armor').map((a) => {
  if (a.feature) exact[`armor/${a.id}`] = a.feature.exact;
  return {
    id: a.id, name: a.name, book: BOOK, src: src(a.pdf), ...also(a.name, [183], a.name.split(' ')), tier: a.tier,
    baseThresholds: a.baseThresholds, baseScore: a.baseScore,
    feature: a.feature ? { name: canon(a.feature.name), summary: summary(`armor/${a.id}`) } : null,
    effects: a.effects,
  };
});
void fix; void idOf;

const add = { classes, subclasses: subs, questions, ancestries, communities, 'domain-cards': cards, weapons, armor };
// resolutions: values read off the page images (the OCR could not give them)
for (const o of res.overrides) {
  const row = add[o.file]?.find?.((r) => r.id === o.id);
  if (!row) { problems.push(`override target missing: ${o.file}/${o.id}`); continue; }
  let t = row; const parts = o.path.split('.');
  for (const p of parts.slice(0, -1)) t = t[p];
  t[parts.at(-1)] = o.value;
}
for (const [n, v] of Object.entries(add)) {
  const bad = JSON.stringify(v).match(/"\?"|"note"/);
  if (bad) problems.push(`${n}: an unresolved value is left (${bad[0]})`);
  JSON.stringify(v, (k, x) => (x === undefined ? (problems.push('undefined value'), null) : x));
}
if (problems.length) {
  console.error('build-hf refused:\n' + [...new Set(problems)].map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
const merged = {};
for (const [n, v] of Object.entries(add)) {
  const core = readJson(path.join(OUT, n + '.json')).filter((r) => (r.book ?? 'core') === 'core');
  merged[n] = [...core, ...v];
  writeJson(path.join(OUT, n + '.json'), merged[n]);
}
const countsOf = (book) => {
  const f = (n) => merged[n].filter((r) => (r.book ?? 'core') === book).length;
  return { classes: f('classes'), subclasses: f('subclasses'), ancestries: f('ancestries'), communities: f('communities'), domainCards: f('domain-cards'), weapons: f('weapons'), armor: f('armor') };
};
const sha = {};
try { for (const line of fs.readFileSync(path.join(process.env.PDF_DIR || '/srv/ai-hub/jobs/daggerheart-site-2026-10-23/pdfs', 'SHA256SUMS'), 'utf8').split('\n')) { const [h, f] = line.trim().split(/\s+/); if (f) sha[f] = h; } } catch { /* the build refuses below */ }
const version = readJson(path.join(OUT, 'version.json'));
version.dataVersion = meta.dataVersion; version.date = meta.date;
version.books[BOOK] = { pages: hf.pages, offset: 'printed page = pdf page - 1', pdfFile: 'Daggerheart-Hope-and-Fear.pdf', sha256: sha['Daggerheart-Hope-and-Fear.pdf'] ?? null };
version.counts = { core: countsOf('core'), [BOOK]: countsOf(BOOK) };
if (!version.books[BOOK].sha256) { console.error('build-hf refused: SHA256SUMS has no Hope-and-Fear entry (set PDF_DIR)'); process.exit(1); }
writeJson(path.join(OUT, 'version.json'), version);
writeJson(path.join(WORK, 'exact-hf.json'), exact);
fs.rmSync(tmp, { recursive: true, force: true });
console.log(`added Hope & Fear rows; counts ${JSON.stringify(version.counts[BOOK])}`);
