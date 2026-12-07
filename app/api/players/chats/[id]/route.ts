import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import {
  addChatMessage,
  getChatById,
  listMessages,
  markChatRead,
  unreadForViewer,
} from "@/lib/chat-store";
import { usernameKey } from "@/lib/player-auth";
import { resolveEffectivePlayerUsername } from "@/lib/session";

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

  const me = await resolveEffectivePlayerUsername();
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Sign in first.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  const thread = await getChatById(id);
  if (!thread || usernameKey(thread.playerUsername) !== usernameKey(me)) {
    return NextResponse.json(
      { ok: false, error: "Chat not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }
  if (thread.closedAt) {
    return NextResponse.json(
      { ok: false, error: "This chat was closed." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  await markChatRead({ chatId: thread.id, asAdmin: false });
  const refreshed = (await getChatById(thread.id))!;
  const messages = await listMessages(thread.id);
  return NextResponse.json(
    {
      ok: true,
      chat: refreshed,
      messages,
      unread: unreadForViewer(refreshed, messages, false),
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

  const me = await resolveEffectivePlayerUsername();
  if (!me) {
    return NextResponse.json(
      { ok: false, error: "Sign in first.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const { id } = await context.params;
  const thread = await getChatById(id);
  if (!thread || usernameKey(thread.playerUsername) !== usernameKey(me)) {
    return NextResponse.json(
      { ok: false, error: "Chat not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  let body: { body?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  try {
    const result = await addChatMessage({
      chatId: thread.id,
      authorUsername: me,
      fromAdmin: false,
      body: typeof body.body === "string" ? body.body : "",
    });
    return NextResponse.json(
      { ok: true, chat: result.thread, message: result.message },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not send.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
