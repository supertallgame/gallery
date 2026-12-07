import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { usernameKey } from "@/lib/player-auth";
import { findPlayerByUsername } from "@/lib/player-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  isSubscribed,
  toggleSubscription,
} from "@/lib/notify-store";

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
      { ok: true, signedIn: false, subscribed: false },
      { headers: noAiHeaders() },
    );
  }

  const url = new URL(request.url);
  const creator = (url.searchParams.get("creator") || "").trim();
  if (!creator) {
    return NextResponse.json(
      { ok: false, error: "Missing creator." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  if (usernameKey(me) === usernameKey(creator)) {
    return NextResponse.json(
      { ok: true, signedIn: true, subscribed: false, me, isSelf: true },
      { headers: noAiHeaders() },
    );
  }

  const subscribed = await isSubscribed(me, creator);
  return NextResponse.json(
    { ok: true, signedIn: true, subscribed, me, isSelf: false },
    { headers: noAiHeaders() },
  );
}

export async function POST(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }

  const me = await resolveEffectivePlayerUsername();
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Sign in to subscribe.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  let body: { creator?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const creator = (body.creator || "").trim();
  if (!creator) {
    return NextResponse.json(
      { ok: false, error: "Missing creator." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const account = await findPlayerByUsername(creator);
  if (!account) {
    return NextResponse.json(
      { ok: false, error: "That player was not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  try {
    const result = await toggleSubscription({
      subscriber: me,
      creator: account.username,
    });
    return NextResponse.json(
      { ok: true, ...result, creator: account.username },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not update subscription.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
