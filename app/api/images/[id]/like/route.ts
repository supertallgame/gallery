import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canViewImage, isFrameOwner } from "@/lib/image-access";
import { getImageById } from "@/lib/gallery-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  getImageLikeStats,
  toggleImageLike,
} from "@/lib/social-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const username = await resolveEffectivePlayerUsername();
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "Sign in to like frames.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  const image = await getImageById(id);
  const admin = await isAdminSession();
  if (!image || !canViewImage(image, { admin, playerUsername: username })) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const statsBefore = await getImageLikeStats(id, username);
  if (
    isFrameOwner(image, { admin, playerUsername: username }) &&
    !statsBefore.likedByMe
  ) {
    return NextResponse.json(
      { ok: false, error: "You cannot like your own frame." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const stats = await toggleImageLike(id, username);
  return NextResponse.json(
    { ok: true, ...stats },
    { headers: noAiHeaders() },
  );
}
