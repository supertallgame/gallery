"use client";

import { useCallback, useEffect, useState } from "react";

type Announcement = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
};

const HIDE_KEY = "gallery:hide-announcement:";

export function AnnouncementBanner() {
  const [announcement, setAnnouncement] = useState<Announcement | null>(null);
  const [hidden, setHidden] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/announcement", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        announcement?: Announcement | null;
      };
      if (!res.ok || !data.ok) return;
      const next = data.announcement || null;
      setAnnouncement(next);
      if (!next) {
        setHidden(true);
        return;
      }
      try {
        setHidden(localStorage.getItem(HIDE_KEY + next.id) === "1");
      } catch {
        setHidden(false);
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    void load();
    const id = window.setInterval(() => void load(), 30000);
    return () => window.clearInterval(id);
  }, [load]);

  function hide() {
    if (!announcement) return;
    try {
      localStorage.setItem(HIDE_KEY + announcement.id, "1");
    } catch {
      /* ignore */
    }
    setHidden(true);
  }

  if (!announcement || hidden) return null;

  return (
    <div className="border-b border-[var(--moss-deep)] bg-[var(--moss)] text-[var(--paper)]">
      <div className="mx-auto flex max-w-6xl items-start gap-4 px-5 py-2.5 md:px-8">
        <p className="min-w-0 flex-1 text-sm leading-relaxed">
          <span className="mr-2 text-[10px] uppercase tracking-[0.16em] text-[var(--paper)]/70">
            Announcement
          </span>
          {announcement.message}
        </p>
        <button
          type="button"
          onClick={hide}
          className="shrink-0 text-xs uppercase tracking-[0.14em] text-[var(--paper)]/80 underline-offset-4 hover:text-[var(--paper)] hover:underline"
        >
          Hide
        </button>
      </div>
    </div>
  );
}
