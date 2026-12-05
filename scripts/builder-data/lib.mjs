// Shared helpers for the builder-data scripts (pass A parser, compare, build).
import fs from 'node:fs';
import path from 'node:path';

export const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
// Working files that must never ship (exact book wording, page images, pass A and B output) live outside the repo.
export const WORK = process.env.BUILDER_WORK || path.resolve(ROOT, '..', 'work');

export const BOOKS = {
  core: { slug: 'core-rulebook', label: 'Core', offset: 1 }, // printed page = pdf page - 1
  'hope-and-fear': { slug: 'hope-and-fear', label: 'Hope & Fear', offset: 1 }, // printed page = pdf page - 1 (D3)
};

export function loadBook(book = 'core') {
  const slug = BOOKS[book].slug;
  const text = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/search', `${slug}.json`), 'utf8'));
  const boxes = JSON.parse(fs.readFileSync(path.join(ROOT, 'public/search', `${slug}.boxes.json`), 'utf8'));
  return {
    book,
    pages: text.pages,
    // t[n] is the text of PDF page n (1-based), as in the search index
    t: (n) => fixLigatures(text.t[n - 1] ?? ''),
    // boxes(n): [[text,x0,y0,x1,y1], ...] as page fractions
    boxes: (n) => (boxes.p[String(n)] ?? []).map(([s, x0, y0, x1, y1]) => [fixLigatures(s), x0, y0, x1, y1]),
  };
}

// The text layer swaps some ligatures for odd glyphs (ɇ ff, Ɋ fi, Ɉ ffi ...)
export function fixLigatures(s) {
  return s.replace(/ɇ/g, 'ff').replace(/Ɋ/g, 'fi').replace(/Ɉ/g, 'ffi').replace(/ʃ/g, 'ff').replace(/­/g, '');
}

export function slug(name) {
  return name
    .toLowerCase()
    .replace(/[’'`]/g, '')
    .replace(/&/g, 'and')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

export function titleCase(s) {
  const small = new Set(['of', 'the', 'a', 'in', 'and', 'to']);
  return s
    .toLowerCase()
    .split(' ')
    .map((w, i) => (i > 0 && small.has(w) ? w : w.replace(/(^|-)([a-z])/g, (_, p, c) => p + c.toUpperCase())))
    .join(' ');
}

// Normalise for comparing passes: case, curly quotes, minus signs, spacing, ligatures, OCR run-ons.
export function norm(v) {
  if (typeof v !== 'string') return v;
  return fixLigatures(v)
    .replace(/[’‘`]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/[−–—]/g, '-')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

export function readJson(p) {
  return JSON.parse(fs.readFileSync(p, 'utf8'));
}
export function writeJson(p, v) {
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, JSON.stringify(v, null, 2) + '\n');
}

export const TRAITS = ['agility', 'strength', 'finesse', 'instinct', 'presence', 'knowledge'];
export const DOMAINS = ['arcana', 'blade', 'bone', 'codex', 'grace', 'midnight', 'sage', 'splendor', 'valor'];

// Heuristic: permanent sheet-number changes found in a feature's exact text.
// Bullets (conditional options such as "• Earth: ...") are never permanent, so text after a bullet is ignored.
export function detectEffects(text) {
  const t = text.split('•')[0];
  const out = [];
  const when = /at character creation/i.test(t) ? { when: 'creation' } : {};
  let m;
  if ((m = t.match(/(?:permanent )?\+(\d+) bonus to your damage thresholds/i))) {
    out.push({ stat: 'thrMajor', op: 'add', value: +m[1] }, { stat: 'thrSevere', op: 'add', value: +m[1] });
  }
  if (/bonus to your damage thresholds equal to your Proficiency/i.test(t)) {
    out.push({ stat: 'thrMajor', op: 'add', value: 'proficiency' }, { stat: 'thrSevere', op: 'add', value: 'proficiency' });
  }
  if ((m = t.match(/\+(\d+) bonus to your Severe damage threshold/i))) out.push({ stat: 'thrSevere', op: 'add', value: +m[1] });
  if (/additional Stress slot/i.test(t) && !/companion/i.test(t)) out.push({ stat: 'stress', op: 'add', value: 1 });
  if (/additional Hit Point slot/i.test(t)) out.push({ stat: 'hp', op: 'add', value: 1 });
  if ((m = t.match(/permanent \+(\d+) bonus to your Evasion/i))) out.push({ stat: 'evasion', op: 'add', value: +m[1] });
  if (/additional domain card|extra domain card|domain card of your level or lower/i.test(t)) out.push({ stat: 'domainCards', op: 'add', value: 1 });
  return out.map((e) => ({ ...e, ...when }));
}

// Gear features: "−1 to Evasion; −1 to Agility", "+2 to Armor Score".
export function detectGearEffects(text) {
  const out = [];
  const stat = { evasion: 'evasion', 'armor score': 'armorScore' };
  for (const m of text.matchAll(/([+−-])(\d+) to (Evasion|Armor Score|Agility|Strength|Finesse|Instinct|Presence|Knowledge)\b/g)) {
    const key = m[3].toLowerCase();
    out.push({ stat: stat[key] ?? key, op: 'add', value: (m[1] === '+' ? 1 : -1) * +m[2] });
  }
  return out;
}

// Card art pages (Core pdf 368-370 hold the level 1 cards): "<d> <d> <Type> <Name> <text> ... DH Core 082/270 |".
// The two digits are the card's level and recall cost, but the text layer does not keep their order, so they come back
// as a sorted pair; on these pages the level is always 1. Returns [{digits:[a,b], type, body, collector}] in page order.
export function artCards(core, pages = [368, 369, 370]) {
  const text = pages.map((n) => core.t(n)).join(' ');
  const out = [];
  const re = /(\d) (?:(\d) (Spell|Ability|Grimoire)|(Spell|Ability|Grimoire) (\d)) (.+?) DH Core (\d+)\/270/gi;
  for (const m of text.matchAll(re)) {
    out.push({ digits: [+m[1], +(m[2] ?? m[5])].sort(), type: (m[3] ?? m[4]).toLowerCase(), body: m[6], collector: m[7] });
  }
  return out;
}
