"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AdminMadeTag } from "@/components/admin-made-tag";
import { FavoriteButton } from "@/components/favorite-button";
import { FrameLikeButton } from "@/components/frame-like-button";
import { ProtectedImage } from "@/components/protected-image";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

export type { PublicImage };

export type GallerySort =
  | "newest"
  | "oldest"
  | "most_liked"
  | "most_comments"
  | "title"
  | "downloadable"
  | "most_downloaded";

type Props = {
  scope?: "admin" | "player";
  owner?: string;
  emptyMessage?: string;
  /** player = search usernames; admin = search titles/works */
  searchMode?: "player" | "admin" | "none";
};

const POLL_MS = 6000;

const SORT_OPTIONS: { value: GallerySort; label: string }[] = [
  { value: "newest", label: "Newest" },
  { value: "oldest", label: "Oldest" },
  { value: "most_liked", label: "Most liked" },
  { value: "most_comments", label: "Most comments" },
  { value: "title", label: "Title A–Z" },
  { value: "downloadable", label: "Downloadable" },
  { value: "most_downloaded", label: "Most downloaded" },
];

function matchesSearch(
  img: PublicImage,
  query: string,
  mode: "player" | "admin",
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  if (mode === "player") {
    return (
      img.ownerUsername.toLowerCase().includes(q) ||
      img.title.toLowerCase().includes(q)
    );
  }
  return (
    img.title.toLowerCase().includes(q) ||
    img.description.toLowerCase().includes(q) ||
    img.ownerUsername.toLowerCase().includes(q)
  );
}

function sortImages(images: PublicImage[], sort: GallerySort): PublicImage[] {
  const rows =
    sort === "downloadable"
      ? images.filter((img) => img.allowDownload)
      : [...images];
  switch (sort) {
    case "oldest":
      return rows.sort((a, b) =>
        a.releasedAt < b.releasedAt ? -1 : a.releasedAt > b.releasedAt ? 1 : 0,
      );
    case "most_liked":
      return rows.sort(
        (a, b) =>
          b.likeCount - a.likeCount ||
          (a.releasedAt < b.releasedAt ? 1 : -1),
      );
    case "most_comments":
      return rows.sort(
        (a, b) =>
          b.commentCount - a.commentCount ||
          (a.releasedAt < b.releasedAt ? 1 : -1),
      );
    case "most_downloaded":
      return rows.sort(
        (a, b) =>
          b.downloadCount - a.downloadCount ||
          (a.releasedAt < b.releasedAt ? 1 : -1),
      );
    case "title":
      return rows.sort((a, b) =>
        a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
      );
    case "downloadable":
    case "newest":
    default:
      return rows.sort((a, b) =>
        a.releasedAt < b.releasedAt ? 1 : a.releasedAt > b.releasedAt ? -1 : 0,
      );
  }
}

