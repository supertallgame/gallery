import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername, isAdminSession } from "@/lib/admin-auth";
import {
  clearAdminFavoriteAllTime,
  clearAdminFavoriteThisWeek,
  getFeaturedPicks,
  setAdminFavoriteAllTime,
  setAdminFavoriteThisWeek,
} from "@/lib/featured-store";
import { getImageById } from "@/lib/gallery-store";
import { notifyFeatured } from "@/lib/notify-store";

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
  const picks = await getFeaturedPicks();
  return NextResponse.json({ ok: true, ...picks }, { headers: noAiHeaders() });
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

  let body: { action?: string; imageId?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const action = (body.action || "").trim();
  const imageId = (body.imageId || "").trim();

  try {
    if (action === "set_all_time" || action === "set_this_week") {
      if (!imageId) throw new Error("Image id is required.");
      const image = await getImageById(imageId);
      if (!image) throw new Error("Image not found.");
      const owner = (
        image.ownerUsername ||
        image.watermarkUsername ||
        ""
      ).trim();
      if (action === "set_all_time") {
        const pick = await setAdminFavoriteAllTime({ imageId, setBy: admin });
        if (owner) {
          await notifyFeatured({
            recipientUsername: owner,
            adminUsername: admin,
            imageId,
            imageTitle: image.title || "your frame",
            kind: "all_time",
          });
        }
        return NextResponse.json(
          { ok: true, pick },
          { headers: noAiHeaders() },
        );
      }
      const pick = await setAdminFavoriteThisWeek({ imageId, setBy: admin });
      if (owner) {
        await notifyFeatured({
          recipientUsername: owner,
          adminUsername: admin,
          imageId,
          imageTitle: image.title || "your frame",
          kind: "this_week",
        });
      }
      return NextResponse.json({ ok: true, pick }, { headers: noAiHeaders() });
    }

    if (action === "clear_all_time") {
      await clearAdminFavoriteAllTime();
      return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
    }
    if (action === "clear_this_week") {
      await clearAdminFavoriteThisWeek();
      return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
    }

    throw new Error("Unknown action.");
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not update featured.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
