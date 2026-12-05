// Pass A: parse the per-page text (and word boxes) of the Core book into the pass-B shape.
// Writes work/a/<file>.json. Rows hold `exact` (the book's own wording, for internal checking only, never shipped).
// Anything it can't parse becomes "?" with a "note", never a silent guess.
// Usage: node scripts/builder-data/extract-a.mjs [outDir]
import path from 'node:path';
import { loadBook, slug, titleCase, writeJson, WORK, detectEffects, detectGearEffects, TRAITS } from './lib.mjs';

const out = process.argv[2] || path.join(WORK, 'a');
const core = loadBook('core');
const Q = (re, s, i = 1) => (s.match(re) ?? [])[i] ?? '?';

// ---------- classes, subclasses, questions (Core ch.1 class pages) ----------
const CLASS_PAGES = { Bard: 29, Druid: 31, Guardian: 37, Ranger: 39, Rogue: 43, Seraph: 45, Sorcerer: 47, Warrior: 49, Wizard: 51 };

// "Name: text Name2: text2" -> [{name, exact}] . Names are 1-4 Title words, may contain hyphens/apostrophes, never follow a bullet.
function colonFeatures(s) {
  const re = /(?:^|(?<=[.\s]))((?:[A-Z][\w’'-]*)(?: (?:of|the|a|in|to|and|by|[A-Z][\w’'-]*)){0,3}): /g;
  const hits = [];
  for (const m of s.matchAll(re)) {
    const before = s.slice(Math.max(0, m.index - 3), m.index);
    if (/•\s*$/.test(before)) continue;
    hits.push({ name: m[1], at: m.index, end: m.index + m[0].length });
  }
  return hits.map((h, i) => ({ name: h.name, exact: s.slice(h.end, hits[i + 1]?.at ?? s.length).trim() }));
}

function classFeatureNames(page) {
  // headings in the left column are short unpunctuated lines that follow the "CLASS FEATURE(S)" heading or a finished paragraph
  const b = core.boxes(page);
  const start = b.find((x) => /^CLASS FEATURES?$/.test(x[0]));
  if (!start) return [];
  const left = b.filter((x) => x[1] < 0.48 && x[2] > start[2] + 0.005 && x[2] < 0.92).sort((p, q) => p[2] - q[2]);
  const names = [];
  let prev = start[0];
  for (const [s, x0, , x1] of left) {
    const short = x1 - x0 < 0.2 && !/[.:,;]$/.test(s) && /^[A-Z]/.test(s) && !/→|^Level/.test(s);
    if (short && (prev === start[0] || /[.:]$/.test(prev))) names.push(s.trim());
    prev = s.trim();
  }
  return names;
}

