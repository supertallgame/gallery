import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername } from "@/lib/admin-auth";
import {
  addChatMessage,
  getChatById,
  listMessages,
  markChatRead,
  setChatClosed,
  unreadForViewer,
} from "@/lib/chat-store";
import { usernameKey } from "@/lib/player-auth";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

async function requireAdminThread(id: string) {
  const admin = await getAdminUsername();
  if (!admin) return { error: "Admin only." as const, status: 401 as const };
  const thread = await getChatById(id);
  if (!thread) return { error: "Chat not found." as const, status: 404 as const };
  if (usernameKey(thread.adminUsername) !== usernameKey(admin)) {
    return { error: "Chat not found." as const, status: 404 as const };
  }
  return { admin, thread };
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
  const gate = await requireAdminThread(id);
  if ("error" in gate && !("thread" in gate)) {
    return NextResponse.json(
      {
        ok: false,
        error: gate.error,
        needAdmin: gate.status === 401,
      },
      { status: gate.status, headers: noAiHeaders() },
    );
  }

  const { thread } = gate as {
    admin: string;
    thread: NonNullable<Awaited<ReturnType<typeof getChatById>>>;
  };
  await markChatRead({ chatId: thread.id, asAdmin: true });
  const refreshed = (await getChatById(thread.id))!;
  const messages = await listMessages(thread.id);
  return NextResponse.json(
    {
      ok: true,
      chat: refreshed,
      messages,
      unread: unreadForViewer(refreshed, messages, true),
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

  const { id } = await context.params;
  const gate = await requireAdminThread(id);
  if ("error" in gate && !("thread" in gate)) {
    return NextResponse.json(
      {
        ok: false,
        error: gate.error,
        needAdmin: gate.status === 401,
      },
      { status: gate.status, headers: noAiHeaders() },
    );
  }
  const { admin, thread } = gate as {
    admin: string;
    thread: NonNullable<Awaited<ReturnType<typeof getChatById>>>;
  };

  let body: { body?: string; close?: boolean; reopen?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  if (body.close || body.reopen) {
    const updated = await setChatClosed(thread.id, Boolean(body.close));
    return NextResponse.json(
      { ok: true, chat: updated },
      { headers: noAiHeaders() },
    );
  }

  try {
    const result = await addChatMessage({
      chatId: thread.id,
      authorUsername: admin,
      fromAdmin: true,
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
