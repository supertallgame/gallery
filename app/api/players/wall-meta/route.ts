import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { countSubscribers } from "@/lib/notify-store";
import { findPlayerByUsername } from "@/lib/player-store";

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

  const url = new URL(request.url);
  const username = (url.searchParams.get("username") || "").trim();
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "Missing username." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const player = await findPlayerByUsername(username);
  if (!player) {
    return NextResponse.json(
      { ok: false, error: "Player not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  const subscriberCount = await countSubscribers(player.username);
  return NextResponse.json(
    {
      ok: true,
      username: player.username,
      subscriberCount,
    },
    { headers: noAiHeaders() },
  );
}
