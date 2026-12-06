"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { formatNotificationWhen } from "@/lib/dates";

type Note = {
  id: string;
  type: string;
  creatorUsername: string;
  imageId: string;
  imageTitle: string;
  commentId?: string;
  detail?: string;
  href?: string;
  createdAt: string;
  read: boolean;
};

const POLL_MS = 8000;

function noteHref(n: Note): string {
  if (n.href) return n.href;
  if (n.type === "featured_all_time" || n.type === "featured_this_week") {
    return "/featured";
  }
  if (n.type === "admin_account_private" && n.creatorUsername) {
    // Prefer the recipient wall via stored href; fallback home
    return "/";
  }
  if (!n.imageId) return "/";
  const base = `/p/${encodeURIComponent(n.imageId)}`;
  if (n.type === "comment_reply" && n.commentId) {
    return `${base}?comment=${encodeURIComponent(n.commentId)}`;
  }
  return base;
}

function noteCopy(n: Note) {
  if (n.type === "comment_reply") {
    return (
      <>
        <span className="font-medium text-[var(--moss)]">
          {n.creatorUsername}
        </span>{" "}
        replied to your comment on{" "}
        <span className="font-[family-name:var(--font-display)] tracking-wide">
          {n.imageTitle}
        </span>
      </>
    );
  }
  if (n.type === "admin_force_private") {
    return (
      <>
        Staff took down{" "}
        <span className="font-[family-name:var(--font-display)] tracking-wide">
          {n.imageTitle}
        </span>
        {n.detail ? ` (${n.detail})` : ""}.
      </>
    );
  }
  if (n.type === "admin_account_private") {
    return (
      <>
        Staff hid your public wall
        {n.detail ? ` until ${n.detail}` : ""}.
      </>
    );
  }
  if (n.type === "featured_all_time") {
    return (
      <>
        Your frame{" "}
        <span className="font-[family-name:var(--font-display)] tracking-wide">
          {n.imageTitle}
        </span>{" "}
        is on Featured as the admin favorite of all time.
      </>
    );
  }
  if (n.type === "featured_this_week") {
    return (
      <>
        Your frame{" "}
        <span className="font-[family-name:var(--font-display)] tracking-wide">
          {n.imageTitle}
        </span>{" "}
        is on Featured as this week&apos;s admin favorite.
      </>
    );
  }
  return (
    <>
      <span className="font-medium text-[var(--moss)]">
        {n.creatorUsername}
      </span>{" "}
      hung{" "}
      <span className="font-[family-name:var(--font-display)] tracking-wide">
        {n.imageTitle}
      </span>
    </>
  );
}

export function NotificationsMenu() {
  const [open, setOpen] = useState(false);
  const [unread, setUnread] = useState(0);
  const [notes, setNotes] = useState<Note[]>([]);
  const [signedIn, setSignedIn] = useState(false);
  const rootRef = useRef<HTMLDivElement | null>(null);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/players/notifications", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        signedIn?: boolean;
        unread?: number;
        notifications?: Note[];
      };
      if (!res.ok || !data.ok) return;
      setSignedIn(Boolean(data.signedIn));
      setUnread(data.unread || 0);
      setNotes(data.notifications || []);
    } catch {
      /* ignore poll errors */
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  useEffect(() => {
    if (!open) return;
    function onDoc(e: MouseEvent) {
      if (!rootRef.current?.contains(e.target as Node)) setOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [open]);

  async function markAllRead() {
    try {
      await fetch("/api/players/notifications", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ all: true }),
      });
      setUnread(0);
      setNotes((prev) => prev.map((n) => ({ ...n, read: true })));
    } catch {
      /* ignore */
    }
  }

  async function openPanel() {
    setOpen((v) => !v);
    if (!open) {
      await load();
      if (unread > 0) await markAllRead();
    }
  }

  if (!signedIn) return null;

  return (
    <div className="relative" ref={rootRef}>
      <button
        type="button"
        onClick={() => void openPanel()}
        aria-expanded={open}
        aria-label={
          unread > 0
            ? `Notifications, ${unread} unread`
            : "Notifications"
        }
        className="relative rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
      >
        Alerts
        {unread > 0 ? (
          <span className="ml-1.5 inline-flex min-w-[1.1rem] items-center justify-center rounded-sm bg-[var(--moss)] px-1 text-[10px] font-medium text-[var(--paper)]">
            {unread > 99 ? "99+" : unread}
          </span>
        ) : null}
      </button>

      {open ? (
        <div className="absolute right-0 z-40 mt-2 w-[min(22rem,calc(100vw-2rem))] border border-[var(--line)] bg-[var(--paper)] shadow-lg">
          <div className="flex items-center justify-between border-b border-[var(--line)] px-3 py-2">
            <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">
              Notifications
            </p>
            {notes.some((n) => !n.read) ? (
              <button
                type="button"
                onClick={() => void markAllRead()}
                className="text-xs text-[var(--moss)] underline-offset-4 hover:underline"
              >
                Mark all read
              </button>
            ) : null}
          </div>
          {notes.length === 0 ? (
            <p className="px-3 py-4 text-sm text-[var(--muted)]">
              No notifications yet. Subscribe to a wall, get replies, Featured
              picks, or staff notices here.
            </p>
          ) : (
            <ul className="max-h-80 overflow-y-auto">
              {notes.map((n) => (
                <li
                  key={n.id}
                  className={`border-b border-[var(--line)] last:border-b-0 ${
                    n.read ? "bg-transparent" : "bg-[var(--moss)]/5"
                  }`}
                >
                  <Link
                    href={noteHref(n)}
                    onClick={() => setOpen(false)}
                    className="block px-3 py-3 transition hover:bg-[var(--wash)]/60"
                  >
                    <p className="text-sm text-[var(--ink)]">{noteCopy(n)}</p>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      {formatNotificationWhen(n.createdAt)}
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </div>
  );
}
