"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import {
  ADMIN_SESSION_EVENT,
  isDevToolsOwner,
  readAdminSessionDetail,
} from "@/lib/admin-session-client";

/**
 * Client-side deterrent: blocks common DevTools shortcuts / context menu
 * for visitors who are not a remembered admin. Supertallgamer (and any
 * remembered admin) stays unrestricted — including F12.
 */
export function DevToolsGuard() {
  const [admin, setAdmin] = useState<boolean | null>(null);
  const [username, setUsername] = useState<string | null>(null);
  const [blocked, setBlocked] = useState(false);

  const applySession = useCallback((nextAdmin: boolean, nextUser: string | null) => {
    setAdmin(nextAdmin);
    setUsername(nextUser);
    if (nextAdmin || isDevToolsOwner(nextUser)) {
      setBlocked(false);
    }
  }, []);

  const refreshSession = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/me", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        admin?: boolean;
        username?: string | null;
      };
      applySession(Boolean(data.admin), data.username || null);
    } catch {
      applySession(false, null);
    }
  }, [applySession]);

  useEffect(() => {
    void refreshSession();

    const onSession = (event: Event) => {
      const detail = readAdminSessionDetail(event);
      if (detail) {
        applySession(detail.admin, detail.username);
        return;
      }
      void refreshSession();
    };

    const onFocus = () => {
      void refreshSession();
    };

    window.addEventListener(ADMIN_SESSION_EVENT, onSession);
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onFocus);

    return () => {
      window.removeEventListener(ADMIN_SESSION_EVENT, onSession);
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onFocus);
    };
  }, [applySession, refreshSession]);

  const unlocked = admin === true || isDevToolsOwner(username);

  useEffect(() => {
    // Wait until we know the visitor is not admin / owner before locking.
    if (admin === null || unlocked) return;

    const isBlockedCombo = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const ctrl = e.ctrlKey || e.metaKey;
      if (key === "f12") return true;
      if (ctrl && e.shiftKey && ["i", "j", "c", "k"].includes(key)) return true;
      if (ctrl && ["u", "s"].includes(key)) return true;
      return false;
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (isBlockedCombo(e)) {
        e.preventDefault();
        e.stopPropagation();
        setBlocked(true);
      }
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
    };

    const onSelectStart = (e: Event) => {
      const t = e.target as HTMLElement | null;
      if (t?.closest("input, textarea, [contenteditable='true']")) return;
      e.preventDefault();
    };

    // Only treat a large docked-devtools gap as open tools (avoids mobile false positives)
    const detectOpen = () => {
      const threshold = 220;
      const widthGap = window.outerWidth - window.innerWidth > threshold;
      const heightGap = window.outerHeight - window.innerHeight > threshold;
      if (widthGap || heightGap) {
        setBlocked(true);
      }
    };

    const trap = window.setInterval(() => {
      const start = performance.now();
      debugger;
      if (performance.now() - start > 100) {
        setBlocked(true);
      }
    }, 2000);

    document.addEventListener("keydown", onKeyDown, true);
    document.addEventListener("contextmenu", onContextMenu, true);
    document.addEventListener("selectstart", onSelectStart, true);
    window.addEventListener("resize", detectOpen);

    return () => {
      window.clearInterval(trap);
      document.removeEventListener("keydown", onKeyDown, true);
      document.removeEventListener("contextmenu", onContextMenu, true);
      document.removeEventListener("selectstart", onSelectStart, true);
      window.removeEventListener("resize", detectOpen);
    };
  }, [admin, unlocked]);

  useEffect(() => {
    if (!blocked || unlocked) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [blocked, unlocked]);

  function goHome() {
    setBlocked(false);
    window.location.assign("/");
  }

  if (unlocked || !blocked) return null;

  return (
    <div
      className="fixed inset-0 z-[99999] flex flex-col items-center justify-center gap-8 bg-[var(--ink)] text-[var(--paper)]"
      role="alert"
    >
      <p className="max-w-sm px-6 text-center font-[family-name:var(--font-display)] text-xl tracking-wide">
        This view is closed.
      </p>
      <button
        type="button"
        onClick={goHome}
        className="border border-[var(--paper)]/40 px-5 py-2.5 text-sm tracking-wide text-[var(--paper)] transition hover:border-[var(--paper)] hover:bg-[var(--paper)]/10"
      >
        Home
      </button>
      <Link
        href="/"
        className="text-xs text-[var(--paper)]/60 underline underline-offset-4"
        onClick={() => setBlocked(false)}
      >
        Back to gallery
      </Link>
    </div>
  );
}
