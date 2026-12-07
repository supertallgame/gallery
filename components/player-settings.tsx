"use client";

import Link from "next/link";
import {
  FormEvent,
  MouseEvent,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { UserAvatar } from "@/components/user-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { notifyPlayerSession } from "@/lib/player-session-client";

export function PlayerSettings() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState("");
  const [nextUsername, setNextUsername] = useState("");
  const [savedAvatarUrl, setSavedAvatarUrl] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);
  const [fileInputKey, setFileInputKey] = useState(0);
  const [msg, setMsg] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [avatarBusy, setAvatarBusy] = useState(false);
  const [leaveHref, setLeaveHref] = useState<string | null>(null);
  const dirtyRef = useRef(false);

  const usernameDirty =
    nextUsername.trim().length > 0 &&
    nextUsername.trim() !== username.trim();
  const avatarDirty = Boolean(avatarFile);
  const dirty = usernameDirty || avatarDirty;
  dirtyRef.current = dirty;

  const displayAvatarUrl = previewUrl || savedAvatarUrl;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/players/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await res.json()) as {
          player?: boolean;
          username?: string | null;
          avatarUrl?: string | null;
        };
        if (cancelled) return;
        if (!data.player || !data.username) {
          router.replace("/players/login");
          return;
        }
        setUsername(data.username);
        setNextUsername(data.username);
        setSavedAvatarUrl(data.avatarUrl || null);
        setChecking(false);
      } catch {
        if (!cancelled) router.replace("/players/login");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  useEffect(() => {
    if (!avatarFile) {
      setPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile]);

  useEffect(() => {
    function onBeforeUnload(e: BeforeUnloadEvent) {
      if (!dirtyRef.current) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, []);

  function onNavClick(e: MouseEvent<HTMLAnchorElement>, href: string) {
    if (!dirty) return;
    e.preventDefault();
    setLeaveHref(href);
  }

  useEffect(() => {
    function onDocClick(e: MouseEvent | Event) {
      if (!dirtyRef.current) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest?.("a[href]") as HTMLAnchorElement | null;
      if (!anchor) return;
      const href = anchor.getAttribute("href");
      if (!href || href.startsWith("#") || href.startsWith("mailto:")) return;
      if (anchor.target === "_blank") return;
      // Same-origin app links only
      try {
        const url = new URL(href, window.location.origin);
        if (url.origin !== window.location.origin) return;
        if (url.pathname === "/players/settings") return;
      } catch {
        return;
      }
      e.preventDefault();
      e.stopPropagation();
      setLeaveHref(href);
    }
    document.addEventListener("click", onDocClick, true);
    return () => document.removeEventListener("click", onDocClick, true);
  }, []);

  const leaveSummary = useMemo(() => {
    const parts: string[] = [];
    if (avatarDirty) parts.push("avatar");
    if (usernameDirty) parts.push("username");
    return parts.join(" and ");
  }, [avatarDirty, usernameDirty]);

  async function saveUsername(): Promise<{
    ok: boolean;
    username?: string;
    avatarUrl?: string | null;
  }> {
    const res = await fetch("/api/players/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username: nextUsername.trim() }),
    });
    const data = (await res.json()) as {
      ok?: boolean;
      error?: string;
      username?: string;
    };
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not update username.");
      return { ok: false };
    }
    const next = data.username || nextUsername.trim();
    setUsername(next);
    setNextUsername(next);
    notifyPlayerSession({
      username: next,
      avatarUrl: savedAvatarUrl,
    });
    setMsg(
      "Username updated. New watermarks apply on your frames; share your new wall link.",
    );
    return { ok: true, username: next, avatarUrl: savedAvatarUrl };
  }

  async function saveAvatar(file: File): Promise<{
    ok: boolean;
    avatarUrl?: string | null;
  }> {
    const form = new FormData();
    form.set("file", file);
    const res = await fetch("/api/players/avatar", {
      method: "POST",
      body: form,
      credentials: "same-origin",
    });
    const data = (await res.json()) as {
      ok?: boolean;
      avatarUrl?: string | null;
      error?: string;
    };
    if (!res.ok || !data.ok) {
      setError(data.error || "Could not save avatar.");
      return { ok: false };
    }
    const nextAvatar = data.avatarUrl || null;
    setSavedAvatarUrl(nextAvatar);
    setAvatarFile(null);
    setFileInputKey((k) => k + 1);
    notifyPlayerSession({ username, avatarUrl: nextAvatar });
    setMsg(
      "Avatar saved. The same image shows on the player wall and for your admin account.",
    );
    return { ok: true, avatarUrl: nextAvatar };
  }

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setMsg(null);
    try {
      await saveUsername();
    } catch {
      setError("Could not update username.");
    } finally {
      setBusy(false);
    }
  }

  async function onSaveAvatar(e: FormEvent) {
    e.preventDefault();
    if (!avatarFile) {
      setError("Choose an image first.");
      return;
    }
    setAvatarBusy(true);
    setError(null);
    setMsg(null);
    try {
      await saveAvatar(avatarFile);
    } catch {
      setError("Could not save avatar.");
    } finally {
      setAvatarBusy(false);
    }
  }

  async function saveFromLeaveDialog() {
    const href = leaveHref;
    const file = avatarFile;
    const needAvatar = Boolean(file);
    const needUsername =
      nextUsername.trim().length > 0 &&
      nextUsername.trim() !== username.trim();

    if (!needAvatar && !needUsername) {
      setLeaveHref(null);
      if (href) router.push(href);
      return;
    }

    setError(null);
    setMsg(null);
    setAvatarBusy(needAvatar);
    setBusy(needUsername);
    try {
      let currentName = username;
      let currentAvatar = savedAvatarUrl;

      if (needAvatar && file) {
        const avatarResult = await saveAvatar(file);
        if (!avatarResult.ok) {
          setLeaveHref(null);
          return;
        }
        currentAvatar = avatarResult.avatarUrl ?? null;
      }

      if (needUsername) {
        const usernameResult = await saveUsername();
        if (!usernameResult.ok) {
          setLeaveHref(null);
          return;
        }
        currentName = usernameResult.username || currentName;
        notifyPlayerSession({
          username: currentName,
          avatarUrl: currentAvatar,
        });
      }

      setLeaveHref(null);
      if (href) router.push(href);
    } catch {
      setError("Could not save your changes.");
      setLeaveHref(null);
    } finally {
      setAvatarBusy(false);
      setBusy(false);
    }
  }

  async function onClearAvatar() {
    setAvatarBusy(true);
    setError(null);
    setMsg(null);
    try {
      const res = await fetch("/api/players/avatar", {
        method: "DELETE",
        credentials: "same-origin",
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setError(data.error || "Could not remove avatar.");
        setAvatarBusy(false);
        return;
      }
      setSavedAvatarUrl(null);
      setAvatarFile(null);
      setFileInputKey((k) => k + 1);
      notifyPlayerSession({ username, avatarUrl: null });
      setMsg("Avatar removed.");
    } catch {
      setError("Could not remove avatar.");
    } finally {
      setAvatarBusy(false);
    }
  }

  function discardAndLeave() {
    const href = leaveHref;
    setLeaveHref(null);
    setAvatarFile(null);
    setFileInputKey((k) => k + 1);
    setNextUsername(username);
    if (href) router.push(href);
  }

  if (checking) {
    return (
      <p className="animate-pulse text-sm text-[var(--muted)]">Loading…</p>
    );
  }

  return (
    <div className="mx-auto w-full max-w-md space-y-10">
      <section className="space-y-4">
        <div className="flex items-center gap-4">
          <UserAvatar
            username={username}
            avatarUrl={displayAvatarUrl}
            size="lg"
          />
          <div>
            <p className="text-sm text-[var(--muted)]">Signed in as</p>
            <p className="font-[family-name:var(--font-display)] text-xl tracking-wide text-[var(--ink)]">
              {username}
            </p>
            {avatarDirty ? (
              <p className="mt-1 text-xs text-[var(--moss)]">
                Preview — click Save avatar to keep it.
              </p>
            ) : null}
          </div>
        </div>
        <form onSubmit={(e) => void onSaveAvatar(e)} className="space-y-3">
          <div className="space-y-2">
            <Label htmlFor="avatar-file">Avatar image</Label>
            <Input
              key={fileInputKey}
              id="avatar-file"
              name="avatar"
              type="file"
              accept="image/jpeg,image/png,image/webp,image/gif"
              onChange={(e) => {
                setMsg(null);
                setError(null);
                setAvatarFile(e.target.files?.[0] || null);
              }}
            />
            <p className="text-xs text-[var(--muted)]">
              Square crop, up to 4 MB. Admins and players share one avatar for
              the same username — change it here once for both galleries.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button type="submit" disabled={avatarBusy || !avatarFile}>
              {avatarBusy ? "Saving…" : "Save avatar"}
            </Button>
            {avatarDirty ? (
              <Button
                type="button"
                variant="secondary"
                disabled={avatarBusy}
                onClick={() => {
                  setAvatarFile(null);
                  setFileInputKey((k) => k + 1);
                  setMsg(null);
                }}
              >
                Discard preview
              </Button>
            ) : null}
            {savedAvatarUrl && !avatarDirty ? (
              <Button
                type="button"
                variant="secondary"
                disabled={avatarBusy}
                onClick={() => void onClearAvatar()}
              >
                Remove avatar
              </Button>
            ) : null}
          </div>
        </form>
      </section>

      <form onSubmit={(e) => void onSubmit(e)} className="space-y-4">
        <div className="space-y-2">
          <Label htmlFor="new-username">Username</Label>
          <Input
            id="new-username"
            name="username"
            value={nextUsername}
            onChange={(e) => {
              setMsg(null);
              setNextUsername(e.target.value);
            }}
            required
            minLength={3}
            maxLength={32}
            autoComplete="username"
          />
          <p className="text-xs text-[var(--muted)]">
            Must be unique. Your watermark and public wall link use this name.
          </p>
        </div>
        {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}
        {msg ? <p className="mt-0 text-sm text-[var(--moss)]">{msg}</p> : null}
        {usernameDirty ? (
          <p className="text-xs text-[var(--moss)]">
            Username not saved yet.
          </p>
        ) : null}
        <Button type="submit" disabled={busy || !usernameDirty}>
          {busy ? "Saving…" : "Save username"}
        </Button>
      </form>

      <p className="text-sm text-[var(--muted)]">
        <Link
          href="/players/desk"
          className="underline underline-offset-4"
          onClick={(e) => onNavClick(e, "/players/desk")}
        >
          Back to desk
        </Link>
        {" · "}
        <Link
          href="/admin"
          className="underline underline-offset-4"
          onClick={(e) => onNavClick(e, "/admin")}
        >
          Admin desk
        </Link>
        {" · "}
        <Link
          href={`/u/${encodeURIComponent(username)}`}
          className="underline underline-offset-4"
          onClick={(e) =>
            onNavClick(e, `/u/${encodeURIComponent(username)}`)
          }
        >
          Public wall
        </Link>
      </p>

      {leaveHref ? (
        <div
          className="fixed inset-0 z-[80] flex items-center justify-center bg-[var(--ink)]/45 px-5"
          role="dialog"
          aria-modal="true"
          aria-labelledby="unsaved-title"
        >
          <div className="w-full max-w-md border border-[var(--line)] bg-[var(--paper)] p-6 shadow-lg">
            <h2
              id="unsaved-title"
              className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]"
            >
              Save your changes?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[var(--muted)]">
              You have unsaved {leaveSummary || "changes"}. Save them before
              you leave, or discard and continue.
            </p>
            <div className="mt-6 flex flex-wrap gap-2">
              <Button
                type="button"
                disabled={busy || avatarBusy}
                onClick={() => void saveFromLeaveDialog()}
              >
                {busy || avatarBusy ? "Saving…" : "Save"}
              </Button>
              <Button
                type="button"
                variant="secondary"
                disabled={busy || avatarBusy}
                onClick={() => discardAndLeave()}
              >
                Leave without saving
              </Button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
