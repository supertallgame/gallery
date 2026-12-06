import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canViewImage } from "@/lib/image-access";
import { getImageById } from "@/lib/gallery-store";
import { mapPublicImage } from "@/lib/map-public-image";
import {
  listFavoriteImageIds,
  listSubscriptions,
} from "@/lib/notify-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  getCommentCounts,
  getImageLikeStats,
} from "@/lib/social-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

export async function GET(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const me = await resolveEffectivePlayerUsername();
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Sign in to view your library.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const admin = await isAdminSession();
  const [subs, favRows] = await Promise.all([
    listSubscriptions(me),
    listFavoriteImageIds(me),
  ]);

  const artists = subs.map((s) => ({
    username: s.creator,
    subscribedAt: s.createdAt,
  }));

  const favorites = [];
  for (const fav of favRows) {
    const image = await getImageById(fav.imageId);
    if (!image || !canViewImage(image, { admin, playerUsername: me })) continue;
    const [likes, counts] = await Promise.all([
      getImageLikeStats(image.id, me),
      getCommentCounts([image.id]),
    ]);
    favorites.push({
      favoritedAt: fav.createdAt,
      image: mapPublicImage(image, {
        admin,
        playerUsername: me,
        likeCount: likes.likeCount,
        likedByMe: likes.likedByMe,
        favoritedByMe: true,
        commentCount: counts[image.id] ?? 0,
      }),
    });
  }

  return NextResponse.json(
    { ok: true, artists, favorites },
    { headers: noAiHeaders() },
  );
}
