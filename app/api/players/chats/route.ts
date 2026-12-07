import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import {
  listMessages,
  listOpenChatsForPlayer,
  unreadForViewer,
} from "@/lib/chat-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";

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
      { ok: true, signedIn: false, chats: [], unread: 0 },
      { headers: noAiHeaders() },
    );
  }

  const threads = await listOpenChatsForPlayer(me);
  let unreadTotal = 0;
  const chats = await Promise.all(
    threads.map(async (t) => {
      const messages = await listMessages(t.id);
      const unread = unreadForViewer(t, messages, false);
      unreadTotal += unread;
      return {
        ...t,
        preview: messages[messages.length - 1]?.body || "",
        unread,
        messageCount: messages.length,
      };
    }),
  );

  return NextResponse.json(
    { ok: true, signedIn: true, chats, unread: unreadTotal },
    { headers: noAiHeaders() },
  );
}
