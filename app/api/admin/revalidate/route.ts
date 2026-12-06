import { revalidatePath, revalidateTag } from "next/cache";
import { NextResponse } from "next/server";
import { CHANGELOG_TAG } from "../../../lib/changelog/db";
import { isGm } from "../../../lib/admin/guard";

/** After the GM saves, publishes or deletes a changelog entry: refresh /changelog and the idea pages. GM only; anyone else gets 403. */
export async function POST() {
  if (!(await isGm())) return NextResponse.json({ ok: false }, { status: 403 });
  revalidateTag(CHANGELOG_TAG, { expire: 0 });
  revalidatePath("/changelog");
  revalidatePath("/ideas/[id]", "page");
  return NextResponse.json({ ok: true });
}
