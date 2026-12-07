import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername } from "@/lib/admin-auth";
import {
  listChatsForAdmin,
  listMessages,
  startAdminChat,
  unreadForViewer,
} from "@/lib/chat-store";
import { notifyAdminChatStarted } from "@/lib/notify-store";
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

  const admin = await getAdminUsername();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Admin only.", needAdmin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const url = new URL(request.url);
  const includeClosed = url.searchParams.get("closed") === "1";
  const threads = await listChatsForAdmin(admin, { includeClosed });
  const chats = await Promise.all(
    threads.map(async (t) => {
      const messages = await listMessages(t.id);
      return {
        ...t,
        preview: messages[messages.length - 1]?.body || "",
        unread: unreadForViewer(t, messages, true),
        messageCount: messages.length,
      };
    }),
  );

  return NextResponse.json(
    { ok: true, chats },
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

  const admin = await getAdminUsername();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Admin only.", needAdmin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  let body: { playerUsername?: string; message?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const playerUsername = (body.playerUsername || "").trim();
  if (!playerUsername) {
    return NextResponse.json(
      { ok: false, error: "Choose a player." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const player = await findPlayerByUsername(playerUsername);
  if (!player) {
    return NextResponse.json(
      { ok: false, error: "That player was not found." },
      { status: 404, headers: noAiHeaders() },
    );
  }

  try {
    const { thread, message } = await startAdminChat({
      adminUsername: admin,
      playerUsername: player.username,
      openingMessage: body.message,
    });
    try {
      await notifyAdminChatStarted({
        recipientUsername: player.username,
        adminUsername: admin,
        chatId: thread.id,
      });
    } catch {
      /* chat is open even if the Alert fails */
    }
    return NextResponse.json(
      { ok: true, chat: thread, message },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not start chat.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
