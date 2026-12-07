export const STATUSES = ["new", "planned", "next", "in_progress", "shipped", "not_planned"] as const;
export type Status = (typeof STATUSES)[number];
export const STATUS_LABEL: Record<Status, string> = { new: "New", planned: "Planned", next: "Next", in_progress: "In progress", shipped: "Shipped", not_planned: "Not planned" };
export const isStatus = (s: unknown): s is Status => typeof s === "string" && (STATUSES as readonly string[]).includes(s);

export const LIMITS = { title: 120, body: 4000, comment: 2000, name: 60, note: 300 } as const;

export type Sort = "votes" | "newest" | "updated";

/** One card on the board. The author is a display name; the database never returns an email or a user id. */
export type IdeaRow = {
  id: string; title: string; excerpt: string; status: Status; status_changed_at: string; changelog_slug: string | null;
  author_name: string; created_at: string; vote_count: number; comment_count: number; i_voted: boolean; mine: boolean; hidden: boolean;
};
export type IdeaDetail = Omit<IdeaRow, "excerpt"> & { body: string };
export type Comment = { id: string; author_name: string; body: string; created_at: string; mine: boolean; hidden: boolean };
export type StatusEvent = { status: Status; note: string | null; created_at: string };

export type Result<T = void> = ({ ok: true } & (T extends void ? object : { value: T })) | { ok: false; message: string };
