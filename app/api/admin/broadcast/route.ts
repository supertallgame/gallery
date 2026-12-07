import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername } from "@/lib/admin-auth";
import { notifyAdminBroadcast } from "@/lib/notify-store";
import { listPlayers } from "@/lib/player-store";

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

  const admin = await getAdminUsername();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Admin only.", needAdmin: true },
      { status: 401, headers: noAiHeaders() },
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

  const players = await listPlayers();
  const sent = await notifyAdminBroadcast({
    adminUsername: admin,
    message,
    recipientUsernames: players.map((p) => p.username),
  });

  return NextResponse.json(
    { ok: true, sent },
    { headers: noAiHeaders() },
  );
}
