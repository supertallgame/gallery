"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BookOpen,
  Home,
  Images,
  Menu,
  Shield,
  Sparkles,
  UserRound,
  X,
} from "lucide-react";
import { AnnouncementBanner } from "@/components/announcement-banner";
import { NotificationsMenu } from "@/components/notifications-menu";
import { PlayerChatButton } from "@/components/player-chat-button";
import { SendIdeaButton } from "@/components/send-idea-button";
import { UserAvatar } from "@/components/user-avatar";
import {
  ADMIN_SESSION_EVENT,
  readAdminSessionDetail,
} from "@/lib/admin-session-client";
import {
  EXTRA_NAV,
  GUEST_NAV,
  linkIsActive,
  PLAYER_NAV,
  PRIMARY_NAV,
  type NavLink,
} from "@/lib/nav";
import {
  PLAYER_SESSION_EVENT,
  readPlayerSessionDetail,
} from "@/lib/player-session-client";

function iconFor(href: string) {
  if (href === "/") return Home;
  if (href.startsWith("/featured")) return Sparkles;
  if (href.startsWith("/admins")) return Shield;
  if (href.startsWith("/players/library")) return BookOpen;
  if (href.startsWith("/players/desk") || href.startsWith("/players/settings"))
    return UserRound;
  if (href.startsWith("/players")) return Images;
  if (href.startsWith("/admin")) return Shield;
  return Images;
}

function NavTextLink({
  link,
  active,
  onNavigate,
  className,
}: {
  link: NavLink;
  active: boolean;
  onNavigate?: () => void;
  className?: string;
}) {
  return (
    <Link
      href={link.href}
      onClick={onNavigate}
      className={
        className ||
        `rounded-md px-3 py-2 text-sm tracking-wide transition ${
          active
            ? "bg-[var(--moss)]/12 text-[var(--moss)]"
            : "text-[var(--ink)]/80 hover:bg-[var(--wash)]/70 hover:text-[var(--moss)]"
        }`
      }
      aria-current={active ? "page" : undefined}
    >
      {link.label}
    </Link>
  );
}

