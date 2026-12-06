import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canPinCommentsOnImage, canViewImage } from "@/lib/image-access";
import { getImageById } from "@/lib/gallery-store";
import { notifyCommentReply } from "@/lib/notify-store";
import { usernameKey } from "@/lib/player-auth";
import { isUsernameBanned } from "@/lib/player-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  addComment,
  getCommentById,
  listCommentsForImage,
  type PublicComment,
} from "@/lib/social-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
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
  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  if (!image || !canViewImage(image, { admin, playerUsername })) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const comments = await listCommentsForImage(id, playerUsername);

  return NextResponse.json(
    {
      ok: true,
      comments,
      canPin: canPinCommentsOnImage(image, { admin, playerUsername }),
      signedIn: Boolean(playerUsername),
      username: playerUsername,
    },
    { headers: noAiHeaders() },
  );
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
      { ok: false, error: "Sign in to comment.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  if (await isUsernameBanned(username)) {
    return NextResponse.json(
      { ok: false, error: "This account is banned and cannot comment." },
      { status: 403, headers: noAiHeaders() },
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

  let body: { body?: string; parentId?: string | null };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  try {
    const requestedParentId =
      typeof body.parentId === "string" && body.parentId.trim()
        ? body.parentId.trim()
        : null;
    let parentAuthor: string | null = null;
    if (requestedParentId) {
      const parent = await getCommentById(requestedParentId);
      if (parent && parent.imageId === id) {
        parentAuthor = parent.authorUsername;
      }
    }

    const created = await addComment({
      imageId: id,
      parentId: requestedParentId,
      authorUsername: username,
      body: typeof body.body === "string" ? body.body : "",
    });

    if (
      parentAuthor &&
      usernameKey(parentAuthor) !== usernameKey(username)
    ) {
      await notifyCommentReply({
        recipientUsername: parentAuthor,
        actorUsername: username,
        imageId: id,
        imageTitle: image.title || "a frame",
        commentId: created.id,
      });
    }

    const comments = await listCommentsForImage(id, username);
    return NextResponse.json(
      {
        ok: true,
        commentId: created.id,
        comments,
        canPin: canPinCommentsOnImage(image, {
          admin,
          playerUsername: username,
        }),
      },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not post comment.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}

export type { PublicComment };
