import { describe, expect, it } from "vitest";
import { ARMORS, CLASSES, COMMUNITIES, COMMUNITY_ADJECTIVES, SUGGESTED_TRAITS, TRANSFORMATIONS, WEAPONS, adjectiveForRoll, adjectivesOf, getSuggested, getTransformation } from "../../app/lib/builder/data";
import { marlowe, newCharacter } from "../../app/lib/builder/character";
import { derive } from "../../app/lib/builder/derive";
import { validate, isComplete } from "../../app/lib/builder/validate";
import { packCharacter, unpackCharacter } from "../../app/lib/builder/share";
import { exportText, importText } from "../../app/lib/builder/storage";

describe("L1C data: transformations (H&F p.34-40)", () => {
  it("has the six, each with two features, a page in the H&F chapter and the GM-permission mark", () => {
    expect(TRANSFORMATIONS.map((t) => t.id)).toEqual(["demigod", "ghost", "reanimated", "shapeshifter", "vampire", "werewolf"]);
    for (const t of TRANSFORMATIONS) {
      expect(t.book).toBe("hope-and-fear"); expect(t.needsGmPermission).toBe(true);
      expect(t.features).toHaveLength(2); expect(t.src.pdf).toBe(t.src.page! + 1);
      expect(t.src.page).toBeGreaterThanOrEqual(35); expect(t.src.page).toBeLessThanOrEqual(40);
      for (const f of t.features) { expect(f.summary.length).toBeGreaterThan(30); expect(f.summary.split(/\s+/).length).toBeLessThanOrEqual(70); }
    }
  });
  it("keeps the numbers the page prints (checked on the page images)", () => {
    const text = (id: string) => getTransformation(id)!.features.map((f) => f.summary).join(" ");
    expect(text("demigod")).toContain("+1"); expect(text("ghost")).toContain("2 Stress"); expect(text("ghost")).toContain("double magic damage");
    expect(text("vampire")).toContain("6"); expect(text("vampire")).toContain("d20"); expect(text("vampire")).toContain("d6");
    expect(text("werewolf")).toContain("1d10"); expect(text("werewolf")).toContain("d20s"); expect(text("werewolf")).toContain("Very Close");
    expect(text("reanimated")).toContain("Risk It All");
  });
});

describe("L1C data: suggested traits (class guide, Aug 2026)", () => {
  // Read from the guide page images (pdf page of the guide PDF): [agility, strength, finesse, instinct, presence, knowledge]
  const GUIDE: Record<string, [number, number[], string, string | null, string]> = {
    bard: [2, [0, -1, 1, 0, 2, 1], "rapier", "small-dagger", "gambeson-armor"],
    druid: [6, [1, 0, 1, 2, -1, 0], "shortstaff", "round-shield", "leather-armor"],
    guardian: [8, [1, 2, -1, 0, 1, 0], "battleaxe", null, "chainmail-armor"],
    ranger: [11, [2, 0, 1, 1, -1, 0], "shortbow", null, "leather-armor"],
    rogue: [13, [1, -1, 2, 0, 1, 0], "dagger", "small-dagger", "gambeson-armor"],
    seraph: [15, [0, 2, 0, 1, 1, -1], "hallowed-axe", "round-shield", "chainmail-armor"],
    sorcerer: [17, [0, -1, 1, 2, 1, 0], "dualstaff", null, "gambeson-armor"],
    warrior: [19, [2, 1, 0, 1, -1, 0], "longsword", null, "chainmail-armor"],
    wizard: [21, [-1, 0, 0, 1, 1, 2], "greatstaff", null, "leather-armor"],
  };
  const order = ["agility", "strength", "finesse", "instinct", "presence", "knowledge"] as const;
  it("has one record per Core class and none for the four H&F classes", () => {
    expect(SUGGESTED_TRAITS.map((s) => s.classId).sort()).toEqual(Object.keys(GUIDE).sort());
    for (const k of CLASSES.filter((x) => x.book === "hope-and-fear")) expect(getSuggested(k.id)).toBeNull();
    for (const k of CLASSES.filter((x) => x.book === "core")) expect(getSuggested(k.id)).not.toBeNull();
  });
  for (const [id, [pdf, vals, prim, sec, arm]] of Object.entries(GUIDE)) {
    it(`${id} matches the guide page`, () => {
      const s = getSuggested(id)!;
      expect(order.map((t) => s.traits[t])).toEqual(vals);
      expect([...vals].sort((a, b) => b - a)).toEqual([2, 1, 1, 0, 0, -1]);
      expect(s.src).toEqual({ guide: "Class guide", pdf });
      expect(s.primaryWeapon.weaponId).toBe(prim); expect(s.secondaryWeapon?.weaponId ?? null).toBe(sec); expect(s.armor.armorId).toBe(arm);
      // the guide's gear is real Tier 1 gear with the same numbers as the book data
      for (const w of [s.primaryWeapon, s.secondaryWeapon]) if (w) {
        const rec = WEAPONS.find((x) => x.id === w.weaponId)!;
        expect(rec.tier).toBe(1); expect(rec.trait).toBe(w.trait); expect(rec.range).toBe(w.range); expect(rec.damage).toEqual(w.damage);
      }
      const ar = ARMORS.find((x) => x.id === s.armor.armorId)!;
      expect(ar.baseThresholds).toEqual(s.armor.baseThresholds); expect(ar.baseScore).toBe(s.armor.baseScore);
    });
  }
});