export function SiteHeader() {
  const pathname = usePathname();
  const [admin, setAdmin] = useState(false);
  const [player, setPlayer] = useState(false);
  const [playerName, setPlayerName] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);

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
      if (detail) setAdmin(detail.admin);
      void refreshSession();
    };

    const onPlayerSession = (event: Event) => {
      const detail = readPlayerSessionDetail(event);
      if (detail) {
        if (detail.username !== undefined) setPlayerName(detail.username);
        if (detail.avatarUrl !== undefined) setAvatarUrl(detail.avatarUrl);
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

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [menuOpen]);

  const wallHref = playerName
    ? `/u/${encodeURIComponent(playerName)}`
    : "/players";

  const sheetLinks = useMemo(() => {
    const rows: NavLink[] = [
      ...PRIMARY_NAV,
      ...(player
        ? [
            ...PLAYER_NAV,
            {
              href: wallHref,
              label: "My wall",
              match: wallHref,
              player: true as const,
            },
          ]
        : GUEST_NAV),
      ...EXTRA_NAV.filter((l) => (l.admin ? admin : true)),
    ];
    return rows;
  }, [admin, player, wallHref]);

  const phoneTabs = useMemo(() => {
    const tabs: { href: string; label: string; match: string }[] = [
      { href: "/", label: "Home", match: "/" },
      { href: "/players", label: "Walls", match: "/players" },
      { href: "/featured", label: "Featured", match: "/featured" },
    ];
    if (player) {
      tabs.push({
        href: "/players/library",
        label: "Library",
        match: "/players/library",
      });
      tabs.push({
        href: "/players/desk",
        label: "You",
        match: "/players/desk",
      });
    } else {
      tabs.push({
        href: "/players/login",
        label: "Sign in",
        match: "/players/login",
      });
    }
    return tabs;
  }, [player]);

  const padLinks = useMemo(() => {
    const rows: NavLink[] = [
      ...PRIMARY_NAV,
      ...(player ? PLAYER_NAV : GUEST_NAV),
      ...(player
        ? [
            {
              href: wallHref,
              label: "My wall",
              match: wallHref,
              player: true as const,
            },
          ]
        : []),
      ...EXTRA_NAV.filter((l) => (l.admin ? admin : true)),
    ];
    return rows;
  }, [admin, player, wallHref]);

  return (
    <>
      {/* —— Phone top bar —— */}
      <header className="fixed inset-x-0 top-0 z-30 border-b border-[var(--line)]/80 bg-[var(--paper)]/92 backdrop-blur-md pad:hidden">
        <AnnouncementBanner />
        <div
          className="flex items-center justify-between gap-3 px-4"
          style={{
            paddingTop: "max(0.65rem, env(safe-area-inset-top))",
            paddingBottom: "0.65rem",
          }}
        >
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-base tracking-[0.2em] text-[var(--ink)]"
          >
            GALLERY
          </Link>
          <div className="flex items-center gap-2">
            {player ? <PlayerChatButton compact /> : null}
            {player ? <SendIdeaButton compact /> : null}
            {player ? <NotificationsMenu compact /> : null}
            <button
              type="button"
              onClick={() => setMenuOpen(true)}
              className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--ink)]/15 text-[var(--ink)]"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" strokeWidth={1.75} />
            </button>
          </div>
        </div>
      </header>

      {/* —— Phone slide-over menu —— */}
      {menuOpen ? (
        <div className="fixed inset-0 z-50 pad:hidden" role="dialog" aria-modal>
          <button
            type="button"
            className="absolute inset-0 bg-[var(--ink)]/35"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          />
          <div
            className="absolute inset-y-0 right-0 flex w-[min(20rem,88vw)] flex-col border-l border-[var(--line)] bg-[var(--paper)] shadow-xl"
            style={{ paddingTop: "env(safe-area-inset-top)" }}
          >
            <div className="flex items-center justify-between border-b border-[var(--line)] px-4 py-3">
              <p className="font-[family-name:var(--font-display)] text-sm tracking-[0.18em]">
                MENU
              </p>
              <button
                type="button"
                onClick={() => setMenuOpen(false)}
                className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-[var(--ink)]/15"
                aria-label="Close menu"
              >
                <X className="h-5 w-5" strokeWidth={1.75} />
              </button>
            </div>
            {player && playerName ? (
              <div className="flex items-center gap-3 border-b border-[var(--line)] px-4 py-4">
                <UserAvatar
                  key={avatarUrl || "no-avatar"}
                  username={playerName}
                  avatarUrl={avatarUrl}
                  size="md"
                />
                <div>
                  <p className="text-sm font-medium text-[var(--ink)]">
                    {playerName}
                  </p>
                  <p className="text-xs text-[var(--muted)]">Signed in</p>
                </div>
              </div>
            ) : null}
            <nav className="flex-1 overflow-y-auto px-2 py-3">
              <ul className="space-y-1">
                {sheetLinks.map((link) => {
                  const Icon = iconFor(link.href);
                  const active = linkIsActive(pathname, link);
                  return (
                    <li key={`${link.href}-${link.label}`}>
                      <Link
                        href={link.href}
                        onClick={() => setMenuOpen(false)}
                        className={`flex items-center gap-3 rounded-md px-3 py-3 text-base transition ${
                          active
                            ? "bg-[var(--moss)]/12 text-[var(--moss)]"
                            : "text-[var(--ink)] hover:bg-[var(--wash)]/80"
                        }`}
                        aria-current={active ? "page" : undefined}
                      >
                        <Icon className="h-5 w-5 shrink-0" strokeWidth={1.6} />
                        {link.label}
                      </Link>
                    </li>
                  );
                })}
              </ul>
              {player ? (
                <div className="mt-4 space-y-1 border-t border-[var(--line)] px-1 pt-4">
                  <PlayerChatButton block />
                  <SendIdeaButton block />
                </div>
              ) : null}
            </nav>
          </div>
        </div>
      ) : null}

      {/* —— Phone bottom tabs —— */}
      <nav
        className="fixed inset-x-0 bottom-0 z-30 border-t border-[var(--line)] bg-[var(--paper)]/95 backdrop-blur-md pad:hidden"
        style={{ paddingBottom: "env(safe-area-inset-bottom)" }}
        aria-label="Phone navigation"
      >
        <ul
          className={`grid gap-0 px-1 pt-1.5 ${
            phoneTabs.length >= 5 ? "grid-cols-5" : "grid-cols-4"
          }`}
        >
          {phoneTabs.map((tab) => {
            const Icon = iconFor(tab.href);
            const isActive =
              tab.match === "/"
                ? pathname === "/"
                : tab.match === "/players"
                  ? pathname === "/players" || pathname.startsWith("/u/")
                  : pathname === tab.match ||
                    pathname.startsWith(`${tab.match}/`);
            return (
              <li key={tab.href}>
                <Link
                  href={tab.href}
                  className={`flex min-h-[3.25rem] flex-col items-center justify-center gap-0.5 rounded-md px-1 text-[10px] tracking-wide transition ${
                    isActive
                      ? "text-[var(--moss)]"
                      : "text-[var(--muted)] hover:text-[var(--ink)]"
                  }`}
                  aria-current={isActive ? "page" : undefined}
                >
                  <Icon
                    className="h-5 w-5"
                    strokeWidth={isActive ? 2 : 1.6}
                  />
                  <span className="max-w-[4.5rem] truncate">{tab.label}</span>
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>

      {/* —— iPad left rail —— */}
      <aside
        className="fixed inset-y-0 left-0 z-30 hidden w-56 flex-col border-r border-[var(--line)] bg-[var(--paper)]/95 backdrop-blur-md pad:flex desk:hidden"
        aria-label="iPad navigation"
      >
        <div
          className="border-b border-[var(--line)] px-5 py-5"
          style={{ paddingTop: "max(1.25rem, env(safe-area-inset-top))" }}
        >
          <Link
            href="/"
            className="font-[family-name:var(--font-display)] text-lg tracking-[0.18em] text-[var(--ink)]"
          >
            GALLERY
          </Link>
          <p className="mt-2 text-xs leading-relaxed text-[var(--muted)]">
            iPad layout — walls in two columns, nav stays put.
          </p>
        </div>
        <div className="border-b border-[var(--line)] px-3 py-3">
          <AnnouncementBanner nested />
          {player ? (
            <div className="mt-2 space-y-2 px-1">
              <NotificationsMenu />
              <PlayerChatButton block />
              <SendIdeaButton block />
            </div>
          ) : null}
        </div>
        <nav className="flex-1 overflow-y-auto px-2 py-3">
          <ul className="space-y-1">
            {padLinks.map((link) => {
              const Icon = iconFor(link.href);
              const active = linkIsActive(pathname, link);
              return (
                <li key={`${link.href}-${link.label}`}>
                  <Link
                    href={link.href}
                    className={`flex items-center gap-3 rounded-md px-3 py-2.5 text-sm tracking-wide transition ${
                      active
                        ? "bg-[var(--moss)]/12 text-[var(--moss)]"
                        : "text-[var(--ink)]/85 hover:bg-[var(--wash)]/80 hover:text-[var(--moss)]"
                    }`}
                    aria-current={active ? "page" : undefined}
                  >
                    <Icon className="h-4 w-4 shrink-0" strokeWidth={1.7} />
                    {link.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        {player && playerName ? (
          <div className="mt-auto border-t border-[var(--line)] px-4 py-4">
            <Link
              href={`/u/${encodeURIComponent(playerName)}`}
              className="flex items-center gap-3 rounded-md px-1 py-1"
            >
              <UserAvatar
                key={avatarUrl || "no-avatar"}
                username={playerName}
                avatarUrl={avatarUrl}
                size="sm"
              />
              <span className="truncate text-sm text-[var(--ink)]">
                {playerName}
              </span>
            </Link>
          </div>
        ) : null}
      </aside>

      {/* —— Desktop top bar (in flow so page titles never slide under GALLERY) —— */}
      <header className="relative z-20 hidden border-b border-[var(--line)]/70 bg-[var(--paper)]/90 backdrop-blur-md desk:block">
        <AnnouncementBanner />
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-8 py-4">
          <div className="flex min-w-0 items-center gap-5">
            <Link
              href="/"
              className="shrink-0 font-[family-name:var(--font-display)] text-xl tracking-[0.18em] text-[var(--ink)]"
            >
              GALLERY
            </Link>
            <nav className="flex items-center gap-1" aria-label="Primary">
              {PRIMARY_NAV.filter((l) => l.href !== "/").map((link) => (
                <NavTextLink
                  key={link.href}
                  link={link}
                  active={linkIsActive(pathname, link)}
                />
              ))}
            </nav>
          </div>
          <div className="flex shrink-0 items-center justify-end gap-2">
            <Link
              href="/changelog"
              className="rounded-md border border-[var(--ink)]/20 bg-[var(--paper)]/70 px-3 py-1.5 text-sm text-[var(--ink)] backdrop-blur transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
            >
              Changelog
            </Link>
            {player ? (
              <>
                <PlayerChatButton />
                <SendIdeaButton />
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
    </>
  );
}
