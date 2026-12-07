"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { AdminMadeTag } from "@/components/admin-made-tag";
import { FavoriteButton } from "@/components/favorite-button";
import { FrameLikeButton } from "@/components/frame-like-button";
import { ProtectedImage } from "@/components/protected-image";
import { SitePage } from "@/components/site-page";
import { formatReleasedDate } from "@/lib/dates";
import type { PublicImage } from "@/lib/public-image";

type FeaturedPayload = {
  ok?: boolean;
  weekKey?: string;
  newestAdmin?: PublicImage | null;
  adminFavoriteAllTime?: PublicImage | null;
  adminFavoriteThisWeek?: PublicImage | null;
  mostDownloaded?: PublicImage | null;
  meta?: {
    adminFavoriteAllTimeSetBy?: string | null;
    adminFavoriteThisWeekSetBy?: string | null;
  };
  error?: string;
};

function FeaturedCard({
  label,
  hint,
  image,
}: {
  label: string;
  hint?: string;
  image: PublicImage | null | undefined;
}) {
  return (
    <article className="border border-[var(--line)] bg-[var(--paper)]/40 p-4 pad:p-5">
      <p className="text-xs uppercase tracking-[0.18em] text-[var(--muted)]">
        {label}
      </p>
      {hint ? (
        <p className="mt-2 text-sm text-[var(--muted)]">{hint}</p>
      ) : null}
      {!image ? (
        <p className="mt-6 text-sm text-[var(--muted)]">Nothing here yet.</p>
      ) : (
        <div className="mt-5 grid gap-4 pad:grid-cols-[minmax(0,240px)_1fr] pad:gap-5 desk:grid-cols-[minmax(0,220px)_1fr]">
          <Link
            href={`/p/${encodeURIComponent(image.id)}`}
            className="block overflow-hidden bg-[var(--wash)]"
          >
            <ProtectedImage
              src={image.url}
              alt={image.title}
              fit="cover"
              className="aspect-[4/5] w-full"
            />
          </Link>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Link
                href={`/p/${encodeURIComponent(image.id)}`}
                className="font-[family-name:var(--font-display)] text-2xl tracking-wide text-[var(--ink)] underline-offset-4 hover:underline"
              >
                {image.title}
              </Link>
              {image.madeByAdmin ? <AdminMadeTag /> : null}
            </div>
            {image.ownerUsername ? (
              <p className="mt-1 text-sm text-[var(--moss)]">
                <Link
                  href={`/u/${encodeURIComponent(image.ownerUsername)}`}
                  className="underline-offset-4 hover:underline"
                >
                  {image.ownerUsername}
                </Link>
              </p>
            ) : null}
            <p className="mt-2 text-xs text-[var(--muted)]">
              Released {formatReleasedDate(image.releasedAt)}
              {image.allowDownload
                ? ` · ${image.downloadCount} download${image.downloadCount === 1 ? "" : "s"}`
                : ""}
              {` · ${image.likeCount} liked`}
            </p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <FrameLikeButton
                imageId={image.id}
                likeCount={image.likeCount}
                likedByMe={image.likedByMe}
                canLike={!image.isOwner}
              />
              <FavoriteButton
                imageId={image.id}
                favoritedByMe={image.favoritedByMe}
              />
              <Link
                href={`/p/${encodeURIComponent(image.id)}`}
                className="text-xs text-[var(--muted)] underline-offset-4 hover:text-[var(--moss)] hover:underline"
              >
                Open frame
              </Link>
            </div>
          </div>
        </div>
      )}
    </article>
  );
}

export function FeaturedPage() {
  const [data, setData] = useState<FeaturedPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    try {
      const res = await fetch("/api/featured", {
        cache: "no-store",
        credentials: "same-origin",
      });
      const body = (await res.json()) as FeaturedPayload;
      if (!res.ok || !body.ok) {
        throw new Error(body.error || "Could not load featured frames.");
      }
      setData(body);
    } catch (e) {
      setData(null);
      setError(
        e instanceof Error ? e.message : "Could not load featured frames.",
      );
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <SitePage width="medium">
      <p className="text-xs uppercase tracking-[0.2em] text-[var(--muted)]">
        Highlights
      </p>
      <h1 className="mt-3 font-[family-name:var(--font-display)] text-[2rem] leading-tight tracking-wide text-[var(--ink)] pad:text-4xl desk:text-5xl">
        Featured
      </h1>
      <p className="mt-4 max-w-2xl text-sm leading-relaxed text-[var(--muted)] pad:text-base">
        Newest staff frame, admin favorites, and the most downloaded work on the
        site.
      </p>

      {error ? (
        <p className="mt-10 text-sm text-[var(--danger)]">{error}</p>
      ) : data === null ? (
        <p className="mt-10 animate-pulse text-sm text-[var(--muted)]">
          Loading featured frames…
        </p>
      ) : (
        <div className="mt-8 space-y-5 pad:mt-12 pad:space-y-8">
          <FeaturedCard
            label="Newest admin frame"
            hint="The latest public frame hung on the staff wall."
            image={data.newestAdmin}
          />
          <FeaturedCard
            label="Admin favorite of all time"
            hint={
              data.meta?.adminFavoriteAllTimeSetBy
                ? `Chosen by ${data.meta.adminFavoriteAllTimeSetBy}.`
                : "Staff have not set an all-time favorite yet."
            }
            image={data.adminFavoriteAllTime}
          />
          <FeaturedCard
            label="Admin favorite of this week"
            hint={
              data.meta?.adminFavoriteThisWeekSetBy
                ? `Chosen by ${data.meta.adminFavoriteThisWeekSetBy} · ${data.weekKey}.`
                : `No pick for ${data.weekKey || "this week"} yet.`
            }
            image={data.adminFavoriteThisWeek}
          />
          <FeaturedCard
            label="Most downloaded all time"
            hint="Highest public download count across the whole gallery."
            image={data.mostDownloaded}
          />
        </div>
      )}
    </SitePage>
  );
}