describe("L1C data: community adjectives", () => {
  it("has six for each of the 15 communities, in book order", () => {
    expect(COMMUNITY_ADJECTIVES).toHaveLength(15);
    for (const c of COMMUNITIES) { const l = adjectivesOf(c.id); expect(l, c.id).toHaveLength(6); expect(new Set(l).size).toBe(6); }
    expect(adjectivesOf("seaborne")).toEqual(["candid", "cooperative", "exuberant", "fierce", "resolute", "weathered"]);
    expect(adjectivesOf("warborne")[0]).toBe("strategic"); // H&F lists are not alphabetical: book order kept
    expect(adjectivesOf("reborne")).toEqual(["curious", "hopeful", "innocent", "isolated", "mournful", "uncanny"]);
  });
  it("d6 roll picks the adjective at that position", () => {
    expect(adjectiveForRoll("highborne", 1)).toBe("amiable"); expect(adjectiveForRoll("highborne", 6)).toBe("unflappable");
    expect(adjectiveForRoll("highborne", 7)).toBeNull(); expect(adjectiveForRoll("nowhere", 3)).toBeNull();
  });
});

describe("L1C engine", () => {
  const withT = (id: string | null) => ({ ...marlowe(), transformationId: id });
  it("a transformation changes no number and does not count against the domain card limit", () => {
    const base = derive(marlowe()), t = derive(withT("vampire"));
    expect(t).toEqual(base);
    expect(validate(withT("vampire")).some((i) => i.id === "V-CARDS")).toBe(validate(marlowe()).some((i) => i.id === "V-CARDS"));
    expect(t.domainCardCount).toBe(base.domainCardCount);
  });
  it("is marked as needing GM permission (a warning, not an error) and an unknown id is an error", () => {
    const w = validate(withT("ghost")).find((i) => i.id === "V-TRANS-GM");
    expect(w?.level).toBe("warn"); expect(w?.message).toMatch(/GM/);
    expect(validate(withT("ghost")).filter((i) => i.level === "error")).toEqual(validate(marlowe()).filter((i) => i.level === "error"));
    expect(validate(withT("lich")).find((i) => i.id === "V-TRANS")?.level).toBe("error");
    expect(validate(marlowe()).some((i) => i.id.startsWith("V-TRANS"))).toBe(false);
  });
  it("Seaborne token track: max = level, zero for other communities", () => {
    expect(derive({ ...marlowe(), communityId: "seaborne" }).tideTokenMax).toBe(1);
    expect(derive(marlowe()).tideTokenMax).toBe(0);
    expect(derive(newCharacter()).tideTokenMax).toBe(0);
  });
  it("travels in share links and export files; old links and files without it still load", async () => {
    const c = { ...withT("werewolf"), adjectives: ["hardy"] };
    const r = await unpackCharacter(await packCharacter(c));
    expect(r.ok && r.character.transformationId).toBe("werewolf");
    const f = importText(exportText(c));
    expect(f.ok && f.character.transformationId).toBe("werewolf");
    // an old payload: no transformationId key at all
    const { transformationId: _gone, ...old } = marlowe();
    void _gone;
    const o = importText(JSON.stringify(old));
    expect(o.ok && o.character.transformationId).toBeNull();
    const ol = await unpackCharacter(await packCharacter(old as never));
    expect(ol.ok).toBe(true);
    expect(importText(JSON.stringify({ ...old, transformationId: "lich" }))).toMatchObject({ ok: false, error: expect.stringContaining("lich") });
    expect(importText(JSON.stringify({ ...old, transformationId: 7 }))).toMatchObject({ ok: false });
  });
  it("Marlowe stays complete with and without a transformation", () => {
    expect(isComplete(validate(marlowe()))).toBe(true); expect(isComplete(validate(withT("demigod")))).toBe(true);
  });
});