const classes = [], subclasses = [], questions = [];
for (const [name, p] of Object.entries(CLASS_PAGES)) {
  const t = core.t(p);
  const combined = t + ' ' + core.t(p + 1);
  const dom = t.match(/DOMAINS (\w+) and (\w+) STARTING/);
  const hopeBlock = Q(/HOPE FEATURE (.+?) CLASS FEATURES?/, t);
  const hopeM = hopeBlock.match(/^(.+?): Spend (\d+) Hope/);
  const itemsStr = Q(/CLASS ITEMS (.+?) [A-Z]+’S HOPE FEATURE/, t);
  const cfText = Q(/CLASS FEATURES? (.+?) [A-Z]+ SUBCLASSES/, t);
  const names = classFeatureNames(p);
  const classFeatures = names.map((n, i) => {
    const a = cfText.indexOf(n);
    const b = i + 1 < names.length ? cfText.indexOf(names[i + 1], a + n.length) : cfText.length;
    const exact = a < 0 || b < 0 ? '?' : cfText.slice(a + n.length, b).trim();
    return { name: n, exact, effects: detectEffects(exact) };
  });
  const choose = combined.match(/Choose either the (.+?) or (.+?) subclass/);
  const subNames = choose ? [choose[1], choose[2]] : [];
  classes.push({
    id: slug(name), name, pdf: p,
    domains: dom ? [dom[1].toLowerCase(), dom[2].toLowerCase()] : '?',
    evasion: +Q(/STARTING EVASION(?: SCORE)? (\d+)/, t),
    hp: +Q(/STARTING HIT POINTS (\d+)/, t),
    classItems: itemsStr === '?' ? '?' : itemsStr.split(/ or /).map((x) => x.trim().toLowerCase()),
    hopeFeature: hopeM
      ? { name: hopeM[1], cost: { hope: +hopeM[2] }, exact: hopeBlock.slice(hopeM[1].length + 2).trim() }
      : { name: '?', note: 'hope feature not parsed' },
    classFeatures,
    subclassIds: subNames.map(slug),
  });

  // subclasses
  const heads = subNames.map((n) => ({ n, at: combined.indexOf(n.toUpperCase() + ' Play the') }));
  const qAt = combined.indexOf('BACKGROUND QUESTIONS');
  heads.forEach((h, i) => {
    const end = Math.min(...[heads[i + 1]?.at, qAt].filter((x) => x > h.at));
    const seg = combined.slice(h.at + h.n.length, end);
    const spell = seg.match(/SPELLCAST TRAIT (\w+) /);
    const sc = { id: slug(h.n), classId: slug(name), name: h.n, pdf: h.at >= t.length + 1 ? p + 1 : p, spellcastTrait: spell ? spell[1].toLowerCase() : null };
    const parts = seg.split(/(FOUNDATION|SPECIALIZATION|MASTERY) FEATURES? /);
    for (let k = 1; k < parts.length; k += 2) {
      sc[parts[k].toLowerCase()] = colonFeatures(parts[k + 1]).map((f) => ({ name: f.name, exact: f.exact, effects: detectEffects(f.exact) }));
    }
    for (const tier of ['foundation', 'specialization', 'mastery']) sc[tier] ??= [];
    if (h.at < 0) sc.note = 'subclass heading not found';
    subclasses.push(sc);
  });

  // questions
  const qs = combined.slice(qAt);
  const [bgPart, cnPart = ''] = qs.split('CONNECTIONS');
  const bullets = (s) => s.split('•').slice(1).map((x) => x.replace(/\d+ Chapter 1: Class\s*$/, '').trim());
  questions.push({ classId: slug(name), pdf: Math.floor(qAt / (t.length + 1)) === 0 ? p : p + 1, background: bullets(bgPart), connections: bullets(cnPart) });
}
writeJson(path.join(out, 'classes.json'), classes);
writeJson(path.join(out, 'subclasses.json'), subclasses);
writeJson(path.join(out, 'questions.json'), questions);

// ---------- ancestries (pdf 54-71) and communities (pdf 74-82) ----------
const CARD_PAGE_NUMS = [395, 396, 397];
const cardTexts = CARD_PAGE_NUMS.map((n) => ({ n, t: core.t(n) }));
function cardFor(name) {
  // each card block starts "ANCESTRY <Name>" / "COMMUNITY <Name>" and ends with its collector id "DH Core 065/270"
  const re = new RegExp(`(?:ANCESTRY|COMMUNITY|A N C E S T R Y|C O M M U N I T Y)\\s+${name}\\b`, 'i');
  for (const { n, t } of cardTexts) {
    const i = t.search(re);
    if (i < 0) continue;
    const id = t.slice(i).match(/DH Core (\d+)\/270/);
    return id ? { card: `${name} (DH Core ${id[1]}/270)`, cardPdf: n } : null;
  }
  return null;
}
const ancestries = [];
for (let p = 54; p <= 71; p++) {
  const t = core.t(p);
  const m = t.match(/^([A-Z]+(?: [A-Z]+)*) /);
  const name = m ? titleCase(m[1]) : '?';
  const feat = colonFeatures(Q(/ANCESTRY FEATURES? (.+?) \d+ Chapter 1: Ancestry/, t));
  ancestries.push({
    id: slug(name), name, pdf: p, ...cardFor(name),
    features: feat.map((f, i) => ({ name: f.name, position: i + 1, exact: f.exact, effects: detectEffects(f.exact) })),
  });
}
writeJson(path.join(out, 'ancestries.json'), ancestries);

