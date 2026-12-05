// Pass A for Hope & Fear (run D3): parse the OCR text and word boxes into the pass-B shape.
// Writes work/a-hf/<file>.json. Rows hold `exact` (the OCR text of the book, for internal checking only, never shipped).
// The OCR drops numbers printed white on dark (starting HP, armor base score) and runs words together; whatever
// this parser can't read becomes "?" with a "note" and is settled against the page image in the compare step.
// Usage: node scripts/builder-data/extract-a-hf.mjs [outDir]
import path from 'node:path';
import { loadBook, slug, titleCase, writeJson, WORK, detectEffects as detectCore, detectGearEffects } from './lib.mjs';

// the core detector plus H&F's "+N bonus to your Armor Score (and damage thresholds)"
function detectEffects(text) {
  const out = detectCore(text);
  const t = text.split('•')[0];
  const when = /at character creation/i.test(t) ? { when: 'creation' } : {};
  const m = t.match(/permanent \+(\d+) bonus to your Armor Score( and damage thresholds)?/i);
  if (m) {
    out.push({ stat: 'armorScore', op: 'add', value: +m[1], ...when });
    if (m[2]) out.push({ stat: 'thrMajor', op: 'add', value: +m[1], ...when }, { stat: 'thrSevere', op: 'add', value: +m[1], ...when });
  }
  return out;
}

// gear features: the OCR squashes spaces ("Protective:+1toArmorScore"), so match without them; "+N to damage thresholds" is two effects
function detectGear(text0) {
  const text = text0.replace(/([+−-])\s*[lI](?=\s*to)/g, '$11'); // "+ltoArmorScore": the OCR reads 1 as l
  const out = detectGearEffects(text);
  for (const m of text.matchAll(/([+−-])\s*(\d+)\s*to\s*(Evasion|ArmorScore|Armor Score|Agility|Strength|Finesse|Instinct|Presence|Knowledge)\b/gi)) {
    const key = m[3].replace(/\s/g, '').toLowerCase();
    const e = { stat: key === 'armorscore' ? 'armorScore' : key, op: 'add', value: (m[1] === '+' ? 1 : -1) * +m[2] };
    if (!out.some((o) => o.stat === e.stat && o.value === e.value)) out.push(e);
  }
  for (const m of text.matchAll(/([+−-])\s*(\d+)\s*to\s*damage\s*thresholds/gi)) {
    const v = (m[1] === '+' ? 1 : -1) * +m[2];
    out.push({ stat: 'thrMajor', op: 'add', value: v }, { stat: 'thrSevere', op: 'add', value: v });
  }
  return out;
}

const out = process.argv[2] || path.join(WORK, 'a-hf');
const hf = loadBook('hope-and-fear');
const num = (s) => (s === undefined ? '?' : +String(s).replace(/[lI]/g, '1'));
const join = (lines) => lines.map((l) => l[0]).join(' ').replace(/\s+/g, ' ').trim();
const fixOne = (s) => s.replace(/(\+|-)l\b/g, '$11').replace(/\bld(\d)/g, '1d$1').replace(/\bdi(\d)/g, 'd1$1');

