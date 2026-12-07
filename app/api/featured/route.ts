import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canListImage, canViewImage } from "@/lib/image-access";
import { getFeaturedPicks } from "@/lib/featured-store";
import { getImageById, listImages } from "@/lib/gallery-store";
import { mapPublicImage } from "@/lib/map-public-image";
import { getFavoriteFlags } from "@/lib/notify-store";
import { isUsernameAccountPrivate } from "@/lib/player-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  getCommentCounts,
  getLikeStatsForImages,
} from "@/lib/social-store";
import type { GalleryImage } from "@/lib/gallery-store";
import type { PublicImage } from "@/lib/public-image";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

async function toMapped(
  image: GalleryImage | null,
  opts: { admin: boolean; playerUsername: string | null },
): Promise<PublicImage | null> {
  if (!image) return null;
  const ownerAccountPrivate = image.ownerUsername
    ? await isUsernameAccountPrivate(image.ownerUsername)
    : false;
  if (
    !canViewImage(image, {
      ...opts,
      ownerAccountPrivate,
    }) ||
    !canListImage(image, { ...opts, ownerAccountPrivate })
  ) {
    // Still allow viewing featured picks that are public/unlisted for owner;
    // if not listable to stranger, skip unless can view.
    if (!canViewImage(image, { ...opts, ownerAccountPrivate })) return null;
  }
  // For featured wall, only show frames strangers can open
  if (
    !opts.admin &&
    !canViewImage(image, { admin: false, playerUsername: null, ownerAccountPrivate })
  ) {
    return null;
  }

  const [likes, counts, favorites] = await Promise.all([
    getLikeStatsForImages([image.id], opts.playerUsername),
    getCommentCounts([image.id]),
    getFavoriteFlags(opts.playerUsername, [image.id]),
  ]);
  return mapPublicImage(image, {
    ...opts,
    likeCount: likes[image.id]?.likeCount ?? 0,
    likedByMe: likes[image.id]?.likedByMe ?? false,
    favoritedByMe: favorites[image.id] ?? false,
    commentCount: counts[image.id] ?? 0,
  });
}

export async function GET(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const opts = { admin, playerUsername };
  const picks = await getFeaturedPicks();

  const allAdmin = await listImages({ scope: "admin" });
  const publicAdmin = [];
  for (const img of allAdmin) {
    const ownerAccountPrivate = false;
    if (
      canListImage(img, {
        admin: false,
        playerUsername: null,
        ownerAccountPrivate,
      })
    ) {
      publicAdmin.push(img);
    }
  }
  publicAdmin.sort((a, b) =>
    a.releasedAt < b.releasedAt ? 1 : a.releasedAt > b.releasedAt ? -1 : 0,
  );
  const newestAdmin = publicAdmin[0] || null;

  const allImages = await listImages();
  const downloadablePublic: GalleryImage[] = [];
  for (const img of allImages) {
    const ownerAccountPrivate = img.ownerUsername
      ? await isUsernameAccountPrivate(img.ownerUsername)
      : false;
    if (
      (img.downloadCount || 0) > 0 &&
      canListImage(img, {
        admin: false,
        playerUsername: null,
        ownerAccountPrivate,
      })
    ) {
      downloadablePublic.push(img);
    }
  }
  downloadablePublic.sort(
    (a, b) =>
      (b.downloadCount || 0) - (a.downloadCount || 0) ||
      (a.releasedAt < b.releasedAt ? 1 : -1),
  );
  const mostDownloaded = downloadablePublic[0] || null;

  const [allTimeRaw, weekRaw] = await Promise.all([
    picks.adminFavoriteAllTime
      ? getImageById(picks.adminFavoriteAllTime.imageId)
      : Promise.resolve(null),
    picks.adminFavoriteThisWeek
      ? getImageById(picks.adminFavoriteThisWeek.imageId)
      : Promise.resolve(null),
  ]);

  const [
    newestAdminImage,
    adminFavoriteAllTime,
    adminFavoriteThisWeek,
    mostDownloadedImage,
  ] = await Promise.all([
    toMapped(newestAdmin, opts),
    toMapped(allTimeRaw, opts),
    toMapped(weekRaw, opts),
    toMapped(mostDownloaded, opts),
  ]);

  return NextResponse.json(
    {
      ok: true,
      weekKey: picks.weekKey,
      newestAdmin: newestAdminImage,
      adminFavoriteAllTime,
      adminFavoriteThisWeek,
      mostDownloaded: mostDownloadedImage,
      meta: {
        adminFavoriteAllTimeSetBy: picks.adminFavoriteAllTime?.setBy || null,
        adminFavoriteThisWeekSetBy: picks.adminFavoriteThisWeek?.setBy || null,
      },
    },
    { headers: noAiHeaders() },
  );
}
