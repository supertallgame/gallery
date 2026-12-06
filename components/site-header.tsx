"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { NotificationsMenu } from "@/components/notifications-menu";
import { UserAvatar } from "@/components/user-avatar";
import {
  ADMIN_SESSION_EVENT,
  readAdminSessionDetail,
} from "@/lib/admin-session-client";
import {
  PLAYER_SESSION_EVENT,
  readPlayerSessionDetail,
} from "@/lib/player-session-client";

export function SiteHeader() {
  const pathname = usePathname();
  const [admin, setAdmin] = useState(false);
  const [player, setPlayer] = useState(false);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const showHome = pathname !== "/";

  const refreshSession = useCallback(async () => {
    try {
      const [adminRes, playerRes] = await Promise.all([
        fetch("/api/admin/me", { cache: "no-store", credentials: "same-origin" }),
        fetch("/api/players/me", {
          cache: "no-store",
          credentials: "same-origin",
        }),
      ]);
      const adminData = (await adminRes.json()) as { admin?: boolean };
      const playerData = (await playerRes.json()) as {
        player?: boolean;
        username?: string | null;
        avatarUrl?: string | null;
      };
      setAdmin(Boolean(adminData.admin));
      setPlayer(Boolean(playerData.player));
      setPlayerName(playerData.username || null);
      setAvatarUrl(playerData.avatarUrl || null);
    } catch {
      setAdmin(false);
      setPlayer(false);
      setPlayerName(null);
      setAvatarUrl(null);
    }
  }, []);

  useEffect(() => {
    void refreshSession();

    const onAdminSession = (event: Event) => {
      const detail = readAdminSessionDetail(event);
      if (detail) {
        setAdmin(detail.admin);
      }
      void refreshSession();
    };

    const onPlayerSession = (event: Event) => {
      const detail = readPlayerSessionDetail(event);
      if (detail) {
        if (detail.username !== undefined) {
          setPlayerName(detail.username);
        }
        if (detail.avatarUrl !== undefined) {
          setAvatarUrl(detail.avatarUrl);
        }
      }
      void refreshSession();
    };

    window.addEventListener(ADMIN_SESSION_EVENT, onAdminSession);
    window.addEventListener(PLAYER_SESSION_EVENT, onPlayerSession);
    return () => {
      window.removeEventListener(ADMIN_SESSION_EVENT, onAdminSession);
      window.removeEventListener(PLAYER_SESSION_EVENT, onPlayerSession);
    };
  }, [refreshSession]);

  return (
    <header className="absolute inset-x-0 top-0 z-20">
      <AnnouncementBanner />
      <div className="mx-auto flex max-w-6xl items-center justify-between px-5 py-5 md:px-8">
        <div className="flex items-center gap-4">
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-lg tracking-[0.18em] text-[var(--ink)] md:text-xl"
          >
            GALLERY
          </Link>
          {showHome ? (
            <Link
              href="/"
              className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Home
            </Link>
          ) : null}
        </div>
        <div className="flex flex-wrap items-center justify-end gap-2">
          <Link
            href="/featured"
            className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
          >
            Featured
          </Link>
          <Link
            href="/changelog"
            className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
          >
            Changelog
          </Link>
          {player ? (
            <>
              <NotificationsMenu />
              <Link
                href="/players/library"
                className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
              >
                Library
              </Link>
              {playerName ? (
                <Link
                  href={`/u/${encodeURIComponent(playerName)}`}
                  className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
                >
                  My wall
                </Link>
              ) : null}
              <Link
                href="/players/desk"
                className="inline-flex items-center gap-2 rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
              >
                {playerName ? (
                  <UserAvatar
                    key={avatarUrl || "no-avatar"}
                    username={playerName}
                    avatarUrl={avatarUrl}
                    size="sm"
                  />
                ) : null}
                {playerName || "Desk"}
              </Link>
              <Link
                href="/players/settings"
                className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
              >
                Settings
              </Link>
            </>
          ) : (
            <Link
              href="/players/login"
              className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Player
            </Link>
          )}
          {admin ? (
            <Link
              href="/admin"
              className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Admin
            </Link>
          ) : null}
        </div>
      </div>
    </header>
  );
}
