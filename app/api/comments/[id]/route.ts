import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canPinCommentsOnImage } from "@/lib/image-access";
import { getImageById } from "@/lib/gallery-store";
import { usernameKey } from "@/lib/player-auth";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  deleteComment,
  getCommentById,
  listCommentsForImage,
} from "@/lib/social-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  if (!playerUsername && !admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  const existing = await getCommentById(id);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Comment not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const image = await getImageById(existing.imageId);
  const isAuthor =
    playerUsername &&
    usernameKey(existing.authorUsername) === usernameKey(playerUsername);
  const isOwner =
    image && canPinCommentsOnImage(image, { admin, playerUsername });

  if (!isAuthor && !isOwner && !admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  await deleteComment(id);
  const comments = await listCommentsForImage(
    existing.imageId,
    playerUsername,
  );
  return NextResponse.json(
    { ok: true, comments },
    { headers: noAiHeaders() },
  );
}
