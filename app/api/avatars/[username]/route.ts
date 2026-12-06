import { promises as fs } from "fs";
import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { letterAvatarSvg, resolveAvatarFile } from "@/lib/player-store";

export const runtime = "nodejs";

function letterResponse(username: string) {
  const body = letterAvatarSvg(username);
  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "image/svg+xml; charset=utf-8",
      "Cache-Control": "public, max-age=60",
      "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
      "X-Gallery-Avatar": "letter",
    },
  });
}

export async function GET(
  request: Request,
  context: { params: Promise<{ username: string }> },
) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      {
        status: 403,
        headers: {
          "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
          "Cache-Control": "no-store",
        },
      },
    );
  }

  const { username: raw } = await context.params;
  const username = decodeURIComponent(raw || "").trim();
  if (!username) {
    return new NextResponse(null, { status: 404 });
  }

  const file = await resolveAvatarFile(username);
  if (!file) {
    return letterResponse(username);
  }

  try {
    const buf = await fs.readFile(file.absolutePath);
    return new NextResponse(buf, {
      status: 200,
      headers: {
        "Content-Type": "image/jpeg",
        "Cache-Control": "public, max-age=60, must-revalidate",
        "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
        "X-Gallery-Avatar": "photo",
        ETag: `"${file.updatedAt}"`,
      },
    });
  } catch {
    return letterResponse(username);
  }
}
