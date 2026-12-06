import { isStatus, LIMITS, type Comment, type IdeaDetail, type IdeaRow, type Result, type Sort, type Status, type StatusEvent } from "./types";

/** The part of the Supabase client the board uses, so tests can hand in a mock. */
type PgError = { message: string; code?: string } | null;
type Thenable<T> = PromiseLike<{ data: T | null; error: PgError }>;
type Filter<T> = Thenable<T> & { eq(col: string, v: unknown): Filter<T>; select(cols?: string): Filter<T>; single(): Thenable<T>; maybeSingle(): Thenable<T> };
export type Db = {
  rpc(fn: string, args?: Record<string, unknown>): Thenable<unknown[]>;
  from(table: string): {
    insert(row: Record<string, unknown>): Filter<unknown>;
    update(row: Record<string, unknown>): Filter<unknown>;
    delete(): Filter<unknown>;
    select(cols?: string): Filter<unknown>;
  };
};

/** Plain words for the errors a player can fix; anything else is a calm generic line. */
export function friendly(e: { message: string; code?: string }): string {
  const m = e.message;
  if (/idea limit/i.test(m)) return "You have reached today's limit of 10 requests. Try again tomorrow.";
  if (/comment limit/i.test(m)) return "You have reached today's limit of 50 comments. Try again tomorrow.";
  if (/vote limit/i.test(m)) return "You have reached today's limit of votes. Try again tomorrow.";
  if (/display name/i.test(m)) return "Set a display name first.";
  if (/jwt|not authenticated|sign in/i.test(m)) return "Your sign-in has expired. Sign in again.";
  if (e.code === "42501" || /row-level security|permission denied|not allowed/i.test(m)) return "That is not allowed on this idea. It may have been hidden or already moved forward.";
  if (/violates check|too long|value too long/i.test(m)) return "That is too long or empty. Check the limits and try again.";
  return "Something went wrong. Try again in a moment.";
}

const fail = (e: { message: string; code?: string }): { ok: false; message: string } => ({ ok: false, message: friendly(e) });

export function checkIdea(title: string, body: string): string | null {
  const t = title.trim(), b = body.trim();
  if (!t) return "Give your request a short title.";
  if (t.length > LIMITS.title) return `The title can be at most ${LIMITS.title} characters.`;
  if (!b) return "Say a little about what you would like.";
  if (b.length > LIMITS.body) return `The description can be at most ${LIMITS.body.toLocaleString("en-US")} characters.`;
  return null;
}
export function checkComment(body: string): string | null {
  const b = body.trim();
  if (!b) return "Write a comment first.";
  if (b.length > LIMITS.comment) return `A comment can be at most ${LIMITS.comment.toLocaleString("en-US")} characters.`;
  return null;
}
/** A display name is shown to everyone, so it cannot be an email address. */
export function checkName(name: string): string | null {
  const n = name.trim();
  if (!n) return "Choose a display name.";
  if (n.length > LIMITS.name) return `A display name can be at most ${LIMITS.name} characters.`;
  if (/\S+@\S+\.\S+/.test(n)) return "Use a name, not an email address. Everyone can see it.";
  return null;
}

const num = (n: unknown) => Number(n) || 0;
const toStatus = (s: unknown): Status => (isStatus(s) ? s : "new");

export async function listIdeas(db: Db, o: { search?: string; statuses?: Status[]; sort?: Sort; limit?: number; offset?: number; includeHidden?: boolean } = {}): Promise<Result<{ rows: IdeaRow[]; total: number }>> {
  const { data, error } = await db.rpc("list_ideas", {
    p_search: o.search?.trim() || null, p_statuses: o.statuses?.length ? o.statuses : null, p_sort: o.sort ?? "votes",
    p_limit: o.limit ?? 50, p_offset: o.offset ?? 0, p_include_hidden: !!o.includeHidden,
  });
  if (error) return fail(error);
  const raw = (data ?? []) as (IdeaRow & { total?: number })[];
  return { ok: true, value: { rows: raw.map((r) => ({ ...r, status: toStatus(r.status), vote_count: num(r.vote_count), comment_count: num(r.comment_count) })), total: num(raw[0]?.total) } };
}

export async function getIdea(db: Db, id: string): Promise<Result<IdeaDetail | null>> {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) return { ok: true, value: null };
  const { data, error } = await db.rpc("get_idea", { p_id: id });
  if (error) return fail(error);
  const r = (data?.[0] ?? null) as IdeaDetail | null;
  return { ok: true, value: r && { ...r, status: toStatus(r.status), vote_count: num(r.vote_count), comment_count: num(r.comment_count) } };
}

export async function listComments(db: Db, id: string): Promise<Result<Comment[]>> {
  const { data, error } = await db.rpc("list_idea_comments", { p_idea: id });
  return error ? fail(error) : { ok: true, value: (data ?? []) as Comment[] };
}

export async function listEvents(db: Db, id: string): Promise<Result<StatusEvent[]>> {
  const { data, error } = await db.rpc("list_idea_events", { p_idea: id });
  return error ? fail(error) : { ok: true, value: ((data ?? []) as StatusEvent[]).map((e) => ({ ...e, status: toStatus(e.status) })) };
}

export async function submitIdea(db: Db, title: string, body: string): Promise<Result<string>> {
  const bad = checkIdea(title, body);
  if (bad) return { ok: false, message: bad };
  const { data, error } = await db.from("ideas").insert({ title: title.trim(), body: body.trim() }).select("id").single();
  const id = (data as { id?: string } | null)?.id;
  return error || !id ? fail(error ?? { message: "no id" }) : { ok: true, value: id };
}

export async function editIdea(db: Db, id: string, title: string, body: string): Promise<Result> {
  const bad = checkIdea(title, body);
  if (bad) return { ok: false, message: bad };
  const { data, error } = await db.from("ideas").update({ title: title.trim(), body: body.trim() }).eq("id", id).select("id");
  if (error) return fail(error);
  return (data as unknown[] | null)?.length ? { ok: true } : { ok: false, message: "This idea can no longer be edited: it has moved on from New." };
}

export async function setVote(db: Db, ideaId: string, userId: string, on: boolean): Promise<Result> {
  const { error } = on ? await db.from("idea_votes").insert({ idea_id: ideaId }) : await db.from("idea_votes").delete().eq("idea_id", ideaId).eq("user_id", userId);
  return error ? fail(error) : { ok: true };
}

export async function addComment(db: Db, ideaId: string, body: string): Promise<Result> {
  const bad = checkComment(body);
  if (bad) return { ok: false, message: bad };
  const { error } = await db.from("idea_comments").insert({ idea_id: ideaId, body: body.trim() });
  return error ? fail(error) : { ok: true };
}

export async function deleteComment(db: Db, id: string): Promise<Result> {
  const { error } = await db.from("idea_comments").delete().eq("id", id);
  return error ? fail(error) : { ok: true };
}

export async function saveDisplayName(db: Db, userId: string, name: string): Promise<Result> {
  const bad = checkName(name);
  if (bad) return { ok: false, message: bad };
  const { error } = await db.from("profiles").update({ display_name: name.trim() }).eq("id", userId);
  return error ? fail(error) : { ok: true };
}

export async function gm(db: Db, fn: "gm_set_status" | "gm_set_idea_hidden" | "gm_set_comment_hidden" | "gm_link_changelog", args: Record<string, unknown>): Promise<Result> {
  const { error } = await db.rpc(fn, args);
  return error ? fail(error) : { ok: true };
}
