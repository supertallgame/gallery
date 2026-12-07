import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canManageImage, canViewImage } from "@/lib/image-access";
import {
  deleteImage,
  getImageById,
  parseVisibility,
  updateImage,
} from "@/lib/gallery-store";
import { mapPublicImage } from "@/lib/map-public-image";
import { isFavorited } from "@/lib/notify-store";
import { isUsernameAccountPrivate } from "@/lib/player-store";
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

async function enrich(
  imageId: string,
  playerUsername: string | null,
): Promise<{
  likeCount: number;
  likedByMe: boolean;
  favoritedByMe: boolean;
  commentCount: number;
}> {
  const [likes, counts, favoritedByMe] = await Promise.all([
    getImageLikeStats(imageId, playerUsername),
    getCommentCounts([imageId]),
    playerUsername
      ? isFavorited(playerUsername, imageId)
      : Promise.resolve(false),
  ]);
  return {
    likeCount: likes.likeCount,
    likedByMe: likes.likedByMe,
    favoritedByMe,
    commentCount: counts[imageId] ?? 0,
  };
}

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  const image = await getImageById(id);
  if (!image) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const ownerAccountPrivate = image.ownerUsername
    ? await isUsernameAccountPrivate(image.ownerUsername)
    : false;
  if (
    !canViewImage(image, {
      admin,
      playerUsername,
      ownerAccountPrivate,
    })
  ) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }
  const social = await enrich(id, playerUsername);
  return NextResponse.json(
    {
      ok: true,
      image: mapPublicImage(image, {
        admin,
        playerUsername,
        ...social,
      }),
    },
    { headers: noAiHeaders() },
  );
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const { id } = await context.params;
  const existing = await getImageById(id);
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Image not found." }, { status: 404 });
  }
  if (!canManageImage(existing, { admin, playerUsername })) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let body: {
    title?: string;
    description?: string;
    timeToMake?: string;
    allowDownload?: boolean;
    visibility?: string;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  try {
    const updated = await updateImage(id, {
      title: body.title,
      description: body.description,
      timeToMake: body.timeToMake,
      allowDownload:
        typeof body.allowDownload === "boolean" ? body.allowDownload : undefined,
      visibility:
        body.visibility !== undefined
          ? parseVisibility(body.visibility)
          : undefined,
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Image not found." },
        { status: 404 },
      );
    }
    const social = await enrich(id, playerUsername);
    return NextResponse.json({
      ok: true,
      image: mapPublicImage(updated, {
        admin,
        playerUsername,
        ...social,
      }),
    });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not update.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const { id } = await context.params;
  const existing = await getImageById(id);
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Image not found." }, { status: 404 });
  }
  if (!canManageImage(existing, { admin, playerUsername })) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const removed = await deleteImage(id);
  if (!removed) {
    return NextResponse.json({ ok: false, error: "Image not found." }, { status: 404 });
  }
  return NextResponse.json({ ok: true });
}
