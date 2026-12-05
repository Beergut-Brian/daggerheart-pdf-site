// Compare pass A (work/a) with pass B (work/b) field by field. Summaries and exact wording are NOT compared by script.
// Writes work/diff-<file>.md and work/diff.md (all files). Exit code 0 = no differences, 1 = differences.
// Usage: node scripts/builder-data/compare.mjs [hf]
//   hf: compare work/a-hf with work/b-hf (Hope & Fear, run D3) and write work/diff-hf*.md. The OCR runs words together
//   ("MarkedforDeath"), so in this mode spaces are ignored when text is compared and rows are matched on their id without dashes.
import path from 'node:path';
import fs from 'node:fs';
import { WORK, norm, readJson } from './lib.mjs';

const HF = process.argv[2] === 'hf';
const A_DIR = HF ? 'a-hf' : 'a', B_DIR = HF ? 'b-hf' : 'b', TAG = HF ? 'diff-hf' : 'diff';
const cmp = (v) => (HF && typeof v === 'string' ? v.replace(/\s+/g, '') : v);
const FILES = ['classes', 'subclasses', 'questions', 'ancestries', 'communities', 'domain-cards', 'weapons', 'armor'];
const SKIP = new Set(['summary', 'stanceSummary', 'exact', 'blurb', 'note', 'card', 'cardPdf', 'background', 'connections']);
const KEY = { questions: 'classId' };

// A value tree reduced to comparable leaves: path -> normalised scalar. Arrays of features are keyed by position.
function leaves(v, prefix, out) {
  if (v === null || v === undefined) { out.set(prefix, 'null'); return; }
  if (Array.isArray(v)) {
    if (v.length === 0 && /(^|\.)effects$/.test(prefix)) return; // no effects = key absent = []
    // question lists compare by count only
    if (/(^|\.)(background|connections)$/.test(prefix)) { out.set(prefix + '#', String(v.length)); return; }
    out.set(prefix + '#', String(v.length));
    if (/(^|\.)spheres$/.test(prefix)) v = [...v].sort(); // a list of examples, order is layout only
    v.forEach((x, i) => leaves(x, `${prefix}[${i}]`, out));
    return;
  }
  if (typeof v === 'object') {
    for (const [k, x] of Object.entries(v)) {
      if (SKIP.has(k)) continue;
      leaves(x, prefix ? `${prefix}.${k}` : k, out);
    }
    return;
  }
  out.set(prefix, String(cmp(norm(v))));
}

const lines = [];
let total = 0;
const rows = [];
for (const f of FILES) {
  const a = readJson(path.join(WORK, A_DIR, f + '.json'));
  const b = readJson(path.join(WORK, B_DIR, f + '.json'));
  const key = KEY[f] ?? 'id';
  const rk = (r) => (HF ? String(r[key]).replace(/-/g, '') : r[key]);
  const bm = new Map(b.map((r) => [rk(r), r]));
  const am = new Map(a.map((r) => [rk(r), r]));
  const fileLines = [];
  for (const [id, ra] of am) {
    const rb = bm.get(id);
    if (!rb) { fileLines.push({ id, field: '(row)', a: 'present', b: 'missing' }); continue; }
    const la = new Map(), lb = new Map();
    leaves(ra, '', la); leaves(rb, '', lb);
    for (const k of new Set([...la.keys(), ...lb.keys()])) {
      if ((la.get(k) ?? '(absent)') !== (lb.get(k) ?? '(absent)')) fileLines.push({ id, field: k, a: la.get(k) ?? '(absent)', b: lb.get(k) ?? '(absent)' });
    }
  }
  for (const id of bm.keys()) if (!am.has(id)) fileLines.push({ id, field: '(row)', a: 'missing', b: 'present' });
  lines.push(`## ${f}: ${a.length} rows in A, ${b.length} rows in B, ${fileLines.length} differences`);
  for (const l of fileLines) {
    const pdf = (am.get(l.id) ?? bm.get(l.id))?.pdf;
    lines.push(`- ${f}/${l.id} \`${l.field}\`: A=${JSON.stringify(l.a)} B=${JSON.stringify(l.b)} (pdf ${pdf}, work/${HF ? 'images-hf' : 'images'}/pdf-${pdf}.png)`);
    rows.push({ file: f, ...l, pdf });
  }
  total += fileLines.length;
  fs.writeFileSync(path.join(WORK, `${TAG}-${f}.md`), `# diff ${f}\n\n` + (fileLines.length ? fileLines.map((l) => `- ${l.id} \`${l.field}\`: A=${JSON.stringify(l.a)} B=${JSON.stringify(l.b)}`).join('\n') : '(none)') + '\n');
}
fs.writeFileSync(path.join(WORK, `${TAG}.md`), `# Pass A vs pass B: ${total} differences\n\n` + lines.join('\n') + '\n');
fs.writeFileSync(path.join(WORK, `${TAG}.json`), JSON.stringify(rows, null, 1));
console.log(`${total} differences -> ${path.join(WORK, `${TAG}.md`)}`);
process.exit(total ? 1 : 0);
