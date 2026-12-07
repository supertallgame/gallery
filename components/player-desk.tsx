"use client";

import Link from "next/link";
import { FormEvent, useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { PlayerAnnouncePanel } from "@/components/player-announce-panel";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProtectedImage } from "@/components/protected-image";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

type PlayerWarning = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
};

export function PlayerDesk() {
  const router = useRouter();
  const [checking, setChecking] = useState(true);
  const [username, setUsername] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<PlayerWarning[]>([]);
  const [images, setImages] = useState<PublicImage[]>([]);
  const [listError, setListError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [timeToMake, setTimeToMake] = useState("");
  const [allowDownload, setAllowDownload] = useState(false);
  const [visibility, setVisibility] = useState<"public" | "unlisted" | "private">(
    "public",
  );
  const [file, setFile] = useState<File | null>(null);
  const [uploadBusy, setUploadBusy] = useState(false);
  const [uploadMsg, setUploadMsg] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTimeToMake, setEditTimeToMake] = useState("");
  const [editAllowDownload, setEditAllowDownload] = useState(false);
  const [editVisibility, setEditVisibility] = useState<
    "public" | "unlisted" | "private"
  >("public");
  const [editBusy, setEditBusy] = useState(false);
  const [deletingId, setDeletingId] = useState<string | null>(null);

  const loadImages = useCallback(async (owner: string) => {
    setListError(null);
    try {
      const res = await fetch(
        `/api/images?scope=player&owner=${encodeURIComponent(owner)}`,
        { cache: "no-store" },
      );
      const data = (await res.json()) as {
        ok?: boolean;
        images?: PublicImage[];
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load your frames.");
      }
      setImages(data.images || []);
    } catch (e) {
      setListError(e instanceof Error ? e.message : "Could not load your frames.");
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/players/me", { cache: "no-store" });
        const data = (await res.json()) as {
          player?: boolean;
          username?: string | null;
          warnings?: PlayerWarning[];
        };
        if (cancelled) return;
        if (!data.player || !data.username) {
          router.replace("/players/login");
          return;
        }
        setUsername(data.username);
        setWarnings(Array.isArray(data.warnings) ? data.warnings : []);
        setChecking(false);
        void loadImages(data.username);
      } catch {
        if (!cancelled) router.replace("/players/login");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [loadImages, router]);

  async function onUpload(e: FormEvent) {
    e.preventDefault();
    if (!file || !username) return;
    setUploadBusy(true);
    setUploadMsg(null);
    try {
      const form = new FormData();
      form.set("file", file);
      form.set("title", title.trim());
      form.set("description", description.trim());
      form.set("timeToMake", timeToMake.trim());
      form.set("allowDownload", allowDownload ? "true" : "false");
      form.set("visibility", visibility);
      form.set("scope", "player");
      const res = await fetch("/api/images", { method: "POST", body: form });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setUploadMsg(data.error || "Upload failed.");
        setUploadBusy(false);
        return;
      }
      setTitle("");
      setDescription("");
      setTimeToMake("");
      setAllowDownload(false);
      setVisibility("public");
      setFile(null);
      setUploadMsg(
        visibility === "private"
          ? "Saved as private (only you can see it)."
          : visibility === "unlisted"
            ? "Hung as link-only (not on public walls)."
            : "Hung on your wall.",
      );
      void loadImages(username);
    } catch {
      setUploadMsg("Upload failed.");
    } finally {
      setUploadBusy(false);
    }
  }

  async function onSaveEdit(id: string) {
    setEditBusy(true);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          timeToMake: editTimeToMake,
          allowDownload: editAllowDownload,
          visibility: editVisibility,
        }),
      });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) {
        setListError(data.error || "Could not save.");
        setEditBusy(false);
        return;
      }
      setEditingId(null);
      if (username) void loadImages(username);
    } catch {
      setListError("Could not save.");
    } finally {
      setEditBusy(false);
    }
  }

  async function onDelete(img: PublicImage) {
    const ok = window.confirm(`Delete “${img.title}”? This cannot be undone.`);
    if (!ok) return;
    setDeletingId(img.id);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(img.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setListError("Could not delete.");
        setDeletingId(null);
        return;
      }
      if (username) void loadImages(username);
    } catch {
      setListError("Could not delete.");
    } finally {
      setDeletingId(null);
    }
  }

  async function onLogout() {
    await fetch("/api/players/logout", { method: "POST" });
    router.push("/players");
    router.refresh();
  }

  if (checking || !username) {
    return (
      <p className="animate-pulse text-sm text-[var(--muted)]">Opening desk…</p>
    );
  }

  return (
    <div className="mx-auto w-full max-w-3xl space-y-10">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-sm text-[var(--muted)]">Signed in as</p>
          <p className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]">
            {username}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild variant="outline">
            <Link href={`/u/${encodeURIComponent(username)}`}>My public wall</Link>
          </Button>
          <Button asChild variant="outline">
            <Link href="/players/settings">Settings</Link>
          </Button>
          <Button type="button" variant="secondary" onClick={() => void onLogout()}>
            Sign out
          </Button>
        </div>
      </div>

      <PlayerAnnouncePanel />

      {warnings.length ? (
        <div className="space-y-3 border border-[var(--danger)]/35 bg-[var(--paper)]/70 p-4">
          <p className="font-[family-name:var(--font-display)] text-lg tracking-wide text-[var(--danger)]">
            Warnings from admins
          </p>
          <ul className="space-y-2">
            {warnings.map((w) => (
              <li key={w.id} className="text-sm text-[var(--ink)]">
                <p>{w.message}</p>
                <p className="mt-1 text-xs text-[var(--muted)]">
                  {formatReleasedDate(w.createdAt)} · by {w.createdBy}
                </p>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <form onSubmit={(e) => void onUpload(e)} className="space-y-4 border border-[var(--line)] bg-[var(--paper)]/50 p-5">
        <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
          Hang a frame
        </h2>
        <div className="space-y-2">
          <Label htmlFor="title">Name</Label>
          <Input
            id="title"
            name="title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="description">Description</Label>
          <textarea
            id="description"
            name="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="timeToMake">Time to make (optional)</Label>
          <Input
            id="timeToMake"
            name="timeToMake"
            value={timeToMake}
            onChange={(e) => setTimeToMake(e.target.value)}
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="file">Image</Label>
          <Input
            id="file"
            name="file"
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
            required
          />
        </div>
        <div className="space-y-2">
          <Label htmlFor="visibility">Visibility</Label>
          <select
            id="visibility"
            name="visibility"
            value={visibility}
            onChange={(e) =>
              setVisibility(
                e.target.value as "public" | "unlisted" | "private",
              )
            }
            className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <option value="public">Public — on your wall</option>
            <option value="unlisted">Link only — hidden from walls</option>
            <option value="private">Private — only you</option>
          </select>
        </div>
        <div className="space-y-2">
          <Label htmlFor="allow-download">Public download</Label>
          <select
            id="allow-download"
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
            The on-site preview always stays watermarked. Only the download
            button serves the clean file.
          </p>
        </div>
        {uploadMsg ? (
          <p className="text-sm text-[var(--muted)]">{uploadMsg}</p>
        ) : null}
        <Button type="submit" disabled={uploadBusy || !file}>
          {uploadBusy ? "Uploading…" : "Upload"}
        </Button>
      </form>

      <div className="space-y-4">
        <h2 className="font-[family-name:var(--font-display)] text-xl tracking-wide">
          Your frames
        </h2>
        {listError ? (
          <p className="text-sm text-[var(--danger)]">{listError}</p>
        ) : null}
        {images.length === 0 ? (
          <p className="text-sm text-[var(--muted)]">Nothing hung yet.</p>
        ) : (
          <ul className="space-y-6">
            {images.map((img) => (
              <li
                key={img.id}
                className="border border-[var(--line)] bg-[var(--paper)]/40 p-4"
              >
                <div className="grid gap-4 sm:grid-cols-[140px_1fr]">
                  <ProtectedImage
                    src={img.url}
                    alt={img.title}
                    fit="cover"
                    className="aspect-square w-full"
                  />
                  <div className="space-y-3">
                    {editingId === img.id ? (
                      <div className="space-y-3">
                        <div className="space-y-2">
                          <Label htmlFor={`edit-title-${img.id}`}>Name</Label>
                          <Input
                            id={`edit-title-${img.id}`}
                            name="title"
                            value={editTitle}
                            onChange={(e) => setEditTitle(e.target.value)}
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`edit-description-${img.id}`}>
                            Description
                          </Label>
                          <textarea
                            id={`edit-description-${img.id}`}
                            name="description"
                            value={editDescription}
                            onChange={(e) => setEditDescription(e.target.value)}
                            className="flex min-h-[80px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          />
                        </div>
                        <div className="space-y-2">
                          <Label htmlFor={`edit-time-${img.id}`}>
                            Time to make
                          </Label>
                          <Input
                            id={`edit-time-${img.id}`}
                            name="timeToMake"
                            value={editTimeToMake}
                            onChange={(e) => setEditTimeToMake(e.target.value)}
                            placeholder="Time to make"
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
                        <div className="flex gap-2">
                          <Button
                            type="button"
                            disabled={editBusy}
                            onClick={() => void onSaveEdit(img.id)}
                          >
                            Save
                          </Button>
                          <Button
                            type="button"
                            variant="secondary"
                            onClick={() => setEditingId(null)}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div>
                          <Link
                            href={`/p/${encodeURIComponent(img.id)}`}
                            className="font-[family-name:var(--font-display)] text-lg tracking-wide underline-offset-4 hover:underline"
                          >
                            {img.title}
                          </Link>
                          <p className="mt-1 text-xs text-[var(--muted)]">
                            Released {formatReleasedDate(img.releasedAt)}
                            {" · "}
                            {img.visibility === "private"
                              ? "private"
                              : img.visibility === "unlisted"
                                ? "link only"
                                : "public"}
                            {img.allowDownload
                              ? " · downloads open"
                              : " · downloads closed"}
                          </p>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={() => {
                              setEditingId(img.id);
                              setEditTitle(img.title);
                              setEditDescription(img.description);
                              setEditTimeToMake(img.timeToMake);
                              setEditAllowDownload(img.allowDownload);
                              setEditVisibility(img.visibility || "public");
                            }}
                          >
                            Edit
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            disabled={deletingId === img.id}
                            onClick={() => void onDelete(img)}
                          >
                            {deletingId === img.id ? "Deleting…" : "Delete"}
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
