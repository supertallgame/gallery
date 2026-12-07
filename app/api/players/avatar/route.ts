import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import {
  avatarUrlFor,
  clearPlayerAvatar,
  setPlayerAvatar,
  toPublicPlayer,
} from "@/lib/player-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

export async function POST(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const username = await resolveEffectivePlayerUsername();
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const form = await request.formData();
  const file = form.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { ok: false, error: "Choose an image for your avatar." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  try {
    const buffer = Buffer.from(await file.arrayBuffer());
    const updated = await setPlayerAvatar({
      username,
      buffer,
      mimeType: file.type || "application/octet-stream",
    });
    return NextResponse.json(
      {
        ok: true,
        avatarUrl: avatarUrlFor(updated.username, updated.updatedAt),
        player: toPublicPlayer(updated),
      },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not save avatar.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}

export async function DELETE(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const username = await resolveEffectivePlayerUsername();
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }

  try {
    const updated = await clearPlayerAvatar(username);
    return NextResponse.json(
      { ok: true, avatarUrl: null, player: toPublicPlayer(updated) },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not remove avatar.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
