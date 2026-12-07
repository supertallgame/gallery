"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { FormEvent, useEffect, useState } from "react";
import { AdminMadeTag } from "@/components/admin-made-tag";
import { FavoriteButton } from "@/components/favorite-button";
import { FrameComments } from "@/components/frame-comments";
import { FrameLikeButton } from "@/components/frame-like-button";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ProtectedImage } from "@/components/protected-image";
import { SitePage } from "@/components/site-page";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

export function FrameDetail({
  id,
  focusCommentId = null,
}: {
  id: string;
  focusCommentId?: string | null;
}) {
  const router = useRouter();
  const [image, setImage] = useState<PublicImage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [deleting, setDeleting] = useState(false);
  const [editing, setEditing] = useState(false);
  const [editTitle, setEditTitle] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTimeToMake, setEditTimeToMake] = useState("");
  const [editAllowDownload, setEditAllowDownload] = useState(false);
  const [editVisibility, setEditVisibility] = useState<
    "public" | "unlisted" | "private"
  >("public");
  const [editBusy, setEditBusy] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);
  const [featureBusy, setFeatureBusy] = useState(false);
  const [featureMsg, setFeatureMsg] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/admin/me", {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await res.json()) as { admin?: boolean };
        if (!cancelled) setIsAdmin(Boolean(data.admin));
      } catch {
        if (!cancelled) setIsAdmin(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function fetchImage(opts?: { quiet?: boolean }) {
      const quiet = Boolean(opts?.quiet);
      if (!quiet) {
        setLoading(true);
        setError(null);
      }
      try {
        const imgRes = await fetch(`/api/images/${encodeURIComponent(id)}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await imgRes.json()) as {
          ok?: boolean;
          image?: PublicImage;
          error?: string;
        };
        if (!imgRes.ok || !data.ok || !data.image) {
          throw new Error(data.error || "Frame not found.");
        }
        if (cancelled) return;
        setImage((prev) => {
          if (!prev || !quiet) return data.image!;
          // Live-refresh counts / flags without wiping in-progress edits
          // or re-signing media URLs (that blanked the painted canvas).
          return {
            ...prev,
            likeCount: data.image!.likeCount,
            likedByMe: data.image!.likedByMe,
            favoritedByMe: data.image!.favoritedByMe,
            commentCount: data.image!.commentCount,
            canPinComments: data.image!.canPinComments,
            canDownload: data.image!.canDownload,
            canManage: data.image!.canManage,
            isOwner: data.image!.isOwner,
            madeByAdmin: data.image!.madeByAdmin,
            downloadCount: data.image!.downloadCount,
            allowDownload: data.image!.allowDownload,
            title: data.image!.title,
            description: data.image!.description,
            visibility: data.image!.visibility,
            forcedPrivate: data.image!.forcedPrivate,
            forcedPrivateUntil: data.image!.forcedPrivateUntil,
          };
        });
      } catch (e) {
        if (!cancelled && !quiet) {
          setImage(null);
          setError(e instanceof Error ? e.message : "Frame not found.");
        }
      } finally {
        if (!cancelled && !quiet) setLoading(false);
      }
    }

    void fetchImage();
    const poll = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      void fetchImage({ quiet: true });
    }, 6000);

    return () => {
      cancelled = true;
      window.clearInterval(poll);
    };
  }, [id]);

  const backHref =
    image?.scope === "player"
      ? image.ownerUsername
        ? `/u/${encodeURIComponent(image.ownerUsername)}`
        : "/players"
      : "/admins";

  async function onDelete() {
    if (!image) return;
    const ok = window.confirm(
      `Delete “${image.title}” from the gallery? This cannot be undone.`,
    );
    if (!ok) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(image.id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        setError("Could not delete that frame.");
        setDeleting(false);
        return;
      }
      router.push(backHref);
      router.refresh();
    } catch {
      setError("Could not delete that frame.");
      setDeleting(false);
    }
  }

  async function onSave(e: FormEvent) {
    e.preventDefault();
    if (!image) return;
    setEditBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/images/${encodeURIComponent(image.id)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: editTitle,
          description: editDescription,
          timeToMake: editTimeToMake,
          allowDownload:
            image.scope === "player" ? editAllowDownload : undefined,
          visibility: editVisibility,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        image?: PublicImage;
        error?: string;
      };
      if (!res.ok || !data.ok || !data.image) {
        setError(data.error || "Could not save.");
        setEditBusy(false);
        return;
      }
      setImage(data.image);
      setEditing(false);
    } catch {
      setError("Could not save.");
    } finally {
      setEditBusy(false);
    }
  }

  return (
    <SitePage width="medium">
        <p className="mb-6 text-sm text-[var(--muted)] pad:mb-8">
          <Link href={backHref} className="underline underline-offset-4">
            {image?.scope === "player" && image.ownerUsername
              ? `Back to ${image.ownerUsername}'s wall`
              : image?.scope === "player"
                ? "Back to player gallery"
                : "Back to admins gallery"}
          </Link>
        </p>

        {loading ? (
          <p className="animate-pulse text-sm text-[var(--muted)]">
            Opening frame…
          </p>
        ) : null}

        {error ? (
          <div className="space-y-3">
            <p className="text-sm text-[var(--danger)]">{error}</p>
            <Link href="/" className="text-sm underline underline-offset-4">
              Return home
            </Link>
          </div>
        ) : null}

        {image ? (
          <article className="grid gap-8 pad:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] pad:items-start pad:gap-8 desk:gap-10">
            <div className="-mx-4 overflow-hidden bg-[var(--wash)] opacity-0 animate-[fadeRise_0.6s_ease_forwards] pad:mx-0">
              <ProtectedImage
                src={image.url}
                alt={image.title}
                fit="contain"
                className="w-full"
                canvasClassName="max-h-[70vh] w-full object-contain pad:max-h-[78vh]"
              />
            </div>
            <div className="opacity-0 animate-[fadeRise_0.6s_ease_0.12s_forwards]">
              <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
                Frame
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <h1 className="font-[family-name:var(--font-display)] text-[1.85rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl desk:text-5xl">
                  {image.title}
                </h1>
                {image.madeByAdmin ? <AdminMadeTag /> : null}
              </div>
              {image.ownerUsername ? (
                <p className="mt-3 text-sm text-[var(--muted)]">
                  By{" "}
                  <Link
                    href={`/u/${encodeURIComponent(image.ownerUsername)}`}
                    className="text-[var(--moss)] underline underline-offset-4"
                  >
                    {image.ownerUsername}
                  </Link>
                  {" · "}
                  <Link
                    href={`/u/${encodeURIComponent(image.ownerUsername)}`}
                    className="underline underline-offset-4"
                  >
                    Their gallery
                  </Link>
                </p>
              ) : null}
              <p className="mt-4 text-sm text-[var(--muted)]">
                Released{" "}
                <time dateTime={image.releasedAt}>
                  {formatReleasedDate(image.releasedAt)}
                </time>
                {" · full resolution"}
                {image.visibility === "private"
                  ? " · private"
                  : image.visibility === "unlisted"
                    ? " · link only"
                    : ""}
                {image.allowDownload
                  ? ` · ${image.downloadCount} download${image.downloadCount === 1 ? "" : "s"}`
                  : ""}
              </p>
              {image.timeToMake.trim() ? (
                <p className="mt-2 text-sm text-[var(--muted)]">
                  Time to make:{" "}
                  <span className="text-[var(--ink)]">{image.timeToMake}</span>
                </p>
              ) : null}
              <div className="mt-5 flex flex-wrap items-center gap-4">
                <FrameLikeButton
                  imageId={image.id}
                  likeCount={image.likeCount}
                  likedByMe={image.likedByMe}
                  canLike={!image.isOwner}
                  onChange={(next) =>
                    setImage((prev) =>
                      prev
                        ? {
                            ...prev,
                            likeCount: next.likeCount,
                            likedByMe: next.likedByMe,
                          }
                        : prev,
                    )
                  }
                />
                <FavoriteButton
                  imageId={image.id}
                  favoritedByMe={image.favoritedByMe}
                  onChange={(favorited) =>
                    setImage((prev) =>
                      prev ? { ...prev, favoritedByMe: favorited } : prev,
                    )
                  }
                />
                <span className="text-sm text-[var(--muted)]">
                  {image.commentCount === 1
                    ? "1 comment"
                    : `${image.commentCount} comments`}
                </span>
              </div>
              {image.description.trim() ? (
                <p className="mt-8 whitespace-pre-wrap text-base leading-relaxed text-[var(--ink)]/85">
                  {image.description}
                </p>
              ) : (
                <p className="mt-8 text-sm text-[var(--muted)]">
                  No description was hung with this frame.
                </p>
              )}

              {editing ? (
                <form onSubmit={(e) => void onSave(e)} className="mt-8 space-y-3">
                  <div className="space-y-2">
                    <Label htmlFor="edit-title">Name</Label>
                    <Input
                      id="edit-title"
                      name="title"
                      value={editTitle}
                      onChange={(e) => setEditTitle(e.target.value)}
                      required
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-description">Description</Label>
                    <textarea
                      id="edit-description"
                      name="description"
                      value={editDescription}
                      onChange={(e) => setEditDescription(e.target.value)}
                      className="flex min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-time">Time to make</Label>
                    <Input
                      id="edit-time"
                      name="timeToMake"
                      value={editTimeToMake}
                      onChange={(e) => setEditTimeToMake(e.target.value)}
                    />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-visibility">Visibility</Label>
                    <select
                      id="edit-visibility"
                      name="visibility"
                      value={editVisibility}
                      onChange={(e) =>
                        setEditVisibility(
                          e.target.value as "public" | "unlisted" | "private",
                        )
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="public">Public — on walls</option>
                      <option value="unlisted">Link only — hidden from walls</option>
                      <option value="private">Private — only you</option>
                    </select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="edit-allow-download">Public download</Label>
                    <select
                      id="edit-allow-download"
                      name="allowDownload"
                      value={editAllowDownload ? "yes" : "no"}
                      onChange={(e) =>
                        setEditAllowDownload(e.target.value === "yes")
                      }
                      className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                    >
                      <option value="no">
                        No download — view only on the site
                      </option>
                      <option value="yes">
                        Allow download — clean original, named after the title
                      </option>
                    </select>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="submit" disabled={editBusy}>
                      {editBusy ? "Saving…" : "Save"}
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      onClick={() => setEditing(false)}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="mt-8 space-y-4">
                  <div className="flex flex-wrap gap-3">
                    {image.canDownload ? (
                      <a
                        href={`/api/images/${encodeURIComponent(image.id)}/download`}
                        download
                        onClick={() => {
                          // Optimistic bump; quiet refresh will sync.
                          setImage((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  downloadCount: prev.downloadCount + 1,
                                }
                              : prev,
                          );
                        }}
                        className="inline-flex border border-[var(--ink)]/25 px-4 py-2 text-sm tracking-wide text-[var(--ink)] transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
                      >
                        Download
                      </a>
                    ) : !image.allowDownload ? (
                      <p className="text-sm text-[var(--muted)]">
                        Public downloads are closed for this frame.
                      </p>
                    ) : null}
                    {image.canManage ? (
                      <>
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => {
                            setEditing(true);
                            setEditTitle(image.title);
                            setEditDescription(image.description);
                            setEditTimeToMake(image.timeToMake);
                            setEditAllowDownload(image.allowDownload);
                            setEditVisibility(image.visibility || "public");
                          }}
                        >
                          Edit
                        </Button>
                        <Button
                          type="button"
                          variant="destructive"
                          disabled={deleting}
                          onClick={() => void onDelete()}
                        >
                          {deleting ? "Deleting…" : "Delete from gallery"}
                        </Button>
                      </>
                    ) : null}
                  </div>
                  {isAdmin ? (
                    <div className="space-y-2 border border-[var(--line)] bg-[var(--wash)]/40 p-4">
                      <p className="text-xs uppercase tracking-[0.16em] text-[var(--muted)]">
                        Feature on /featured
                      </p>
                      <div className="flex flex-wrap gap-2">
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={featureBusy}
                          onClick={() =>
                            void (async () => {
                              setFeatureBusy(true);
                              setFeatureMsg(null);
                              try {
                                const res = await fetch("/api/admin/featured", {
                                  method: "POST",
                                  credentials: "same-origin",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    action: "set_all_time",
                                    imageId: image.id,
                                  }),
                                });
                                const data = (await res.json()) as {
                                  ok?: boolean;
                                  error?: string;
                                };
                                if (!res.ok || !data.ok) {
                                  throw new Error(
                                    data.error || "Could not set favorite.",
                                  );
                                }
                                setFeatureMsg(
                                  "Set as admin favorite of all time.",
                                );
                              } catch (e) {
                                setFeatureMsg(
                                  e instanceof Error
                                    ? e.message
                                    : "Could not set favorite.",
                                );
                              } finally {
                                setFeatureBusy(false);
                              }
                            })()
                          }
                        >
                          All-time favorite
                        </Button>
                        <Button
                          type="button"
                          size="sm"
                          variant="secondary"
                          disabled={featureBusy}
                          onClick={() =>
                            void (async () => {
                              setFeatureBusy(true);
                              setFeatureMsg(null);
                              try {
                                const res = await fetch("/api/admin/featured", {
                                  method: "POST",
                                  credentials: "same-origin",
                                  headers: {
                                    "Content-Type": "application/json",
                                  },
                                  body: JSON.stringify({
                                    action: "set_this_week",
                                    imageId: image.id,
                                  }),
                                });
                                const data = (await res.json()) as {
                                  ok?: boolean;
                                  error?: string;
                                };
                                if (!res.ok || !data.ok) {
                                  throw new Error(
                                    data.error || "Could not set favorite.",
                                  );
                                }
                                setFeatureMsg(
                                  "Set as admin favorite of this week.",
                                );
                              } catch (e) {
                                setFeatureMsg(
                                  e instanceof Error
                                    ? e.message
                                    : "Could not set favorite.",
                                );
                              } finally {
                                setFeatureBusy(false);
                              }
                            })()
                          }
                        >
                          This week&apos;s favorite
                        </Button>
                      </div>
                      {featureMsg ? (
                        <p className="text-xs text-[var(--moss)]">{featureMsg}</p>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              )}
            </div>
          </article>
        ) : null}

        {image ? (
          <FrameComments
            imageId={image.id}
            canPinComments={image.canPinComments}
            focusCommentId={focusCommentId}
            onCommentCountChange={(count) =>
              setImage((prev) =>
                prev ? { ...prev, commentCount: count } : prev,
              )
            }
          />
        ) : null}
    </SitePage>
  );
}
