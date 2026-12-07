import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getActiveAnnouncement } from "@/lib/announce-store";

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

  const announcement = await getActiveAnnouncement();
  return NextResponse.json(
    {
      ok: true,
      announcement: announcement
        ? {
            id: announcement.id,
            message: announcement.message,
            createdAt: announcement.createdAt,
            createdBy: announcement.createdBy,
          }
        : null,
    },
    { headers: noAiHeaders() },
  );
}
