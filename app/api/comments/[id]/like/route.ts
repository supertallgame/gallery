import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import { toggleCommentLike } from "@/lib/social-store";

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
      { ok: false, error: "Sign in to like comments.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  try {
    const comment = await toggleCommentLike(id, username);
    const likedByMe = comment.likedBy.some(
      (u) => u.trim().toLowerCase() === username.trim().toLowerCase(),
    );
    return NextResponse.json(
      {
        ok: true,
        likeCount: comment.likedBy.length,
        likedByMe,
      },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Comment not found.",
      },
      { status: 404, headers: noAiHeaders() },
    );
  }
}
