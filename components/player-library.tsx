"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AdminMadeTag } from "@/components/admin-made-tag";
import { FavoriteButton } from "@/components/favorite-button";
import { FrameLikeButton } from "@/components/frame-like-button";
import { ProtectedImage } from "@/components/protected-image";
import { UserAvatar } from "@/components/user-avatar";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

type Artist = { username: string; subscribedAt: string };
type FavoriteRow = { favoritedAt: string; image: PublicImage };

export function PlayerLibrary() {
  const router = useRouter();
  const [artists, setArtists] = useState<Artist[] | null>(null);
  const [favorites, setFavorites] = useState<FavoriteRow[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busyArtist, setBusyArtist] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/players/library", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const data = (await res.json()) as {
        ok?: boolean;
        needLogin?: boolean;
        artists?: Artist[];
        favorites?: FavoriteRow[];
        error?: string;
      };
      if (res.status === 401 || data.needLogin) {
        router.push("/players/login");
        return;
      }
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not load your library.");
      }
      setArtists(data.artists || []);
      setFavorites(data.favorites || []);
    } catch (e) {
      setArtists([]);
      setFavorites([]);
      setError(e instanceof Error ? e.message : "Could not load your library.");
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  async function unsubscribe(username: string) {
    setBusyArtist(username);
    setError(null);
    try {
      const res = await fetch("/api/players/subscribe", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ creator: username }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        subscribed?: boolean;
        error?: string;
      };
      if (!res.ok || !data.ok) {
        throw new Error(data.error || "Could not unsubscribe.");
      }
      if (!data.subscribed) {
        setArtists((prev) =>
          prev ? prev.filter((a) => a.username !== username) : prev,
        );
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not unsubscribe.");
    } finally {
      setBusyArtist(null);
    }
  }

  if (artists === null || favorites === null) {
    return (
      <p className="animate-pulse text-sm text-[var(--muted)]">
        Opening your library…
      </p>
    );
  }

  return (
    <div className="space-y-14">
      {error ? <p className="text-sm text-[var(--danger)]">{error}</p> : null}

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]">
          Favorite artists
        </h2>
        <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
          Players you subscribe to. Open their wall, or unsubscribe anytime.
        </p>
        {artists.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--muted)]">
            No subscriptions yet. Visit a player wall and hit Subscribe.
          </p>
        ) : (
          <ul className="mt-6 divide-y divide-[var(--line)] border-y border-[var(--line)]">
            {artists.map((a) => (
              <li
                key={a.username}
                className="flex flex-wrap items-center justify-between gap-3 py-4"
              >
                <div className="flex items-center gap-3">
                  <UserAvatar
                    username={a.username}
                    avatarUrl={`/api/avatars/${encodeURIComponent(a.username)}`}
                    size="md"
                  />
                  <div>
                    <Link
                      href={`/u/${encodeURIComponent(a.username)}`}
                      className="font-[family-name:var(--font-display)] text-lg tracking-wide text-[var(--moss)] underline-offset-4 hover:underline"
                    >
                      {a.username}
                    </Link>
                    <p className="mt-1 text-xs text-[var(--muted)]">
                      Subscribed {formatReleasedDate(a.subscribedAt)}
                    </p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/u/${encodeURIComponent(a.username)}`}
                    className="inline-flex border border-[var(--ink)]/25 px-3 py-1.5 text-sm tracking-wide text-[var(--ink)] transition hover:border-[var(--moss)] hover:text-[var(--moss)]"
                  >
                    View gallery
                  </Link>
                  <button
                    type="button"
                    disabled={busyArtist === a.username}
                    onClick={() => void unsubscribe(a.username)}
                    className="inline-flex border border-[var(--danger)]/40 px-3 py-1.5 text-sm tracking-wide text-[var(--danger)] transition hover:bg-[var(--danger)]/5 disabled:opacity-60"
                  >
                    {busyArtist === a.username ? "…" : "Unsubscribe"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section>
        <h2 className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)]">
          Favorite works
        </h2>
        <p className="mt-2 max-w-lg text-sm text-[var(--muted)]">
          Frames you saved to revisit. Favoriting is separate from liking — you
          can unfavorite anytime.
        </p>
        {favorites.length === 0 ? (
          <p className="mt-6 text-sm text-[var(--muted)]">
            No favorite frames yet. Open a frame and tap Favorite next to the
            thumb.
          </p>
        ) : (
          <ul className="gallery-masonry mt-6">
            {favorites.map(({ image: img, favoritedAt }) => (
              <li key={img.id} className="mb-4 break-inside-avoid">
                <Link
                  href={`/p/${encodeURIComponent(img.id)}`}
                  className="block overflow-hidden focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--moss)]"
                >
                  <span className="relative block overflow-hidden bg-[var(--wash)]">
                    <ProtectedImage
                      src={img.url}
                      alt={img.title}
                      fit="cover"
                      className="w-full"
                    />
                  </span>
                  <span className="mt-2 flex flex-wrap items-center gap-2">
                    <span className="font-[family-name:var(--font-display)] text-sm tracking-wide text-[var(--ink)]">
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
                    Favorited {formatReleasedDate(favoritedAt)}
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
                      setFavorites((prev) =>
                        prev
                          ? prev.map((row) =>
                              row.image.id === img.id
                                ? {
                                    ...row,
                                    image: {
                                      ...row.image,
                                      likeCount: next.likeCount,
                                      likedByMe: next.likedByMe,
                                    },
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
                      if (!favorited) {
                        setFavorites((prev) =>
                          prev
                            ? prev.filter((row) => row.image.id !== img.id)
                            : prev,
                        );
                      }
                    }}
                  />
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
