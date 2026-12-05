// Build app/data/daggerheart/*.json from pass A (re-run here, so the build is repeatable from the repo) plus
// summaries.json (our own wording), overrides.json (hand-entered scaling) and resolutions.json (decisions from the diff).
// The book's exact wording is written to work/exact.json (internal check file, outside the repo, never shipped).
// Refuses to build when pass A holds a "?" or a note, or a summary is missing.
// Usage: node scripts/builder-data/build.mjs
import path from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { ROOT, WORK, loadBook, readJson, writeJson, slug, norm, artCards } from './lib.mjs';

const OUT = path.join(ROOT, 'app/data/daggerheart');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'builder-a-'));
execFileSync(process.execPath, [path.join(ROOT, 'scripts/builder-data/extract-a.mjs'), tmp], { stdio: 'inherit' });
const A = (f) => readJson(path.join(tmp, f + '.json'));
const summaries = readJson(path.join(ROOT, 'scripts/builder-data/summaries.json'));
const overrides = readJson(path.join(ROOT, 'scripts/builder-data/overrides.json'));
const resolutions = readJson(path.join(ROOT, 'scripts/builder-data/resolutions.json'));
const meta = readJson(path.join(ROOT, 'scripts/builder-data/version-meta.json'));
const core = loadBook('core');
const exact = {};
const problems = [];

const src = (pdf, extra = {}) => ({ book: 'core', page: pdf - 1, pdf, ...extra });
const summary = (key) => {
  const s = summaries[key];
  if (!s) problems.push(`missing summary ${key}`);
  return s ?? '?';
};
const withEffects = (o, effects) => (effects?.length ? { ...o, effects } : o);
const noUnparsed = (name, rows) => {
  const bad = JSON.stringify(rows).match(/"\?"|"note"/);
  if (bad) problems.push(`${name}: pass A left an unparsed value (${bad[0]})`);
};

// ---- subclasses
const subs = A('subclasses');
const subclasses = subs.map((s) => {
  const tiers = {};
  for (const tier of ['foundation', 'specialization', 'mastery']) {
    const card = `${s.name} ${tier[0].toUpperCase()}${tier.slice(1)}`;
    tiers[tier] = s[tier].map((f) => {
      const id = slug(f.name);
      exact[`subclasses/${s.id}/${id}`] = f.exact;
      return { ...withEffects({ id, name: f.name, summary: summary(`subclasses/${s.id}/${id}`) }, f.effects), src: src(s.pdf, { card }) };
    });
  }
  return { id: s.id, classId: s.classId, name: s.name, spellcastTrait: s.spellcastTrait, src: src(s.pdf), ...tiers };
});

// ---- classes and questions
const qs = A('questions');
const classes = A('classes').map((c) => {
  const q = qs.find((x) => x.classId === c.id);
  const mk = (f) => {
    const id = slug(f.name);
    exact[`classes/${c.id}/${id}`] = f.exact;
    const row = { id, name: f.name, summary: summary(`classes/${c.id}/${id}`) };
    const scaling = overrides.scaling[`classes/${c.id}/${id}`];
    if (scaling) row.scaling = scaling;
    return { ...withEffects(row, f.effects), src: src(c.pdf) };
  };
  exact[`classes/${c.id}/hopeFeature`] = c.hopeFeature.exact;
  return {
    id: c.id, name: c.name, book: 'core', src: src(c.pdf),
    domains: c.domains, evasion: c.evasion, hp: c.hp, classItems: c.classItems,
    hopeFeature: { id: slug(c.hopeFeature.name), name: c.hopeFeature.name, cost: c.hopeFeature.cost, summary: summary(`classes/${c.id}/hopeFeature`), src: src(c.pdf) },
    classFeatures: c.classFeatures.map(mk),
    subclassIds: c.subclassIds,
    backgroundQs: q.background.length, connectionQs: q.connections.length,
    qSrc: src(q.pdf),
  };
});
const questions = qs.map((q) => {
  exact[`questions/${q.classId}`] = { background: q.background, connections: q.connections };
  return {
    classId: q.classId, book: 'core', src: src(q.pdf),
    background: q.background.map((_, i) => summary(`questions/${q.classId}/background/${i}`)),
    connections: q.connections.map((_, i) => summary(`questions/${q.classId}/connections/${i}`)),
  };
});

// ---- ancestries and communities
const alsoSrc = (r) => r.card ? { book: 'core', pdf: r.cardPdf, card: r.card } : undefined;
const ancestries = A('ancestries').map((a) => ({
  id: a.id, name: a.name, book: 'core', src: src(a.pdf), alsoSrc: alsoSrc(a),
  blurb: summary(`ancestries/${a.id}/blurb`),
  features: a.features.map((f) => {
    const id = slug(f.name);
    exact[`ancestries/${a.id}/${id}`] = f.exact;
    return { ...withEffects({ id, name: f.name, position: f.position, summary: summary(`ancestries/${a.id}/${id}`) }, f.effects), src: src(a.pdf) };
  }),
}));
const communities = A('communities').map((c) => {
  const id = slug(c.feature.name);
  exact[`communities/${c.id}/${id}`] = c.feature.exact;
  return {
    id: c.id, name: c.name, book: 'core', src: src(c.pdf), alsoSrc: alsoSrc(c),
    blurb: summary(`communities/${c.id}/blurb`),
    feature: { ...withEffects({ id, name: c.feature.name, summary: summary(`communities/${c.id}/${id}`) }, c.feature.effects), src: src(c.pdf) },
  };
});

