"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import { listIdeas } from "../../lib/feedback/api";
import { useAccount } from "../../lib/feedback/account";
import { STATUS_LABEL, type IdeaRow, type Status } from "../../lib/feedback/types";
import { formatDay } from "./shared";

const COLUMNS: { status: Status; title: string; sort: "votes" | "updated"; note: string }[] = [
  { status: "planned", title: "Planned", sort: "votes", note: "Next in line" },
  { status: "in_progress", title: "In progress", sort: "votes", note: "Being built now" },
  { status: "shipped", title: "Shipped", sort: "updated", note: "Recently released" },
];

export default function Roadmap() {
  const { db } = useAccount();
  const [cols, setCols] = useState<Record<string, IdeaRow[]> | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!db) return;
    let live = true;
    Promise.all(COLUMNS.map((c) => listIdeas(db, { statuses: [c.status], sort: c.sort, limit: c.status === "shipped" ? 12 : 50 }))).then((rs) => {
      if (!live) return;
      const bad = rs.find((r) => !r.ok);
      if (bad && !bad.ok) { setError(bad.message); setCols({}); return; }
      setCols(Object.fromEntries(COLUMNS.map((c, i) => [c.status, (rs[i] as { ok: true; value: { rows: IdeaRow[] } }).value.rows])));
    });
    return () => { live = false; };
  }, [db]);

  if (db === null) return <p className="fb-muted" role="status">The ideas board is not switched on here yet.</p>;
  if (!cols) return <p className="fb-muted" role="status">Loading…</p>;
  return (
    <>
      {error ? <p className="fb-msg" role="alert">{error}</p> : null}
      <div className="fb-cols">
        {COLUMNS.map((c) => (
          <section key={c.status} className="fb-col" aria-labelledby={`rm-${c.status}`}>
            <h2 id={`rm-${c.status}`}>{c.title} <span className="fb-colcount">{cols[c.status]?.length ?? 0}</span></h2>
            <p className="fb-hint">{c.note}</p>
            {(cols[c.status] ?? []).length === 0 ? <p className="fb-muted">Nothing here yet.</p> : (
              <ul className="fb-ideas fb-ideas--tight" aria-label={STATUS_LABEL[c.status]}>
                {cols[c.status].map((r) => (
                  <li key={r.id} className="fb-idea fb-idea--compact">
                    <div className="fb-idea-main">
                      <h3><Link href={`/ideas/${r.id}`}>{r.title}</Link></h3>
                      <p className="fb-meta">
                        <span>{r.vote_count} {r.vote_count === 1 ? "vote" : "votes"}</span>
                        <span>{r.comment_count} {r.comment_count === 1 ? "comment" : "comments"}</span>
                        {c.status === "shipped" ? <span>{formatDay(r.status_changed_at)}</span> : null}
                        {c.status === "shipped" && r.changelog_slug ? <Link className="fb-link" href={`/changelog#${r.changelog_slug}`}>Release notes</Link> : null}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ))}
      </div>
    </>
  );
}