export function GalleryGrid({
  scope,
  owner,
  emptyMessage,
  searchMode = "none",
}: Props) {
  const [images, setImages] = useState<PublicImage[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<GallerySort>("newest");
  const quietRef = useRef(false);

  const load = useCallback(
    async (opts?: { quiet?: boolean }) => {
      const quiet = Boolean(opts?.quiet);
      if (!quiet) setError(null);
      try {
        const params = new URLSearchParams();
        if (scope) params.set("scope", scope);
        if (owner) params.set("owner", owner);
        const qs = params.toString();
        const res = await fetch(`/api/images${qs ? `?${qs}` : ""}`, {
          cache: "no-store",
          credentials: "same-origin",
        });
        const data = (await res.json()) as {
          ok?: boolean;
          images?: PublicImage[];
          error?: string;
        };
        if (!res.ok || !data.ok) {
          throw new Error(data.error || "Could not load the gallery.");
        }
        const next = data.images || [];
        setImages((prev) => {
          if (!quiet || !prev?.length) return next;
          // Keep already-signed media URLs so thumbs do not blank every poll.
          const prevById = new Map(prev.map((img) => [img.id, img]));
          return next.map((img) => {
            const old = prevById.get(img.id);
            if (!old) return img;
            return {
              ...img,
              url: old.url,
              fullUrl: old.fullUrl ?? img.fullUrl,
            };
          });
        });
      } catch (e) {
        if (!quiet) {
          setImages([]);
          setError(
            e instanceof Error ? e.message : "Could not load the gallery.",
          );
        }
      }
    },
    [scope, owner],
  );

  useEffect(() => {
    void load();
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      quietRef.current = true;
      void load({ quiet: true });
    }, POLL_MS);
    return () => window.clearInterval(id);
  }, [load]);

  const visible = useMemo(() => {
    if (!images) return [];
    const mode = searchMode === "none" ? null : searchMode;
    const filtered = mode
      ? images.filter((img) => matchesSearch(img, query, mode))
      : images;
    return sortImages(filtered, sort);
  }, [images, query, sort, searchMode]);

  if (images === null) {
    return (
      <p className="animate-pulse text-sm tracking-wide text-[var(--muted)]">
        Loading the wall…
      </p>
    );
  }

  if (error) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-[var(--danger)]">{error}</p>
        <button
          type="button"
          onClick={() => void load()}
          className="text-sm underline underline-offset-4"
        >
          Try again
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-5 pad:space-y-6">
      <div
        className={`flex flex-col gap-3 pad:gap-4 desk:flex-row desk:items-end ${
          searchMode !== "none" ? "desk:justify-between" : "desk:justify-start"
        }`}
      >
        {searchMode !== "none" ? (
          <div className="w-full space-y-2 desk:max-w-md">
            <Label htmlFor={`gallery-search-${scope || "all"}`}>
              {searchMode === "player"
                ? "Search players or titles"
                : "Search admin works"}
            </Label>
            <Input
              id={`gallery-search-${scope || "all"}`}
              name="gallerySearch"
              autoComplete="off"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={
                searchMode === "player"
                  ? "Username or frame name…"
                  : "Title or description…"
              }
              className="touch-field"
            />
          </div>
        ) : null}
        <div className="w-full max-w-xs space-y-2 desk:w-auto">
          <Label htmlFor={`gallery-sort-${scope || "all"}`}>Category</Label>
          <select
            id={`gallery-sort-${scope || "all"}`}
            name="gallerySort"
            value={sort}
            onChange={(e) => setSort(e.target.value as GallerySort)}
            className="touch-field flex h-11 w-full min-w-[12rem] rounded-md border border-input bg-background px-3 py-2 text-base focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring pad:text-sm desk:h-10"
          >
            {SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>
      </div>

      {images.length === 0 ? (
        <p className="max-w-md text-base leading-relaxed text-[var(--muted)]">
          {emptyMessage ||
            "The wall is empty for now. New frames will appear here as they are hung."}
        </p>
      ) : visible.length === 0 ? (
        <p className="text-sm text-[var(--muted)]">
          No frames match this search or category.
        </p>
      ) : (
        <ul className="gallery-masonry">
          {visible.map((img, index) => (
            <li
              key={img.id}
              className="mb-5 break-inside-avoid opacity-0 animate-[fadeRise_0.7s_ease_forwards] pad:mb-6 desk:mb-4"
              style={{ animationDelay: `${Math.min(index, 12) * 60}ms` }}
            >
              <div className="group block w-full overflow-hidden rounded-sm text-left">
                <Link
                  href={`/p/${encodeURIComponent(img.id)}`}
                  className="block focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss)]"
                >
                  <span className="relative block overflow-hidden bg-[var(--wash)] transition duration-700 pad:group-hover:scale-[1.02] desk:group-hover:scale-[1.03]">
                    <ProtectedImage
                      src={img.url}
                      alt={img.title}
                      fit="cover"
                      className="w-full"
                    />
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-[family-name:var(--font-display)] text-base tracking-wide text-[var(--ink)] pad:text-sm">
                      {img.title}
                    </span>
                    {img.madeByAdmin ? <AdminMadeTag /> : null}
                  </span>
                  {img.ownerUsername ? (
                    <span className="mt-0.5 block text-xs text-[var(--moss)]">
                      {img.ownerUsername}
                    </span>
                  ) : null}
                  <span className="mt-0.5 block text-xs text-[var(--muted)]">
                    Released {formatReleasedDate(img.releasedAt)}
                    {img.forcedPrivate
                      ? " · taken down"
                      : img.canManage && img.visibility === "private"
                        ? " · private"
                        : img.canManage && img.visibility === "unlisted"
                          ? " · link only"
                          : ""}
                    {img.allowDownload
                      ? ` · ${img.downloadCount} download${img.downloadCount === 1 ? "" : "s"}`
                      : ""}
                    {` · ${img.likeCount} liked`}
                  </span>
                </Link>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <FrameLikeButton
                    imageId={img.id}
                    likeCount={img.likeCount}
                    likedByMe={img.likedByMe}
                    canLike={!img.isOwner}
                    stopNavigation
                    onChange={(next) => {
                      setImages((prev) =>
                        prev
                          ? prev.map((row) =>
                              row.id === img.id
                                ? {
                                    ...row,
                                    likeCount: next.likeCount,
                                    likedByMe: next.likedByMe,
                                  }
                                : row,
                            )
                          : prev,
                      );
                    }}
                  />
                  <FavoriteButton
                    imageId={img.id}
                    favoritedByMe={img.favoritedByMe}
                    stopNavigation
                    onChange={(favorited) => {
                      setImages((prev) =>
                        prev
                          ? prev.map((row) =>
                              row.id === img.id
                                ? { ...row, favoritedByMe: favorited }
                                : row,
                            )
                          : prev,
                      );
                    }}
                  />
                  <Link
                    href={`/p/${encodeURIComponent(img.id)}`}
                    className="text-xs text-[var(--muted)] underline-offset-4 hover:text-[var(--moss)] hover:underline"
                  >
                    {img.commentCount === 1
                      ? "1 comment"
                      : `${img.commentCount} comments`}
                  </Link>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
