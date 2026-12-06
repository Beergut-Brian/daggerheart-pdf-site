// Pass A for run L1C: text layer only. Writes work/a-l1c/{adjectives,suggested-traits,transformations}.json
// Usage: node scripts/builder-data/extract-a-l1c.mjs
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { ROOT, WORK, loadBook, slug, writeJson } from './lib.mjs';

const require = createRequire(path.join(ROOT, 'package.json'));
const OUT = path.join(WORK, 'a-l1c');

// ---- community adjectives: the "<Name> are often a, b, c, d, e, and f." sentence on each community page
const adjectives = [];
for (const [book, first, last] of [['core', 74, 82], ['hope-and-fear', 28, 33]]) {
  const b = loadBook(book);
  for (let n = first; n <= last; n++) {
    const text = b.t(n).replace(/\s+/g, ' ');
    const name = /(\w+borne) are often/i.exec(text)?.[1];
    const m = new RegExp(`${name} are often ([^.]+)\\.`, 'i').exec(text);
    const list = m ? m[1].split(/,\s*(?:and\s+)?|\s+and\s+/).map((s) => s.trim().toLowerCase()).filter(Boolean) : null;
    adjectives.push({ book, pdf: n, name: name[0].toUpperCase() + name.slice(1).toLowerCase(), adjectives: list });
  }
}
writeJson(path.join(OUT, 'adjectives.json'), adjectives);

// ---- class guide: pdf.js text of the class guide PDF
const { getDocument } = await import(path.join(ROOT, 'node_modules/pdfjs-dist/legacy/build/pdf.mjs'));
const doc = await getDocument({ data: new Uint8Array(fs.readFileSync(path.join(ROOT, '..', 'sources', 'class-guides-aug2026.pdf'))) }).promise;
const traitNames = ['agility', 'strength', 'finesse', 'instinct', 'presence', 'knowledge'];
const rows = [];
for (let n = 1; n <= doc.numPages; n++) {
  const tc = await (await doc.getPage(n)).getTextContent();
  const t = tc.items.map((i) => i.str + (i.hasEOL ? '\n' : ' ')).join('').replace(/−/g, '-');
  const cls = /\n?([A-Z]+)\s+(?:CHARACTER GUIDE|As an? )/.exec(t) || /([A-Z]{4,})\s+As an? [a-z]+,/.exec(t);
  const tr = /SUGGESTED TRAITS\s+([\s\S]*?)SUGGESTED PRIMARY WEAPON\s+([\s\S]*?)(?:SUGGESTED SECONDARY WEAPON\s+([\s\S]*?))?SUGGESTED ARMOR:?\s+([\s\S]*?)(?:\n|$)/.exec(t);
  if (!tr) continue;
  const traits = {};
  for (const m of tr[1].matchAll(/([+-]?\d)\s+(Agility|Strength|Finesse|Instinct|Presence|Knowledge)/g)) traits[m[2].toLowerCase()] = Number(m[1]);
  const weapon = (s) => { if (!s) return null; const m = /^\s*(.+?)\s+-\s+(\w+)\s+(Melee|Very Close|Very Far|Close|Far)\s+-\s+(d\d+)(?:\+(\d+))?\s+(phy|mag)/.exec(s.replace(/\s+/g, ' ')); return m ? { name: m[1], trait: m[2].toLowerCase(), range: m[3], dice: m[4], mod: Number(m[5] || 0), type: m[6] } : { raw: s.trim() }; };
  const arm = /^\s*(.+?) - Thresholds (\d+)\s*\/\s*(\d+) - Score (\d+)/.exec(tr[4].replace(/\s+/g, ' '));
  rows.push({ pdf: n, classId: slug(cls?.[1] ?? '?'), traits, primary: weapon(tr[2]), secondary: weapon(tr[3]), armor: arm ? { name: arm[1], major: Number(arm[2]), severe: Number(arm[3]), score: Number(arm[4]) } : { raw: tr[4] } });
}
writeJson(path.join(OUT, 'suggested-traits.json'), rows);

// ---- transformations (H&F pdf 36-41): name from the heading, feature texts cut between the FEATURES label and the next caption
const hf = loadBook('hope-and-fear');
const trans = [];
for (let n = 36; n <= 41; n++) {
  const t = hf.t(n).replace(/\s+/g, ' ');
  const name = t.match(/^\s*([A-Z]+)\b/)[1];
  const i = t.search(/TRANSFORMATION ?FEATURES/);
  trans.push({ pdf: n, name: name[0] + name.slice(1).toLowerCase(), exactFrom: t.slice(i, i + 1400) });
}
writeJson(path.join(OUT, 'transformations.json'), trans);
console.log('pass A written to', OUT, { adjectives: adjectives.length, guide: rows.length, transformations: trans.length });