// ---- domain cards (+ collector id from the art pages, cross-checked on level, recall and type)
const art = artCards(core);
const domainCards = A('domain-cards').map((c) => {
  exact[`domain-cards/${c.id}`] = c.exact;
  const key = norm(c.name).replace(/'/g, '');
  const hit = art.find((x) => norm(x.body).replace(/[’íï']/g, '').startsWith(key.replace(/'/g, '')) || norm(x.body).replace(/[’'íï]/g, '').startsWith(key));
  if (!hit) problems.push(`no art page card for ${c.name}`);
  else {
    const want = [c.level, c.recall].sort().join();
    if (hit.digits.join() !== want || hit.type !== c.type) problems.push(`art page disagrees on ${c.name}: ${hit.digits} ${hit.type} vs ${want} ${c.type}`);
  }
  return {
    id: c.id, name: c.name, domain: c.domain, level: c.level, type: c.type, recall: c.recall, book: 'core',
    src: src(c.pdf, hit ? { card: `${c.name} (DH Core ${hit.collector}/270)` } : {}),
    summary: summary(`domain-cards/${c.id}`),
  };
});

// ---- weapons and armor
const weapons = A('weapons').map((w) => {
  if (w.feature) exact[`weapons/${w.id}`] = w.feature.exact;
  return {
    id: w.id, name: w.name, book: 'core', src: src(w.pdf), tier: w.tier, slot: w.slot, category: w.category,
    trait: w.trait, range: w.range, damage: w.damage, burden: w.burden,
    feature: w.feature ? { name: w.feature.name, summary: summary(`weapons/${w.id}`) } : null,
    effects: w.effects,
  };
});
const armor = A('armor').map((a) => {
  if (a.feature) exact[`armor/${a.id}`] = a.feature.exact;
  return {
    id: a.id, name: a.name, book: 'core', src: src(a.pdf), tier: a.tier,
    baseThresholds: a.baseThresholds, baseScore: a.baseScore,
    feature: a.feature ? { name: a.feature.name, summary: summary(`armor/${a.id}`) } : null,
    effects: a.effects,
  };
});

// ---- rules.json: constants for level 1, each with the page that states it
const rules = {
  traits: ['agility', 'strength', 'finesse', 'instinct', 'presence', 'knowledge'],
  traitModifiers: { values: [2, 1, 1, 0, 0, -1], src: src(18) },
  startingStress: { value: 6, src: src(19) },
  startingHope: { value: 2, max: 6, src: src(19) },
  startingProficiency: { value: 1, src: src(19) },
  startingExperiences: { count: 2, modifier: 2, src: src(21) },
  startingDomainCards: { count: 2, level: 1, src: src(22) },
  caps: { hp: { value: 12, src: src(92) }, stress: { value: 12, src: src(93) }, armorScore: { value: 12, src: src(115) } },
  thresholds: { rule: 'base thresholds plus level', unarmored: { armorScore: 0, major: 'level', severe: '2 x level' }, src: src(115) },
  // R1: level-up table (pdf 110-112) and starting equipment (pdf 19-20), read from the page images
  ...readJson(path.join(ROOT, 'scripts/builder-data/rules-extra.json')),
};

const pdfDir = process.env.PDF_DIR || '/srv/ai-hub/jobs/daggerheart-site-2026-10-23/pdfs';
let sha = {};
try {
  for (const line of fs.readFileSync(path.join(pdfDir, 'SHA256SUMS'), 'utf8').split('\n')) {
    const [h, f] = line.trim().split(/\s+/);
    if (f) sha[f] = h;
  }
} catch { problems.push('SHA256SUMS not found (set PDF_DIR)'); }
const version = {
  dataVersion: meta.dataVersion, date: meta.date,
  books: { core: { pages: core.pages, offset: 'printed page = pdf page - 1', pdfFile: 'Daggerheart_Core_Book_-_Full_Art_Cards_-_9-09-25.pdf', sha256: sha['Daggerheart_Core_Book_-_Full_Art_Cards_-_9-09-25.pdf'] ?? null } },
  counts: { classes: classes.length, subclasses: subclasses.length, ancestries: ancestries.length, communities: communities.length, domainCards: domainCards.length, weapons: weapons.length, armor: armor.length },
};

const files = { classes, subclasses, questions, ancestries, communities, 'domain-cards': domainCards, weapons, armor, rules, version };
// rules.json carries deliberate `note` fields (R1 level-up table); only the pass A files are checked for unparsed values
for (const [n, v] of Object.entries(files)) if (n !== 'rules') noUnparsed(n, v);
// resolutions: generic field overrides decided against the page image
for (const o of resolutions.overrides) {
  const row = files[o.file]?.find?.((r) => r.id === o.id);
  if (!row) { problems.push(`override target missing: ${o.file}/${o.id}`); continue; }
  let t = row; const parts = o.path.split('.');
  for (const p of parts.slice(0, -1)) t = t[p];
  t[parts.at(-1)] = o.value;
}
for (const f of Object.values(files)) JSON.stringify(f, (k, v) => (v === undefined ? (problems.push('undefined value'), null) : v));
if (problems.length) {
  console.error('build refused:\n' + [...new Set(problems)].map((p) => ' - ' + p).join('\n'));
  process.exit(1);
}
for (const [n, v] of Object.entries(files)) writeJson(path.join(OUT, n + '.json'), v);
writeJson(path.join(WORK, 'exact.json'), exact);
fs.rmSync(tmp, { recursive: true, force: true });
// Hope & Fear rows (D3) are added on top of the Core rows just written
execFileSync(process.execPath, [path.join(ROOT, 'scripts/builder-data/build-hf.mjs')], { stdio: 'inherit' });
console.log(`built ${Object.keys(files).length} files in ${OUT}; counts ${JSON.stringify(version.counts)}`);
