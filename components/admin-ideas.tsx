"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { formatReleasedDate } from "@/lib/dates";

type Idea = {
  id: string;
  username: string;
  body: string;
  createdAt: string;
  read: boolean;
  archived: boolean;
};

export function AdminIdeas() {
  const [ideas, setIdeas] = useState<Idea[] | null>(null);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const qs = showArchived ? "?archived=1" : "";
      const res = await fetch(`/api/ideas${qs}`, {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        ideas?: Idea[];
        unread?: number;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load ideas.");
      }
      setIdeas(data.ideas || []);
      setUnread(data.unread || 0);
    } catch (e) {
      setIdeas([]);
      setError(e instanceof Error ? e.message : "Could not load ideas.");
    }
  }, [showArchived]);

  useEffect(() => {
    void load();
  }, [load]);

  async function patch(id: string, body: { read?: boolean; archived?: boolean }) {
    setBusyId(id);
    try {
      const res = await fetch("/api/ideas", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, ...body }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not update.");
      }
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not update.");
    } finally {
      setBusyId(null);
    }
  }

  return (
    <section className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/80 p-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
            Player ideas
          </p>
          <p className="mt-1 text-sm text-[var(--muted)]">
            Suggestions from signed-in players.
            {unread > 0 ? ` ${unread} unread.` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => setShowArchived((v) => !v)}
          >
            {showArchived ? "Hide archived" : "Show archived"}
          </Button>
          <Button type="button" variant="secondary" onClick={() => void load()}>
            Refresh
          </Button>
        </div>
      </div>

      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      {ideas === null ? (
        <p className="animate-pulse text-sm text-[var(--muted)]">Loading…</p>
      ) : ideas.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">No ideas yet.</p>
      ) : (
        <ul className="space-y-3">
          {ideas.map((idea) => (
            <li
              key={idea.id}
              className={`border border-[var(--line)] px-4 py-3 ${
                idea.read ? "bg-transparent" : "bg-[var(--moss)]/5"
              }`}
            >
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <p className="text-sm font-medium text-[var(--moss)]">
                  {idea.username}
                </p>
                <p className="text-xs text-[var(--muted)]">
                  {formatReleasedDate(idea.createdAt)}
                  {idea.archived ? " · archived" : idea.read ? " · read" : " · new"}
                </p>
              </div>
              <p className="mt-2 whitespace-pre-wrap text-sm leading-relaxed text-[var(--ink)]">
                {idea.body}
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {!idea.read ? (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    disabled={busyId === idea.id}
                    onClick={() => void patch(idea.id, { read: true })}
                  >
                    Mark read
                  </Button>
                ) : null}
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  disabled={busyId === idea.id}
                  onClick={() =>
                    void patch(idea.id, {
                      archived: !idea.archived,
                      read: true,
                    })
                  }
                >
                  {idea.archived ? "Unarchive" : "Archive"}
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
