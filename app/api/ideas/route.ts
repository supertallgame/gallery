import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import {
  countUnreadIdeas,
  listIdeas,
  submitIdea,
  updateIdea,
} from "@/lib/ideas-store";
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

  if (!(await isAdminSession())) {
    return NextResponse.json(
      { ok: false, error: "Admin only.", needAdmin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  const url = new URL(request.url);
  const includeArchived = url.searchParams.get("archived") === "1";
  const ideas = await listIdeas({ includeArchived, limit: 150 });
  const unread = await countUnreadIdeas();
  return NextResponse.json(
    { ok: true, ideas, unread },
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

  const username = await resolveEffectivePlayerUsername();
  if (!username) {
    return NextResponse.json(
      { ok: false, error: "Sign in to send an idea.", needLogin: true },
      { status: 401, headers: noAiHeaders() },
    );
  }

  let body: { body?: string; id?: string; read?: boolean; archived?: boolean };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  // Admin updates (mark read / archive) share this route when an id is present.
  if (body.id) {
    if (!(await isAdminSession())) {
      return NextResponse.json(
        { ok: false, error: "Admin only.", needAdmin: true },
        { status: 401, headers: noAiHeaders() },
      );
    }
    const updated = await updateIdea(body.id, {
      read: body.read,
      archived: body.archived,
    });
    if (!updated) {
      return NextResponse.json(
        { ok: false, error: "Idea not found." },
        { status: 404, headers: noAiHeaders() },
      );
    }
    return NextResponse.json(
      { ok: true, idea: updated },
      { headers: noAiHeaders() },
    );
  }

  try {
    const idea = await submitIdea({
      username,
      body: typeof body.body === "string" ? body.body : "",
    });
    return NextResponse.json(
      { ok: true, idea },
      { headers: noAiHeaders() },
    );
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not send idea.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
