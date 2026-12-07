"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { ChevronDown, ChevronUp, Megaphone } from "lucide-react";

type Announcement = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
};

const HIDE_KEY = "gallery:hide-announcement:";

type Snapshot = {
  announcement: Announcement | null;
  hidden: boolean;
  loaded: boolean;
};

let snapshot: Snapshot = {
  announcement: null,
  hidden: false,
  loaded: false,
};

const listeners = new Set<() => void>();
let inFlight: Promise<void> | null = null;

function emit() {
  for (const listener of listeners) listener();
}

function setSnapshot(next: Snapshot) {
  if (
    snapshot.announcement?.id === next.announcement?.id &&
    snapshot.announcement?.message === next.announcement?.message &&
    snapshot.hidden === next.hidden &&
    snapshot.loaded === next.loaded
  ) {
    return;
  }
  snapshot = next;
  emit();
}

function readHidden(id: string): boolean {
  try {
    return localStorage.getItem(HIDE_KEY + id) === "1";
  } catch {
    return false;
  }
}

function writeHidden(id: string, value: boolean) {
  try {
    if (value) localStorage.setItem(HIDE_KEY + id, "1");
    else localStorage.removeItem(HIDE_KEY + id);
  } catch {
    /* ignore */
  }
}

async function refreshAnnouncement(force = false) {
  if (inFlight && !force) return inFlight;
  inFlight = (async () => {
    try {
      const res = await fetch("/api/announcement", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        announcement?: Announcement | null;
      };
      if (!res.ok || !data.ok) {
        setSnapshot({ ...snapshot, loaded: true });
        return;
      }
      const next = data.announcement || null;
      if (!next) {
        setSnapshot({ announcement: null, hidden: false, loaded: true });
        return;
      }
      setSnapshot({
        announcement: next,
        hidden: readHidden(next.id),
        loaded: true,
      });
    } catch {
      setSnapshot({ ...snapshot, loaded: true });
    } finally {
      inFlight = null;
    }
  })();
  return inFlight;
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getServerSnapshot(): Snapshot {
  return { announcement: null, hidden: false, loaded: false };
}

function hideAnnouncement() {
  const current = snapshot.announcement;
  if (!current) return;
  writeHidden(current.id, true);
  setSnapshot({ ...snapshot, hidden: true });
}

function showAnnouncement() {
  const current = snapshot.announcement;
  if (!current) return;
  writeHidden(current.id, false);
  setSnapshot({ ...snapshot, hidden: false });
}

export function AnnouncementBanner({
  nested = false,
}: {
  /** Compact padding when shown inside the iPad rail. */
  nested?: boolean;
}) {
  const { announcement, hidden, loaded } = useSyncExternalStore(
    subscribe,
    () => snapshot,
    getServerSnapshot,
  );

  const load = useCallback(() => {
    void refreshAnnouncement();
  }, []);

  useEffect(() => {
    void refreshAnnouncement();
    const id = window.setInterval(() => void refreshAnnouncement(true), 30000);
    const onFocus = () => void refreshAnnouncement(true);
    window.addEventListener("focus", onFocus);
    return () => {
      window.clearInterval(id);
      window.removeEventListener("focus", onFocus);
    };
  }, [load]);

  if (!loaded || !announcement) return null;

  if (hidden) {
    return (
      <div
        className={
          nested
            ? "rounded-md border border-[var(--line)] bg-[var(--wash)]/70 px-2.5 py-2"
            : "border-b border-[var(--line)] bg-[var(--wash)]/80 text-[var(--ink)]"
        }
      >
        <div
          className={
            nested
              ? "flex items-center gap-2"
              : "mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-2 pad:px-5 desk:px-8"
          }
        >
          <p
            className={`flex min-w-0 items-center gap-2 text-[var(--muted)] ${
              nested ? "text-xs" : "text-sm"
            }`}
          >
            <Megaphone
              className={nested ? "h-3.5 w-3.5 shrink-0" : "h-4 w-4 shrink-0"}
              strokeWidth={1.75}
              aria-hidden
            />
            <span className="truncate">Announcement hidden</span>
          </p>
          <button
            type="button"
            onClick={showAnnouncement}
            className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--ink)]/15 bg-[var(--paper)]/80 font-medium text-[var(--moss)] transition hover:border-[var(--moss)]/40 hover:bg-[var(--paper)] ${
              nested ? "px-2 py-1 text-[11px]" : "px-2.5 py-1 text-xs"
            }`}
          >
            Show
            <ChevronDown className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className={
        nested
          ? "overflow-hidden rounded-md border border-[var(--moss-deep)]/25 bg-[linear-gradient(135deg,var(--moss)_0%,var(--moss-deep)_100%)] text-[var(--paper)] shadow-sm"
          : "border-b border-[var(--moss-deep)]/40 bg-[linear-gradient(90deg,var(--moss)_0%,#356a4f_55%,var(--moss-deep)_100%)] text-[var(--paper)] shadow-[0_1px_0_rgba(255,255,255,0.08)_inset]"
      }
      role="status"
    >
      <div
        className={
          nested
            ? "flex items-start gap-2.5 px-3 py-2.5"
            : "mx-auto flex max-w-6xl items-start gap-3 px-4 py-3 pad:px-5 desk:items-center desk:px-8"
        }
      >
        <span
          className={`mt-0.5 flex shrink-0 items-center justify-center rounded-full bg-[var(--paper)]/15 ${
            nested ? "h-7 w-7" : "h-8 w-8"
          }`}
          aria-hidden
        >
          <Megaphone
            className={nested ? "h-3.5 w-3.5" : "h-4 w-4"}
            strokeWidth={1.8}
          />
        </span>
        <div className="min-w-0 flex-1">
          <p
            className={`font-medium uppercase tracking-[0.16em] text-[var(--paper)]/70 ${
              nested ? "text-[10px]" : "text-[11px]"
            }`}
          >
            Announcement
          </p>
          <p
            className={`mt-0.5 leading-relaxed text-[var(--paper)] ${
              nested ? "text-xs" : "text-sm desk:text-[0.95rem]"
            }`}
          >
            {announcement.message}
          </p>
        </div>
        <button
          type="button"
          onClick={hideAnnouncement}
          className={`inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--paper)]/25 bg-[var(--paper)]/10 font-medium text-[var(--paper)]/90 transition hover:bg-[var(--paper)]/18 hover:text-[var(--paper)] ${
            nested ? "px-2 py-1 text-[11px]" : "px-2.5 py-1.5 text-xs"
          }`}
          aria-label="Hide announcement"
        >
          Hide
          <ChevronUp className="h-3.5 w-3.5" strokeWidth={2} aria-hidden />
        </button>
      </div>
    </div>
  );
}
