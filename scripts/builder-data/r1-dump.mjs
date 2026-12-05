// R1 fact-check helper: prints, per PDF page, the sheet values the data holds (numbers only) and a seeded 20% sample of summaries.
// Usage: node scripts/builder-data/r1-dump.mjs <numbers|sample> [seed]
import fs from 'node:fs';
import path from 'node:path';

const dir = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..', 'app', 'data', 'daggerheart');
const load = (f) => JSON.parse(fs.readFileSync(path.join(dir, f + '.json'), 'utf8'));
const mode = process.argv[2] || 'numbers';
const seed = Number(process.argv[3] || 20261205);

function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const fx = (e) => (e || []).map((x) => `${x.stat}${x.value >= 0 ? '+' : ''}${x.value}${x.when ? '(' + x.when + ')' : ''}`).join(',');

if (mode === 'numbers') {
  const out = [];
  for (const c of load('classes')) {
    out.push([c.src.pdf, `class ${c.id}: evasion=${c.evasion} hp=${c.hp} domains=${c.domains.join('+')} items=${c.classItems.join(' | ')} hopeCost=${JSON.stringify(c.hopeFeature.cost)} subclasses=${c.subclassIds.join(',')}`]);
    for (const f of c.classFeatures) if (f.effects?.length) out.push([f.src?.pdf || c.src.pdf, `class ${c.id} feature "${f.name}" effects=${fx(f.effects)}`]);
  }
  for (const s of load('subclasses')) {
    out.push([s.src.pdf, `subclass ${s.id} (${s.classId}): spellcastTrait=${s.spellcastTrait}`]);
    for (const k of ['foundation', 'specialization', 'mastery']) for (const f of s[k] || []) if (f.effects?.length) out.push([f.src?.pdf || s.src.pdf, `subclass ${s.id} ${k} "${f.name}" effects=${fx(f.effects)}`]);
  }
  for (const a of load('ancestries')) for (const f of a.features) out.push([f.src?.pdf || a.src.pdf, `ancestry ${a.id} #${f.position} "${f.name}" effects=${fx(f.effects) || 'none'}`]);
  for (const a of load('communities')) { const f = a.feature; out.push([f.src?.pdf || a.src.pdf, `community ${a.id} "${f.name}" effects=${fx(f.effects) || 'none'}`]); }
  for (const d of load('domain-cards')) out.push([d.src.pdf, `card ${d.id} domain=${d.domain} level=${d.level} type=${d.type} recall=${d.recall} (${d.src.card})`]);
  for (const w of load('weapons')) out.push([w.src.pdf, `weapon ${w.id}: slot=${w.slot} cat=${w.category} trait=${w.trait} range=${w.range} dmg=${w.damage.dice}+${w.damage.mod} ${w.damage.type} burden=${w.burden} feature=${w.feature ? w.feature.name : '-'} effects=${fx(w.effects) || 'none'}`]);
  for (const a of load('armor')) out.push([a.src.pdf, `armor ${a.id}: thresholds=${a.baseThresholds.major}/${a.baseThresholds.severe} score=${a.baseScore} feature=${a.feature ? a.feature.name : '-'} effects=${fx(a.effects) || 'none'}`]);
  const byPage = {};
  for (const [p, t] of out) (byPage[p] ||= []).push(t);
  for (const p of Object.keys(byPage).map(Number).sort((a, b) => a - b)) console.log(`== pdf ${p}\n` + byPage[p].join('\n'));
} else {
  const rows = [];
  const add = (id, pdf, text) => text && rows.push({ id, pdf, text });
  for (const c of load('classes')) {
    add(`class/${c.id}/hope/${c.hopeFeature.id}`, c.hopeFeature.src.pdf, c.hopeFeature.summary);
    for (const f of c.classFeatures) add(`class/${c.id}/${f.id}`, f.src?.pdf || c.src.pdf, f.summary);
  }
  for (const s of load('subclasses')) for (const k of ['foundation', 'specialization', 'mastery']) for (const f of s[k] || []) add(`subclass/${s.id}/${k}/${f.id}`, f.src?.pdf || s.src.pdf, f.summary);
  for (const a of load('ancestries')) { add(`ancestry/${a.id}/blurb`, a.src.pdf, a.blurb); for (const f of a.features) add(`ancestry/${a.id}/${f.id}`, f.src?.pdf || a.src.pdf, f.summary); }
  for (const a of load('communities')) { add(`community/${a.id}/blurb`, a.src.pdf, a.blurb); add(`community/${a.id}/${a.feature.id}`, a.src.pdf, a.feature.summary); }
  for (const d of load('domain-cards')) add(`card/${d.id}`, d.src.pdf, d.summary);
  for (const w of load('weapons')) if (w.feature) add(`weapon/${w.id}/${w.feature.name}`, w.src.pdf, w.feature.summary);
  for (const a of load('armor')) if (a.feature) add(`armor/${a.id}/${a.feature.name}`, a.src.pdf, a.feature.summary);
  const rnd = mulberry32(seed);
  const idx = rows.map((_, i) => i);
  for (let i = idx.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [idx[i], idx[j]] = [idx[j], idx[i]]; }
  const n = Math.ceil(rows.length * 0.2);
  const pick = idx.slice(0, n).sort((a, b) => rows[a].pdf - rows[b].pdf || a - b);
  console.error(`seed=${seed} total=${rows.length} sample=${n}`);
  for (const i of pick) console.log(JSON.stringify(rows[i]));
}