const communities = [];
for (let p = 74; p <= 82; p++) {
  const t = core.t(p);
  const name = titleCase(Q(/^([A-Z]+) /, t));
  const feat = colonFeatures(Q(/COMMUNITY FEATURE (.+?) \d+ Chapter 1: Community/, t));
  communities.push({
    id: slug(name), name, pdf: p, ...cardFor(name),
    feature: feat[0] ? { name: feat[0].name, exact: feat[0].exact, effects: detectEffects(feat[0].exact) } : { name: '?' },
    ...(feat.length !== 1 ? { note: `${feat.length} features parsed` } : {}),
  });
}
writeJson(path.join(out, 'communities.json'), communities);

// ---------- level 1 domain cards (pdf 329-343) ----------
const cards = [];
const CAPS = /((?:[A-Z][A-Z’'&-]*|-)(?: (?:[A-Z][A-Z’'&-]*|-))*) Level (\d+) (\w+) (Ability|Spell|Grimoire) Recall Cost: (\d+) /g;
for (let p = 329; p <= 343; p++) {
  const t = core.t(p);
  const ms = [...t.matchAll(CAPS)];
  ms.forEach((m, i) => {
    if (m[2] !== '1') return;
    const dom = m[3].toLowerCase();
    const name = titleCase(m[1].replace(new RegExp(`^${m[3].toUpperCase()} DOMAIN `), '').replace(/^APPENDIX .*?REFERENCE /, '').replace(/^.*?DOMAIN CARD REFERENCE /i, ''));
    const bodyEnd = ms[i + 1]?.index ?? t.length;
    const exact = t.slice(m.index + m[0].length, bodyEnd).replace(/\s*\d+ Appendix: Domain Card Reference\s*$/, '').replace(/\s+[A-Z]+ DOMAIN\s*$/, '').trim();
    cards.push({ id: slug(name), name, domain: dom, level: 1, type: m[4].toLowerCase(), recall: +m[5], pdf: p, exact });
  });
}
writeJson(path.join(out, 'domain-cards.json'), cards);

