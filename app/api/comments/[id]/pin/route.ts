import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canPinCommentsOnImage } from "@/lib/image-access";
import { getImageById } from "@/lib/gallery-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  getCommentById,
  listCommentsForImage,
  setCommentPinned,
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

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const { id } = await context.params;
  const existing = await getCommentById(id);
  if (!existing) {
    return NextResponse.json(
      { ok: false, error: "Comment not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const image = await getImageById(existing.imageId);
  if (!image) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  if (!canPinCommentsOnImage(image, { admin, playerUsername })) {
    return NextResponse.json(
      { ok: false, error: "Only the artwork owner can pin comments." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  let body: { pinned?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  try {
    await setCommentPinned({
      commentId: id,
      pinned: Boolean(body.pinned),
      imageId: existing.imageId,
    });
    const comments = await listCommentsForImage(
      existing.imageId,
      playerUsername,
    );
    return NextResponse.json(
      { ok: true, comments },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not update pin.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
