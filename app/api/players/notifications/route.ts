import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { resolveEffectivePlayerUsername } from "@/lib/session";
import {
  listNotifications,
  markNotificationsRead,
  unreadCount,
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
      { ok: true, signedIn: false, unread: 0, notifications: [] },
      { headers: noAiHeaders() },
    );
  }

  const url = new URL(request.url);
  const unreadOnly = url.searchParams.get("unread") === "1";
  const [notifications, unread] = await Promise.all([
    listNotifications(me, { unreadOnly, limit: 40 }),
    unreadCount(me),
  ]);

  return NextResponse.json(
    { ok: true, signedIn: true, unread, notifications },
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
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }

  let body: { ids?: string[]; all?: boolean } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    body = { all: true };
  }

  const changed = await markNotificationsRead(
    me,
    body.all ? undefined : body.ids,
  );
  const unread = await unreadCount(me);
  return NextResponse.json(
    { ok: true, marked: changed, unread },
    { headers: noAiHeaders() },
  );
}
