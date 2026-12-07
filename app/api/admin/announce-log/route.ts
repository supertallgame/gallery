import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { getPlayerAnnounceLog } from "@/lib/announce-log-store";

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

  if (!(await isAdminSession())) {
    return NextResponse.json(
      { ok: false, error: "Admin only.", needAdmin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const log = await getPlayerAnnounceLog();
  return NextResponse.json(
    { ok: true, ...log },
    { headers: noAiHeaders() },
  );
}