// glued names ("MarkedforDeath", "GetIn&GetOut", "Patron'sPact") get their spaces back; pass B's spelling wins in the build
export function unglue(name) {
  return name
    .replace(/([a-z’'])([A-Z&])/g, '$1 $2')
    .replace(/^I(?=[A-Z])/, 'I ')
    .replace(/&/g, ' & ').replace(/\s+/g, ' ')
    .replace(/\b(Am|[A-Z][a-z]{2,8}?)(for|the|of|and)\b(?= [A-Z])/g, '$1 $2')
    .trim();
}

// lines of one column of a page, sorted top to bottom
function col(page, side, split = 0.48) {
  return hf.boxes(page)
    .filter((b) => (side === 'L' ? b[1] < split : b[1] >= split) && b[2] > 0.02 && b[2] < 0.955)
    .sort((a, b) => a[2] - b[2] || a[1] - b[1]);
}
const squash = (s) => s.replace(/\s+/g, '');
const idx = (lines, re) => lines.findIndex((l) => re.test(squash(l[0])));

// "Name: text Name2: text2". A name is 1-5 words starting with a capital, never all caps, never after a bullet glyph.
function colonFeatures(s) {
  const re = /(?:^|(?<=[.”"’')\]]) ?|(?<=\s))((?:(?<=^|[.”"’')\]] )[A-Z][a-z]+ [a-z]+(?=:)|[A-Z][\w’'&-]*[a-z][\w’'&-]*|[A-Z][a-z]?[\w’'&-]*)(?: ?(?:&|of|the|a|an|in|to|and|for|[A-Z][\w’'&-]*)){0,4}):/g;
  const hits = [];
  for (const m of s.matchAll(re)) {
    const before = s.slice(Math.max(0, m.index - 4), m.index + (m[0].startsWith(' ') ? 1 : 0));
    if (/(^|\s)[•·.:]\s*$/.test(before) && /[•·.:]\s*$/.test(s.slice(Math.max(0, m.index - 3), m.index))) continue; // bullet glyph, not a feature
    if (/^[A-Z]+$/.test(m[1])) continue;
    hits.push({ name: m[1].trim(), at: m.index + (m[0].length - m[0].trimStart().length), end: m.index + m[0].length });
  }
  return hits.map((h, i) => ({ name: unglue(h.name), exact: s.slice(h.end, hits[i + 1]?.at ?? s.length).trim() }));
}

// ---------- classes, subclasses, questions: class page p, subclass A in the right column, subclass B in the left column of p+1
const CLASS_PAGES = { Assassin: 9, Brawler: 11, Warlock: 15, Witch: 17 };
const classes = [], subclasses = [], questions = [];
for (const [name, p] of Object.entries(CLASS_PAGES)) {
  const L = col(p, 'L'), R = col(p, 'R'), L2 = col(p + 1, 'L'), R2 = col(p + 1, 'R');
  const at = (re) => idx(L, re);
  const dom = L[at(/^DOMAINS$/) + 1]?.[0].match(/^(\w+?)\s*and\s*(\w+)/);
  const evI = at(/^STARTINGEVASION$/), hpI = at(/^STARTINGHITPOINTS$/), itI = at(/^CLASSITEMS$/), hopeI = at(/HOPEFEATURE$/), cfI = at(/^CLASSFEATURES?$/);
  const next = (i, re) => (re.test(L[i + 1]?.[0] ?? '') ? L[i + 1][0] : undefined);
  const evasion = num(next(evI, /^\d+$/));
  // the HP badge is white on dark: if the line after the heading is the next heading, the OCR dropped it
  const hp = next(hpI, /^\d+$/) !== undefined ? num(next(hpI, /^\d+$/)) : '?';
  const itemsStr = join(L.slice(itI + 1, hopeI));
  const hopeLines = L.slice(hopeI + 1, cfI);
  const hopeText = join(hopeLines);
  const hopeM = hopeText.match(/^(.+?):.*?spend\s*(\d+)\s*Hope/i);
  // class features: a short unpunctuated line after the heading or after a finished paragraph is a feature name
  const cfLines = L.slice(cfI + 1);
  const classFeatures = [];
  let prev = '.';
  for (const [s, x0, , x1] of cfLines) {
    const short = x1 - x0 < 0.2 && !/[.:,;]$/.test(s) && /^[A-Z]/.test(s) && !/→|^Level|^Roll|^Effect$|^Phase$/.test(s) && !/^[a-z]/.test(s);
    if (short && (/[.:]$/.test(prev) || prev === '.')) classFeatures.push({ name: unglue(s.trim()), exact: '' });
    else if (classFeatures.length) classFeatures.at(-1).exact += (classFeatures.at(-1).exact ? ' ' : '') + s;
    prev = s.trim();
  }
  classFeatures.forEach((f) => { f.exact = fixOne(f.exact.replace(/\s+/g, ' ').trim()); f.effects = detectEffects(f.exact); });
  const choose = join(R).match(/Choose either the (.+?) or (?:the )?(.+?) subclass/);
  const subNames = choose ? [choose[1], choose[2]] : [];
  const row = {
    id: slug(name), name, pdf: p,
    domains: dom ? [dom[1].toLowerCase(), dom[2].toLowerCase()] : '?',
    evasion, hp, ...(hp === '?' ? { note: 'starting HP is not in the OCR text (white on dark badge)' } : {}),
    classItems: itemsStr ? itemsStr.split(/ or /).map((x) => x.trim().toLowerCase()) : '?',
    hopeFeature: hopeM ? { name: unglue(hopeM[1]), cost: { hope: +hopeM[2] }, exact: hopeText.slice(hopeM[0].indexOf(':') + 1).trim() } : { name: '?', note: 'hope feature not parsed' },
    classFeatures,
    subclassIds: subNames.map(slug),
  };
  // class specifics
  const cf = (n) => classFeatures.find((f) => slug(f.name) === n);
  const weapon = cf('i-am-the-weapon');
  if (weapon) {
    const e = weapon.exact;
    const m = e.match(/primary weapon called (.+?) equipped/), r = e.match(/has (\w+) range, and deals (d\d+\+d\d+) (\w+) damage/), ev = e.match(/\+(\d+) bonus to your Evasion/);
    row.grantedWeapon = { name: m?.[1] ?? '?', trait: /trait of your choice/.test(e) ? 'choice' : '?', range: r ? r[1].toLowerCase() : '?', damage: r ? `${r[2]} ${r[3] === 'physical' ? 'phy' : 'mag'}` : '?', evasionBonus: ev ? +ev[1] : '?' };
    row.comboDie = fixOne(classFeatures.map((f) => f.exact).join(' ')).match(/Combo Die starts as a (d\d+)/)?.[1] ?? '?';
  }
  const pact = cf('patrons-pact');
  if (pact) {
    const e = pact.exact.replace(/\s+/g, ' ');
    const grid = L.concat(R).filter((l) => l[2] > hopeI * 0 && /^[A-Z][a-z]+$/.test(l[0]) && l[1] > 0.5);
    const hdr = R.find((l) => /^SPHEREOFINFLUENCEEXAMPLES$/.test(squash(l[0])));
    const spheres = hdr ? R.filter((l) => l[2] > hdr[2] + 0.06 && /^[A-Z][a-z]+$/.test(l[0])).sort((a, b) => a[0].localeCompare(b[0])).map((l) => l[0]) : [];
    void grid;
    const fav = join(L).match(/start with\s*(\d+)\s*Favor/);
    const die = e.match(/Patron Die starts at a (d\d+) and increases to a (d\d+) at level (\d+)/);
    row.patron = { startingFavor: fav ? +fav[1] : '?', patronDie: die?.[1] ?? '?', patronDieUpgrade: die ? { level: +die[3], die: die[2] } : '?', spheres };
  }
  classes.push(row);

  // subclasses: the first in the right column of p, the second in the left column of p+1
  [[R, p], [L2, p + 1]].forEach(([lines, pg], i) => {
    const sub = subNames[i];
    const seg = join(lines);
    const t = seg.slice(Math.max(0, seg.search(/FOUNDATION\s*FEATURE/)));
    const spell = seg.match(/SPELLCAST\s*TRAIT:?\s*(\w+)\s+(?:FOUNDATION|DOMAINS)/i);
    const sc = { id: slug(sub ?? '?'), classId: slug(name), name: sub ?? '?', pdf: pg, spellcastTrait: spell ? spell[1].toLowerCase() : null };
    const parts = t.split(/(FOUNDATION|SPECIALIZATION|MASTERY)\s*FEATURES?/);
    for (let k = 1; k < parts.length; k += 2) {
      const body = fixOne(parts[k + 1].replace(/\s*(?:BACKGROUND|Chapter\s*[l1I]).*$/s, ''));
      sc[parts[k].toLowerCase()] = colonFeatures(body).map((f) => ({ name: f.name, exact: f.exact, effects: detectEffects(f.exact) }));
    }
    for (const tier of ['foundation', 'specialization', 'mastery']) sc[tier] ??= [];
    if (!sub || seg.search(/FOUNDATION/) < 0) sc.note = 'subclass section not found';
    subclasses.push(sc);
  });

  // questions: item starts are hanging-indent lines (a few hundredths left of the continuation lines)
  const qs = R2;
  const qi = qs.findIndex((l) => /^BACKGROUND/.test(squash(l[0])));
  const ci = qs.findIndex((l) => /^CONNECTIONS$/.test(squash(l[0])));
  const items = (lines) => {
    const x = lines[0]?.[1] ?? 0.53, res = [];
    for (const [s, x0] of lines) {
      if (x0 > x + 0.004 && x0 < x + 0.017) res.push(s);
      else if (x0 >= x + 0.017 && res.length) res[res.length - 1] += ' ' + s;
    }
    return res;
  };
  questions.push({ classId: slug(name), pdf: p + 1, background: items(qs.slice(qi, ci)), connections: items(qs.slice(ci)) });
}
// Martial Artist: the stance choice and the Tier 1 stances (pdf 12 foundation, pdf 14 sheet)
{
  const ma = subclasses.find((s) => s.id === 'martial-artist');
  const found = ma.foundation[0]?.exact ?? '';
  const words = { one: 1, two: 2, three: 3, four: 4 };
  const ch = found.match(/choose (\w+) martial stances from Tier (\d)/);
  ma.stanceChoice = ch ? { tier: +ch[2], count: words[ch[1]] ?? '?' } : '?';
  const sheet = join([...col(14, 'L'), ...col(14, 'R')]).replace(/\s+/g, ' ');
  ma.focus = { max: +(sheet.match(/maximum of (\d+) Focus/)?.[1] ?? NaN) || '?' };
  const t1 = sheet.slice(sheet.search(/TIER\s*1/) + 5, sheet.search(/TIER\s*2/)).replace(/^\s*KNOWN\s*/, '');
  ma.stances = colonFeatures(t1).filter((f) => !/^FOCUS/i.test(f.name)).map((f) => ({ id: slug(f.name), name: f.name, tier: 1, exact: f.exact }));
}
writeJson(path.join(out, 'classes.json'), classes);
writeJson(path.join(out, 'subclasses.json'), subclasses);
writeJson(path.join(out, 'questions.json'), questions);

// ---------- ancestries (pdf 20, 22-26) and communities (pdf 28-33): feature text sits under the ANCESTRY/COMMUNITY FEATURE(S) heading
function featureBlock(page, headRe) {
  const b = hf.boxes(page);
  const h = b.find((x) => headRe.test(squash(x[0])));
  if (!h) return { exact: '', head: null, b };
  const lines = b.filter((x) => x[2] > h[2] + 0.004 && x[1] >= h[1] - 0.02 && x[1] < h[1] + 0.06 && x[2] < 0.95 && !/^[^a-z]*$/.test(x[0]))
    .sort((p, q) => p[2] - q[2]);
  const keep = [];
  let last = h[4];
  for (const l of lines) {
    if (l[2] - last > 0.03) break;
    keep.push(l); last = l[4];
  }
  return { exact: fixOne(join(keep)), head: h, b };
}
function heading(page) {
  // the big title line: a single capitalised word line, larger than body text, near the top or at the left of the page
  const b = hf.boxes(page).filter((x) => /^[A-Z]{4,}$/.test(x[0]) && x[4] - x[2] > 0.012 && x[1] < 0.2);
  return b.sort((p, q) => q[4] - q[2] - (p[4] - p[2]) || p[2] - q[2])[0]?.[0];
}
const ancestries = [];
for (const p of [20, 22, 23, 24, 25, 26]) {
  const name = titleCase(heading(p) ?? '?');
  const { exact } = featureBlock(p, /^ANCESTRYFEATURES?$/);
  const feat = colonFeatures(exact);
  ancestries.push({ id: slug(name), name, pdf: p, features: feat.map((f, i) => ({ name: f.name, position: i + 1, exact: f.exact, effects: detectEffects(f.exact) })) });
}
writeJson(path.join(out, 'ancestries.json'), ancestries);
const communities = [];
for (const p of [28, 29, 30, 31, 32, 33]) {
  const name = titleCase(heading(p) ?? '?');
  const { exact } = featureBlock(p, /^COMMUNITYFEATURE$/);
  const feat = colonFeatures(exact);
  communities.push({
    id: slug(name), name, pdf: p,
    feature: feat[0] ? { name: feat[0].name, exact: feat[0].exact, effects: detectEffects(feat[0].exact) } : { name: '?' },
    ...(feat.length !== 1 ? { note: `${feat.length} features parsed` } : {}),
  });
}
writeJson(path.join(out, 'communities.json'), communities);

// ---------- level 1 Dread cards (pdf 181-182): three columns of cards; a card is its caps title, then "Level N Dread Spell", "Recall Cost: N", body
const cards = [];
for (const p of [181, 182]) {
  const b = hf.boxes(p).filter((x) => x[2] > 0.02 && x[2] < 0.95);
  const xs = [...new Set(b.map((x) => Math.round(x[1] * 20)))].sort((a, c) => a - c);
  // column starts: cluster x0 values within 0.05
  const starts = [];
  for (const x of b.map((l) => l[1]).sort((a, c) => a - c)) if (!starts.length || x - starts[starts.length - 1].x > 0.05) starts.push({ x, n: 0 }); else starts[starts.length - 1].n++;
  void xs;
  const cols = starts.filter((s) => s.n >= 8).map((s) => s.x);
  cols.forEach((cx, ci) => {
    const lines = b.filter((l) => l[1] >= cx - 0.03 && (ci + 1 >= cols.length || l[1] < cols[ci + 1] - 0.03)).sort((a, c) => a[2] - c[2]);
    lines.forEach((l, i) => {
      const m = l[0].match(/^Level\s*([0-9lI]+)\s*Dread\s*(Spell|Ability|Grimoire)/i);
      if (!m) return;
      const lvl = num(m[1]);
      const title = lines[i - 1]?.[0] ?? '?';
      const recall = lines.slice(i + 1, i + 3).map((x) => x[0].match(/Recall\s*Cost:\s*(\d+)/)?.[1]).find(Boolean);
      const end = lines.findIndex((x, j) => j > i && /^Level\s*[0-9lI]+\s*Dread/i.test(x[0]));
      const bodyLines = lines.slice(i + 1, end < 0 ? lines.length : end - 1).filter((x) => !/Recall\s*Cost/.test(x[0]));
      if (lvl === 1) cards.push({ id: slug(unglue(titleCase(title.replace(/([A-Z])OF([A-Z])/, '$1 OF $2')))), name: titleCase(title), domain: 'dread', level: lvl, type: m[2].toLowerCase(), recall: recall === undefined ? '?' : +recall, pdf: p, exact: fixOne(join(bodyLines)), page: p });
    });
  });
}
writeJson(path.join(out, 'domain-cards.json'), cards.map(({ page, ...c }) => { void page; return c; }));

// ---------- Tier 1 weapons (pdf 44, 51) and armor (pdf 53): rows are matched by y to the trait/range/damage/burden cells
const TRAITS = ['Agility', 'Strength', 'Finesse', 'Instinct', 'Presence', 'Knowledge', 'Spellcast'];
const RANGE = { Melee: 'melee', 'Very Close': 'veryClose', Close: 'close', Far: 'far', 'Very Far': 'veryFar' };
function table(page, yFrom, yTo, headerNth = 0) {
  const b = hf.boxes(page);
  const hdr = b.filter((x) => x[0] === 'NAME' && x[2] >= yFrom && x[2] < yTo)[headerNth];
  const hx = Object.fromEntries(b.filter((x) => Math.abs(x[2] - hdr[2]) < 0.012 && /^(NAME|TRAIT|RANGE|DAMAGE|BURDEN|FEATURE|SCORE|THRESHOLDS)$/.test(x[0])).map((x) => [x[0], x[1]]));
  return { b, hdr, hx };
}
function colOf(x, hx, keys) {
  let best = null;
  for (const k of keys) if (hx[k] !== undefined && x >= hx[k] - 0.03 && (best === null || hx[k] > hx[best])) best = k;
  return best;
}
const weapons = [];
function weaponRows(page, yFrom, yTo, slot, category, headerNth) {
  const { b, hdr, hx } = table(page, yFrom, yTo, headerNth);
  const keys = ['NAME', 'TRAIT', 'RANGE', 'DAMAGE', 'BURDEN', 'FEATURE'];
  const body = b.filter((x) => x[2] > hdr[2] + 0.01 && x[2] < yTo && x[2] < 0.95 && !/^[A-Z ]+$/.test(x[0].replace(/[^A-Za-z ]/g, '')) || (x[2] > hdr[2] + 0.01 && x[2] < yTo && /^(Agility|Strength|Finesse|Instinct|Presence|Knowledge)$/.test(x[0])));
  const cells = body.map((x) => ({ s: x[0], y: (x[2] + x[4]) / 2, y0: x[2], k: colOf(x[1], hx, keys) }));
  const anchors = cells.filter((c) => c.k === 'TRAIT' && TRAITS.includes(c.s)).sort((a, c) => a.y - c.y);
  const rows = anchors.map((a) => ({ y: a.y, trait: a.s, name: [], range: '', damage: '', burden: '', feat: [] }));
  const nearest = (y) => rows.reduce((best, r) => (Math.abs(r.y - y) < Math.abs(best.y - y) ? r : best), rows[0]);
  for (const c of cells) {
    if (c.k === 'NAME') nearest(c.y).name.push(c);
    else if (c.k === 'RANGE') nearest(c.y).range = c.s;
    else if (c.k === 'DAMAGE') nearest(c.y).damage = c.s;
    else if (c.k === 'BURDEN') nearest(c.y).burden = c.s;
  }
  // features: lines of the feature column, split where a new "Name:" starts; each goes to the row nearest its first line
  const fl = cells.filter((c) => c.k === 'FEATURE').sort((a, c) => a.y - c.y);
  const feats = [];
  for (const c of fl) {
    if (/^[A-Z][\w'’&-]*(?: ?[\w'’&-]+){0,3}:/.test(c.s) || !feats.length) feats.push({ y: c.y, parts: [c.s] });
    else feats.at(-1).parts.push(c.s);
  }
  for (const f of feats) { const r = nearest(f.y); r.feat.push(...[f.parts.join(' ')]); }
  for (const r of rows) {
    const nm = r.name.sort((a, c) => a.y - c.y).map((c) => c.s).join(' ');
    const name = nm.replace(/([a-z])([A-Z])/g, '$1 $2');
    const dm = r.damage.match(/^(d\d+)(?:\+(\d+))? (phy\/mag|phy|mag)$/);
    const text = r.feat.join(' ');
    const f = text ? { name: unglue(text.split(':')[0]), exact: text.slice(text.indexOf(':') + 1).trim() } : null;
    const cat = category;
    if (!dm || !RANGE[r.range] || !/Hand/.test(r.burden)) { weapons.push({ id: slug(name), name, slot, pdf: page, note: `row not parsed: ${r.damage} / ${r.range} / ${r.burden}` }); continue; }
    weapons.push({
      id: slug(name), name, tier: 1, slot, category: cat === 'by-type' ? (dm[3] === 'phy' ? 'physical' : 'magic') : cat,
      trait: r.trait.toLowerCase(), range: RANGE[r.range], damage: { dice: dm[1], mod: dm[2] ? +dm[2] : 0, type: dm[3] },
      burden: r.burden.startsWith('One') ? 1 : 2, feature: f, effects: f ? detectGear(f.exact) : [], pdf: page,
    });
  }
}
{
  const b = hf.boxes(44);
  const magY = b.find((x) => x[0] === 'Magic Weapons')[2];
  weaponRows(44, 0, magY, 'primary', 'physical', 0);
  weaponRows(44, magY, 1, 'primary', 'magic', 0);
  const t2 = hf.boxes(51).find((x) => /^TIER\s*2/.test(x[0]))[2];
  weaponRows(51, 0, t2, 'secondary', 'by-type', 0);
}
writeJson(path.join(out, 'weapons.json'), weapons);

const armor = [];
{
  const { b, hdr, hx } = table(53, 0, 1, 0);
  const t2 = b.find((x) => /^TIER\s*2/.test(x[0]))[2];
  const rows = b.filter((x) => x[2] > hdr[2] + 0.01 && x[2] < t2 && /^\d+\s*\/\s*\d+$/.test(x[0]) && x[1] < 0.45).sort((a, c) => a[2] - c[2]);
  const names = b.filter((x) => x[2] > hdr[2] + 0.01 && x[2] < t2 && x[1] < hx.THRESHOLDS - 0.03);
  const feats = [];
  for (const l of b.filter((x) => x[2] > hdr[2] + 0.01 && x[2] < t2 && x[1] >= hx.FEATURE - 0.02).sort((p, q) => p[2] - q[2])) {
    if (/^[A-Z][\w'’&-]*(?: ?[\w'’&-]+){0,3}:/.test(l[0]) || !feats.length) feats.push({ y: (l[2] + l[4]) / 2, parts: [l[0]] });
    else feats.at(-1).parts.push(l[0]);
  }
  const scoreCol = b.filter((x) => x[2] > hdr[2] + 0.01 && x[2] < t2 && x[1] >= hx.SCORE - 0.02 && x[1] < hx.FEATURE - 0.03 && /^\d+$/.test(x[0]));
  rows.forEach((r) => {
    const y = (r[2] + r[4]) / 2;
    const name = names.filter((n) => Math.abs((n[2] + n[4]) / 2 - y) < 0.016).map((n) => n[0]).join(' ').replace(/([a-z])([A-Z])/g, '$1 $2');
    const f = feats.reduce((best, c) => (Math.abs(c.y - y) < Math.abs(best.y - y) ? c : best));
    const ft = f.parts.join(' ');
    const [maj, sev] = r[0].split('/').map((x) => +x.trim());
    const sc = scoreCol.find((x) => Math.abs((x[2] + x[4]) / 2 - y) < 0.016);
    const fe = { name: unglue(ft.split(':')[0]), exact: ft.slice(ft.indexOf(':') + 1).trim() };
    armor.push({
      id: slug(name), name, tier: 1, baseThresholds: { major: maj, severe: sev }, baseScore: sc ? +sc[0] : '?',
      ...(sc ? {} : { note: 'base score is not in the OCR text (white on dark badge)' }),
      feature: fe, effects: detectGear(fe.exact), pdf: 53,
    });
  });
}
writeJson(path.join(out, 'armor.json'), armor);
console.log(`pass A (H&F): ${classes.length} classes, ${subclasses.length} subclasses, ${ancestries.length} ancestries, ${communities.length} communities, ${cards.length} cards, ${weapons.length} weapons, ${armor.length} armor -> ${out}`);
