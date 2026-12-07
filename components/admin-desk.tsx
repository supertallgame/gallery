"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AdminChats } from "@/components/admin-chats";
import { AdminIdeas } from "@/components/admin-ideas";
import { AdminModeration } from "@/components/admin-moderation";
import { AdminPlayers } from "@/components/admin-players";
import { ProtectedImage } from "@/components/protected-image";
import { UserAvatar } from "@/components/user-avatar";
import { notifyAdminSession } from "@/lib/admin-session-client";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

type Phase = "checking" | "door" | "desk";

function todayInputValue() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function AdminDesk() {
  const [phase, setPhase] = useState<Phase>("checking");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [sessionUser, setSessionUser] = useState<string | null>(null);
  const [avatarUrl, setAvatarUrl] = useState<string | null>(null);
  const [doorError, setDoorError] = useState<string | null>(null);
  const [doorBusy, setDoorBusy] = useState(false);
  const [images, setImages] = useState<PublicImage[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeToMake, setTimeToMake] = useState("");
  const [visibility, setVisibility] = useState<
    "public" | "unlisted" | "private"
  >("public");
  const [allowDownload, setAllowDownload] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTimeToMake, setEditTimeToMake] = useState("");
  const [editVisibility, setEditVisibility] = useState<
    "public" | "unlisted" | "private"
  >("public");
  const [editAllowDownload, setEditAllowDownload] = useState(false);
  const [editBusy, setEditBusy] = useState(false);
  const [editMsg, setEditMsg] = useState<string | null>(null);

  const loadImages = useCallback(async () => {
    setListError(null);
    try {
      const res = await fetch("/api/images?scope=admin", { cache: "no-store" });
      const data = (await res.json()) as {
        ok?: boolean;
        images?: PublicImage[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load images.");
      }
      setImages(data.images || []);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Could not load images.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/me", { cache: "no-store" });
        const data = (await res.json()) as {
          admin?: boolean;
          username?: string | null;
        };
        if (cancelled) return;
        if (data.admin) {
          const name = data.username || "admin";
          setSessionUser(name);
          notifyAdminSession({ admin: true, username: name });
          setPhase("desk");
          void loadImages();
          void (async () => {
            try {
              const me = await fetch("/api/players/me", {
                cache: "no-store",
                credentials: "same-origin",
              });
              const body = (await me.json()) as { avatarUrl?: string | null };
              setAvatarUrl(body.avatarUrl || null);
            } catch {
              setAvatarUrl(null);
            }
          })();
        } else {
          notifyAdminSession({ admin: false, username: null });
          setPhase("door");
        }
      } catch {
        if (!cancelled) setPhase("door");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadImages]);

  async function onDoorSubmit(e: FormEvent) {
    e.preventDefault();
    setDoorBusy(true);
    setDoorError(null);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          username: username.trim(),
          password,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        username?: string;
      };
      if (!res.ok || !data.ok) {
        setDoorError(data.error || "Username or password did not work.");
        setDoorBusy(false);
        return;
      }
      setPassword("");
      const name = data.username || username.trim();
      setSessionUser(name);
      notifyAdminSession({ admin: true, username: name });
      setPhase("desk");
      void loadImages();
    } catch {
      setDoorError("Could not reach the door. Try again.");
    } finally {
      setDoorBusy(false);
    }
  }

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    if (!file) {
      setUploadMsg("Choose an image first.");
      return;
    }
    setUploadBusy(true);
    setUploadMsg(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("scope", "admin");
      body.set("visibility", visibility);
      body.set("allowDownload", allowDownload ? "true" : "false");
      if (title.trim()) body.set("title", title.trim());
      if (description.trim()) body.set("description", description.trim());
      if (timeToMake.trim()) body.set("timeToMake", timeToMake.trim());
      const res = await fetch("/api/images", { method: "POST", body });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setUploadMsg(data.error || "Upload failed.");
        return;
      }
      setFile(null);
      setTitle("");
      setDescription("");
      setTimeToMake("");
      setVisibility("public");
      setAllowDownload(false);
      setUploadMsg("Hung on the wall.");
      const input = document.getElementById(
        "gallery-file",
      ) as HTMLInputElement | null;
      if (input) input.value = "";
      await loadImages();
    } catch {
      setUploadMsg("Upload failed.");
    } finally {
      setUploadBusy(false);
    }
  }

  async function onDelete(id: string, name: string) {
    const ok = window.confirm(
      `Delete “${name}” from the gallery? This cannot be undone.`,
    );
    if (!ok) return;
    setDeletingId(id);
    setListError(null);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setListError("Could not delete that image.");
        return;
      }
      setImages((prev) => prev.filter((img) => img.id !== id));
      if (editingId === id) {
        setEditingId(null);
        setEditMsg(null);
      }
    } catch {
      setListError("Could not delete that image.");
    } finally {
      setDeletingId(null);
    }
  }

  function startEdit(img: PublicImage) {
    setEditingId(img.id);
    setEditTitle(img.title);
    setEditDescription(img.description);
    setEditTimeToMake(img.timeToMake || "");
    setEditVisibility(img.visibility || "public");
    setEditAllowDownload(Boolean(img.allowDownload));
    setEditMsg(null);
  }

  function cancelEdit() {
    setEditingId(null);
    setEditMsg(null);
    setEditBusy(false);
  }

  async function onSaveEdit(e: FormEvent) {
    e.preventDefault();
    if (!editingId) return;
    if (!editTitle.trim()) {
      setEditMsg("Name is required.");
      return;
    }
    setEditBusy(true);
    setEditMsg(null);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(editingId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle.trim(),
          description: editDescription,
          timeToMake: editTimeToMake,
          visibility: editVisibility,
          allowDownload: editAllowDownload,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        error?: string;
        image?: PublicImage;
      };
      if (!res.ok || !data.ok || !data.image) {
        setEditMsg(data.error || "Could not save changes.");
        return;
      }
      setImages((prev) =>
        prev.map((img) => (img.id === editingId ? data.image! : img)),
      );
      setEditMsg("Saved.");
      setEditingId(null);
    } catch {
      setEditMsg("Could not save changes.");
    } finally {
      setEditBusy(false);
    }
  }

  async function onDownload(id: string, name: string) {
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(id)}/download`, {
        cache: "no-store",
      });
      if (!res.ok) {
        setListError("Could not download the original.");
        return;
      }
      const blob = await res.blob();
      const href = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = href;
      a.download = name || "gallery-original";
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(href);
    } catch {
      setListError("Could not download the original.");
    }
  }

  async function onLogout() {
    await fetch("/api/admin/logout", { method: "POST" });
    notifyAdminSession({ admin: false, username: null });
    setPhase("door");
    setSessionUser(null);
    setImages([]);
  }

  if (phase === "checking") {
    return (
      <p className="animate-pulse text-sm text-[var(--muted)]">Opening desk…</p>
    );
  }

  if (phase === "door") {
    return (
      <div className="mx-auto w-full max-w-md">
        <p className="mb-2 font-[family-name:var(--font-display)] text-3xl tracking-wide text-[var(--ink)]">
          Door
        </p>
        <p className="mb-8 text-sm leading-relaxed text-[var(--muted)]">
          Sign in with your admin username and password. This page is not linked
          from the public gallery.
        </p>
        <form onSubmit={onDoorSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="admin-username">Username</Label>
            <Input
              id="admin-username"
              name="username"
              type="text"
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="Username"
              required
            />
          </div>
          <div className="space-y-2">
            <Label htmlFor="admin-password">Password</Label>
            <Input
              id="admin-password"
              name="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Password"
              required
            />
          </div>
          {doorError ? (
            <p className="text-sm text-[var(--danger)]">{doorError}</p>
          ) : null}
          <Button
            type="submit"
            disabled={doorBusy || !username.trim() || !password}
            className="w-full"
          >
            {doorBusy ? "Checking…" : "Enter"}
          </Button>
        </form>
        <p className="mt-8 text-sm text-[var(--muted)]">
          <Link href="/" className="underline underline-offset-4">
            Back to gallery
          </Link>
        </p>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-10">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="flex items-start gap-4">
          {sessionUser ? (
            <UserAvatar
              username={sessionUser}
              avatarUrl={avatarUrl}
              size="lg"
            />
          ) : null}
          <div>
            <p className="font-[family-name:var(--font-display)] text-3xl tracking-wide text-[var(--ink)]">
              Admin desk
            </p>
            <p className="mt-2 text-sm text-[var(--muted)]">
              Signed in as{" "}
              <span className="text-[var(--ink)]">{sessionUser}</span>. Manage
              admin frames and player accounts.
            </p>
            <p className="mt-1 text-xs text-[var(--muted)]">
              Avatar is shared with your player wall — change it in Settings.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href="/players/settings">Avatar & settings</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/admins">View gallery</Link>
          </Button>
          <Button type="button" variant="secondary" onClick={() => void onLogout()}>
            Sign out
          </Button>
        </div>
      </div>

      <AdminPlayers />

      <AdminChats />

      <AdminIdeas />

      <AdminModeration />

      <form
        onSubmit={onUpload}
        className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/80 p-5"
      >
        <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
          Hang an image
        </p>
        <div className="space-y-2">
          <Label htmlFor="gallery-title">Name</Label>
          <Input
            id="gallery-title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Name on the wall"
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="gallery-description">Description</Label>
          <textarea
            id="gallery-description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Details shown on the frame page"
            rows={4}
            className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="gallery-time">Time to make (optional)</Label>
          <Input
            id="gallery-time"
            name="timeToMake"
            value={timeToMake}
            onChange={(e) => setTimeToMake(e.target.value)}
            placeholder="e.g. 4 hours, 2 days, 1 week"
          />
        </div>
        <div className="space-y-2">
          <Label>Date released</Label>
          <p className="rounded-md border border-[var(--line)] bg-[var(--wash)]/60 px-3 py-2 text-sm text-[var(--muted)]">
            Locked to today ({todayInputValue()}) — set automatically on upload
          </p>
        </div>
        <div className="space-y-2">
          <Label htmlFor="gallery-file">Image file</Label>
          <Input
            id="gallery-file"
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="gallery-visibility">Visibility</Label>
          <select
            id="gallery-visibility"
            name="visibility"
            value={visibility}
            onChange={(e) =>
              setVisibility(
                e.target.value as "public" | "unlisted" | "private",
              )
            }
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="public">Public — on the staff wall</option>
            <option value="unlisted">Link only — hidden from walls</option>
            <option value="private">Private — only you</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="gallery-allow-download">Public download</Label>
          <select
            id="gallery-allow-download"
            name="allowDownload"
            value={allowDownload ? "yes" : "no"}
            onChange={(e) => setAllowDownload(e.target.value === "yes")}
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="no">
              No download — people can only view it on the site
            </option>
            <option value="yes">
              Allow download — clean original, no watermark, saved as the frame
              title
            </option>
          </select>
          <p className="text-xs text-[var(--muted)]">
            Same choices as player frames. On-site preview stays watermarked.
          </p>
        </div>
        {uploadMsg ? (
          <p className="text-sm text-[var(--muted)]">{uploadMsg}</p>
        ) : null}
        <Button type="submit" disabled={uploadBusy}>
          {uploadBusy ? "Uploading…" : "Upload"}
        </Button>
      </form>

      <section className="space-y-4">
        <p className="font-[family-name:var(--font-display)] text-lg tracking-wide">
          On the wall ({images.length})
        </p>
        {listError ? (
          <p className="text-sm text-[var(--danger)]">{listError}</p>
        ) : null}
        {images.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">No images yet.</p>
        ) : (
          <ul className="space-y-3">
            {images.map((img) => (
              <li
                key={img.id}
                className="border border-[var(--line)] bg-[var(--paper)]/60 p-3"
              >
                <div className="flex items-center gap-4">
                  <ProtectedImage
                    src={img.url}
                    alt=""
                    className="h-16 w-16 shrink-0"
                    canvasClassName="h-16 w-16 object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium text-[var(--ink)]">
                      <Link
                        href={`/p/${encodeURIComponent(img.id)}`}
                        className="underline-offset-4 hover:underline"
                      >
                        {img.title}
                      </Link>
                    </p>
                    <p className="text-xs text-[var(--muted)]">
                      Released {formatReleasedDate(img.releasedAt)}
                      {img.timeToMake
                        ? ` · made in ${img.timeToMake}`
                        : ""}
                      {img.visibility === "private"
                        ? " · private"
                        : img.visibility === "unlisted"
                          ? " · link only"
                          : ""}
                      {img.allowDownload
                        ? ` · ${img.downloadCount} download${img.downloadCount === 1 ? "" : "s"}`
                        : " · downloads closed"}
                    </p>
                  </div>
                  <div className="flex shrink-0 flex-col gap-2 sm:flex-row">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => startEdit(img)}
                    >
                      Edit
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => void onDownload(img.id, img.title)}
                    >
                      Download
                    </Button>
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      disabled={deletingId === img.id}
                      onClick={() => void onDelete(img.id, img.title)}
                    >
                      {deletingId === img.id ? "Deleting…" : "Delete"}
                    </Button>
                  </div>
                </div>

                {editingId === img.id ? (
                  <form
                    onSubmit={onSaveEdit}
                    className="mt-4 space-y-3 border-t border-[var(--line)] pt-4"
                  >
                    <div className="space-y-2">
                      <Label htmlFor={`edit-title-${img.id}`}>Name</Label>
                      <Input
                        id={`edit-title-${img.id}`}
                        name="title"
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                        required
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`edit-desc-${img.id}`}>Description</Label>
                      <textarea
                        id={`edit-desc-${img.id}`}
                        name="description"
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        rows={3}
                        className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`edit-time-${img.id}`}>Time to make</Label>
                      <Input
                        id={`edit-time-${img.id}`}
                        name="timeToMake"
                        value={editTimeToMake}
                        onChange={(e) => setEditTimeToMake(e.target.value)}
                        placeholder="optional"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`edit-visibility-${img.id}`}>
                        Visibility
                      </Label>
                      <select
                        id={`edit-visibility-${img.id}`}
                        name="visibility"
                        value={editVisibility}
                        onChange={(e) =>
                          setEditVisibility(
                            e.target.value as
                              | "public"
                              | "unlisted"
                              | "private",
                          )
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="public">Public</option>
                        <option value="unlisted">Link only</option>
                        <option value="private">Private</option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label htmlFor={`edit-download-${img.id}`}>
                        Public download
                      </Label>
                      <select
                        id={`edit-download-${img.id}`}
                        name="allowDownload"
                        value={editAllowDownload ? "yes" : "no"}
                        onChange={(e) =>
                          setEditAllowDownload(e.target.value === "yes")
                        }
                        className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <option value="no">No download</option>
                        <option value="yes">
                          Allow download (clean original)
                        </option>
                      </select>
                    </div>
                    <div className="space-y-2">
                      <Label>Date released</Label>
                      <p className="rounded-md border border-[var(--line)] bg-[var(--wash)]/60 px-3 py-2 text-sm text-[var(--muted)]">
                        Locked · {formatReleasedDate(img.releasedAt)}
                      </p>
                    </div>
                    {editMsg ? (
                      <p className="text-sm text-[var(--muted)]">{editMsg}</p>
                    ) : null}
                    <div className="flex gap-2">
                      <Button type="submit" size="sm" disabled={editBusy}>
                        {editBusy ? "Saving…" : "Save"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={cancelEdit}
                        disabled={editBusy}
                      >
                        Cancel
                      </Button>
                    </div>
                  </form>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
