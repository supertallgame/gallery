import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername, isAdminSession } from "@/lib/admin-auth";
import {
  clearActiveAnnouncement,
  getActiveAnnouncement,
  listAnnouncements,
  publishAnnouncement,
} from "@/lib/announce-store";

export const runtime = "nodejs";

function noAiHeaders(): HeadersInit {
  return {
    "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
    "Cache-Control": "no-store",
  };
}

async function requireAdmin() {
  if (!(await isAdminSession())) return null;
  return (await getAdminUsername()) || "admin";
}

export async function GET(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }
  if (!(await requireAdmin())) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }
  const [active, history] = await Promise.all([
    getActiveAnnouncement(),
    listAnnouncements(12),
  ]);
  return NextResponse.json(
    { ok: true, active, history },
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
  const admin = await requireAdmin();
  if (!admin) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }

  let body: { message?: string } = {};
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  try {
    const announcement = await publishAnnouncement({
      message: typeof body.message === "string" ? body.message : "",
      createdBy: admin,
    });
    return NextResponse.json(
      { ok: true, announcement },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not publish.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}

export async function DELETE(request: Request) {
  if (isAiOrScraperAgent(request.headers.get("user-agent"))) {
    return NextResponse.json(
      { ok: false, error: "Forbidden." },
      { status: 403, headers: noAiHeaders() },
    );
  }
  if (!(await requireAdmin())) {
    return NextResponse.json(
      { ok: false, error: "Unauthorized." },
      { status: 401, headers: noAiHeaders() },
    );
  }
  await clearActiveAnnouncement();
  return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
}
