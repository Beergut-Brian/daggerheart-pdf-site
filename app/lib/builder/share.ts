/** Share link and report text. The share link packs the character into the URL fragment, which the server never sees. */
import { getClass, getSubclass, DATA_VERSION } from "./data";
import { importText } from "./storage";
import { citeOf } from "./cite";
import type { Character, Derived, Src } from "./types";

export const SHARE_KEY = "s";
const toB64 = (u: Uint8Array) => { let s = ""; for (const b of u) s += String.fromCharCode(b); return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, ""); };
const fromB64 = (t: string) => { const s = atob(t.replace(/-/g, "+").replace(/_/g, "/")); return Uint8Array.from(s, (ch) => ch.charCodeAt(0)); };
const pipe = async (u: Uint8Array, s: CompressionStream | DecompressionStream) => {
  const w = s.writable.getWriter(); void w.write(u as BufferSource); void w.close();
  return new Uint8Array(await new Response(s.readable).arrayBuffer());
};

/** "z1." deflate, or "j1." plain when this browser has no CompressionStream. */
export async function packCharacter(c: Character): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(c));
  if (typeof CompressionStream === "undefined") return `j1.${toB64(bytes)}`;
  return `z1.${toB64(await pipe(bytes, new CompressionStream("deflate-raw")))}`;
}

export async function unpackCharacter(packed: string): Promise<{ ok: true; character: Character } | { ok: false; error: string }> {
  const bad = { ok: false as const, error: "This share link is damaged or incomplete, so no character could be read from it." };
  try {
    const [kind, body] = [packed.slice(0, 2), packed.slice(3)];
    let bytes = fromB64(body);
    if (kind === "z1") bytes = await pipe(bytes, new DecompressionStream("deflate-raw"));
    else if (kind !== "j1") return bad;
    return importText(new TextDecoder().decode(bytes));
  } catch { return bad; }
}

export const shareUrl = async (origin: string, c: Character) => `${origin}/builder/sheet#${SHARE_KEY}=${await packCharacter(c)}`;
export const packedFromHash = (hash: string): string | null => { const m = new RegExp(`^#?${SHARE_KEY}=(.+)$`).exec(hash); return m ? m[1] : null; };

/** Text for "Something wrong? Copy a report". Homebrew entries are left out: there is no book row to report against. */
export function reportText(c: Character, d: Derived, where: Src[], note: string, origin: string): string {
  const cls = getClass(c.classId), sub = getSubclass(c.subclassId);
  const pages = where.map((s) => { const x = citeOf(s); return `${x.label}: ${origin}${x.href}`; });
  return [
    "Daggerheart builder: possible rules error",
    `Rules data version: ${DATA_VERSION}`,
    `Character: ${cls?.name ?? "no class"} / ${sub?.name ?? "no subclass"}, level ${c.level}`,
    `Numbers shown: Evasion ${d.evasion}, HP ${d.hp}, Stress ${d.stress}, Armor Score ${d.armorScore}, thresholds ${d.thrMajor}/${d.thrSevere}`,
    `Ids: class ${c.classId ?? "-"}, subclass ${c.subclassId ?? "-"}, ancestry ${c.ancestry ? (c.ancestry.kind === "single" ? c.ancestry.id : `${c.ancestry.first}+${c.ancestry.second}`) : "-"}, community ${c.communityId ?? "-"}, primary ${c.primaryId ?? "-"}, secondary ${c.secondaryId ?? "-"}, armor ${c.armorId ?? "-"}, cards ${c.domainCardIds.join(",") || "-"}`,
    "Book pages to check:", ...pages.map((p) => `  ${p}`),
    `What looks wrong: ${note.trim() || "(not written yet)"}`,
  ].join("\n");
}