// ---------- Tier 1 weapons and armor ----------
const BURDEN = { 'One-Handed': 1, 'Two-Handed': 2 };
const RANGE = { Melee: 'melee', 'Very Close': 'veryClose', Close: 'close', Far: 'far', 'Very Far': 'veryFar' };
// Names come from the name column of the boxes; the numbers come from the flat text in row order.
function tableNames(page, from, to) {
  const b = core.boxes(page);
  const lo = b.find((x) => x[0].startsWith(from))?.[2] ?? 0;
  const hi = to ? (b.find((x) => x[0].startsWith(to) && x[2] > lo)?.[2] ?? 2) : 2;
  const hdr = b.filter((x) => x[0] === 'Name' && x[2] >= lo && x[2] < hi);
  const names = [];
  for (const h of hdr) {
    const next = hdr.find((x) => x[2] > h[2])?.[2] ?? hi;
    let prevY = -1;
    for (const [s, x0, y0] of b) {
      if (y0 > h[2] + 0.01 && y0 < next && Math.abs(x0 - h[1]) < 0.004 && !/^(TIER|Magic Weapons|Physical Weapons|All magic)/.test(s)) {
        const n = s.replace(new RegExp(`\\s+(${TRAITS.map((x) => x[0].toUpperCase() + x.slice(1)).join('|')})$`), '').trim();
        // a name wrapped onto a second line sits less than one row below the first line
        if (names.length && y0 - prevY < 0.015) names[names.length - 1] += ' ' + n;
        else names.push(n);
        prevY = y0;
      }
    }
  }
  return names;
}
function splitRows(seg, names, anchor) {
  // seg = flat text of the table body; each row = name + anchor fields + feature (up to the next name)
  const rows = [];
  let pos = 0;
  names.forEach((n, i) => {
    const a = seg.indexOf(n, pos);
    const nextA = i + 1 < names.length ? seg.indexOf(names[i + 1], a + n.length) : seg.length;
    rows.push({ name: n, rest: a < 0 ? null : seg.slice(a + n.length, nextA).trim() });
    pos = a < 0 ? pos : a + n.length;
  });
  return rows.map((r) => ({ ...r, m: r.rest?.match(anchor) ?? null }));
}
function gearFeature(txt) {
  if (!txt || txt === '—') return null;
  const [name] = txt.split(': ');
  return { name, exact: txt.slice(name.length + 2).trim() };
}
const WEAPON_ANCHOR = /^(?:\d )?(Agility|Strength|Finesse|Instinct|Presence|Knowledge|Spellcast) (Very Close|Very Far|Melee|Close|Far) (d\d+)(?:\+(\d+))? (phy|mag) (One-Handed|Two-Handed) ?(.*)$/s;
const weapons = [];
function addWeapon(r, slot, category, pdf) {
  const m = r.m;
  if (!m) { weapons.push({ id: slug(r.name), name: r.name, slot, pdf, note: 'row not parsed' }); return; }
  const f = gearFeature(m[7].trim());
  weapons.push({
    id: slug(r.name), name: r.name, tier: 1, slot,
    category: slot === 'wheelchair' ? (m[5] === 'mag' ? 'magic' : 'physical') : category,
    trait: m[1].toLowerCase(), range: RANGE[m[2]],
    damage: { dice: m[3], mod: m[4] ? +m[4] : 0, type: m[5] },
    burden: BURDEN[m[6]], feature: f, effects: f ? detectGearEffects(f.exact) : [], pdf,
  });
}
{ // pdf 116: physical then magic primary weapons
  const t = core.t(116);
  const phys = t.slice(t.indexOf('Physical Weapons'), t.indexOf('Magic Weapons'));
  const mag = t.slice(t.indexOf('Magic Weapons')).replace(/\d+ Chapter 2: Primary Weapon Tables\s*$/, '');
  const names = tableNames(116, 'TIER 1', null);
  const cut = names.findIndex((n) => n === 'Arcane Gauntlets');
  splitRows(phys, names.slice(0, cut), WEAPON_ANCHOR).forEach((r) => addWeapon(r, 'primary', 'physical', 116));
  splitRows(mag, names.slice(cut), WEAPON_ANCHOR).forEach((r) => addWeapon(r, 'primary', 'magic', 116));
}
{ // pdf 125: secondary, Tier 1 only
  const t = core.t(125);
  const seg = t.slice(t.indexOf('TIER 1'), t.indexOf('TIER 2'));
  splitRows(seg, tableNames(125, 'TIER 1', 'TIER 2'), WEAPON_ANCHOR).forEach((r) => addWeapon(r, 'secondary', 'physical', 125));
}
{ // pdf 124: wheelchairs; the Tier 1 rows are the ones with a plain "1" tier
  const t = core.t(124);
  for (const m of t.matchAll(/([A-Z][A-Za-z-]+ Wheelchair) 1 (Agility|Strength|Spellcast) (Very Close|Very Far|Melee|Close|Far) (d\d+)(?:\+(\d+))? (phy|mag) (One-Handed|Two-Handed) (.*?)(?= (?:Improved|Advanced|Legendary) |\s*\d+ Chapter|$)/g)) {
    const r = { name: m[1], m: [null, m[2], m[3], m[4], m[5], m[6], m[7], m[8]] };
    addWeapon(r, 'wheelchair', null, 124);
  }
}
writeJson(path.join(out, 'weapons.json'), weapons);

const armor = [];
{
  const t = core.t(127);
  const seg = t.slice(t.indexOf('TIER 1'), t.indexOf('TIER 2'));
  splitRows(seg, tableNames(127, 'TIER 1', 'TIER 2'), /^(\d+) \/ (\d+) (\d+) ?(.*)$/s).forEach((r) => {
    if (!r.m) { armor.push({ id: slug(r.name), name: r.name, pdf: 127, note: 'row not parsed' }); return; }
    const f = gearFeature(r.m[4].trim());
    armor.push({
      id: slug(r.name), name: r.name, tier: 1, baseThresholds: { major: +r.m[1], severe: +r.m[2] }, baseScore: +r.m[3],
      feature: f, effects: f ? detectGearEffects(f.exact) : [], pdf: 127,
    });
  });
}
writeJson(path.join(out, 'armor.json'), armor);
console.log(`pass A: ${classes.length} classes, ${subclasses.length} subclasses, ${ancestries.length} ancestries, ${communities.length} communities, ${cards.length} cards, ${weapons.length} weapons, ${armor.length} armor -> ${out}`);
