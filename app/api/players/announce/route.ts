import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { appendPlayerAnnounceLog } from "@/lib/announce-log-store";
import {
  countSubscribers,
  notifyCreatorAnnouncement,
} from "@/lib/notify-store";
import { isUsernameBanned } from "@/lib/player-store";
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
      { ok: false, error: "Sign in to announce.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  if (await isUsernameBanned(username)) {
    return NextResponse.json(
      { ok: false, error: "Banned accounts cannot send announcements." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  let body: { message?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const message = (body.message || "").trim().slice(0, 500);
  if (message.length < 4) {
    return NextResponse.json(
      { ok: false, error: "Write a short announcement first." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const subscribers = await countSubscribers(username);
  if (subscribers < 1) {
    return NextResponse.json(
      {
        ok: false,
        error: "You need at least one subscriber to send an announcement.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const sent = await notifyCreatorAnnouncement({
    creatorUsername: username,
    message,
  });
  await appendPlayerAnnounceLog({
    username,
    message,
    recipientCount: sent,
  });

  return NextResponse.json(
    { ok: true, sent, subscriberCount: subscribers },
    { headers: noAiHeaders() },
  );
}
