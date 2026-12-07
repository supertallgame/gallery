import { NextResponse } from "next/server";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { getAdminUsername, isAdminSession } from "@/lib/admin-auth";
import {
  clearImageForcedPrivate,
  getImageById,
  listForcedPrivateImages,
  setImageForcedPrivate,
} from "@/lib/gallery-store";
import {
  formatUntil,
  isUntilActive,
  parsePositiveDays,
  untilDaysFromNow,
} from "@/lib/moderation";
import {
  notifyAdminAccountPrivate,
  notifyAdminForcePrivate,
} from "@/lib/notify-store";
import {
  clearPlayerAccountPrivate,
  clearPlayerBan,
  findPlayerByUsername,
  isReservedUsername,
  listModeratedPlayers,
  setPlayerAccountPrivate,
  setPlayerBan,
  toPublicPlayer,
} from "@/lib/player-store";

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

  const [images, players] = await Promise.all([
    listForcedPrivateImages(),
    listModeratedPlayers(),
  ]);

  return NextResponse.json(
    {
      ok: true,
      forcedPrivateImages: images
        .filter((img) => isUntilActive(img.forcedPrivateUntil))
        .map((img) => ({
          id: img.id,
          title: img.title,
          scope: img.scope,
          ownerUsername: img.ownerUsername || img.watermarkUsername,
          forcedPrivateUntil: img.forcedPrivateUntil,
          forcedPrivateBy: img.forcedPrivateBy,
          forcedPrivateAt: img.forcedPrivateAt,
          untilLabel: formatUntil(img.forcedPrivateUntil),
        })),
      moderatedPlayers: players.map((p) => ({
        ...p,
        banActive: isUntilActive(p.bannedUntil),
        accountPrivateActive: isUntilActive(p.accountPrivateUntil),
        banUntilLabel: formatUntil(p.bannedUntil),
        accountPrivateUntilLabel: formatUntil(p.accountPrivateUntil),
      })),
    },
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

  let body: {
    action?: string;
    imageId?: string;
    username?: string;
    days?: number;
    forever?: boolean;
  };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const action = (body.action || "").trim();

  try {
    if (action === "force_private_image") {
      const imageId = (body.imageId || "").trim();
      if (!imageId) throw new Error("Image id is required.");
      const image = await getImageById(imageId);
      if (!image) throw new Error("Image not found.");
      const until = body.forever
        ? "forever"
        : untilDaysFromNow(parsePositiveDays(body.days, 3650));
      const updated = await setImageForcedPrivate({
        id: imageId,
        until,
        by: admin,
      });
      const untilLabel = formatUntil(until);
      const owner = (
        image.ownerUsername ||
        image.watermarkUsername ||
        ""
      ).trim();
      if (owner) {
        await notifyAdminForcePrivate({
          recipientUsername: owner,
          adminUsername: admin,
          imageId,
          imageTitle: image.title || "your frame",
          untilLabel,
        });
      }
      return NextResponse.json(
        {
          ok: true,
          image: updated
            ? {
                id: updated.id,
                forcedPrivateUntil: updated.forcedPrivateUntil,
                untilLabel,
              }
            : null,
        },
        { headers: noAiHeaders() },
      );
    }

    if (action === "account_private") {
      const username = (body.username || "").trim();
      if (!username) throw new Error("Username is required.");
      if (isReservedUsername(username)) {
        throw new Error("Cannot hide an admin account wall this way.");
      }
      const player = await findPlayerByUsername(username);
      if (!player) throw new Error("Player not found.");
      const days = parsePositiveDays(body.days, 7);
      const until = untilDaysFromNow(days);
      const updated = await setPlayerAccountPrivate({
        username: player.username,
        until,
        by: admin,
      });
      await notifyAdminAccountPrivate({
        recipientUsername: player.username,
        adminUsername: admin,
        untilLabel: formatUntil(until),
      });
      return NextResponse.json(
        { ok: true, player: toPublicPlayer(updated) },
        { headers: noAiHeaders() },
      );
    }

    if (action === "ban") {
      const username = (body.username || "").trim();
      if (!username) throw new Error("Username is required.");
      if (isReservedUsername(username)) {
        throw new Error("Cannot ban an admin username.");
      }
      const player = await findPlayerByUsername(username);
      if (!player) throw new Error("Player not found.");
      const days = parsePositiveDays(body.days, 3650);
      const updated = await setPlayerBan({
        username: player.username,
        until: untilDaysFromNow(days),
        by: admin,
      });
      return NextResponse.json(
        { ok: true, player: toPublicPlayer(updated) },
        { headers: noAiHeaders() },
      );
    }

    throw new Error("Unknown moderation action.");
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Moderation failed.",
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

  let body: { action?: string; imageId?: string; username?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json(
      { ok: false, error: "Invalid request." },
      { status: 400, headers: noAiHeaders() },
    );
  }

  const action = (body.action || "").trim();

  try {
    if (action === "revoke_force_private_image") {
      const imageId = (body.imageId || "").trim();
      if (!imageId) throw new Error("Image id is required.");
      const updated = await clearImageForcedPrivate(imageId);
      if (!updated) throw new Error("Image not found.");
      return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
    }

    if (action === "revoke_account_private") {
      const username = (body.username || "").trim();
      if (!username) throw new Error("Username is required.");
      await clearPlayerAccountPrivate(username);
      return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
    }

    if (action === "revoke_ban") {
      const username = (body.username || "").trim();
      if (!username) throw new Error("Username is required.");
      await clearPlayerBan(username);
      return NextResponse.json({ ok: true }, { headers: noAiHeaders() });
    }

    throw new Error("Unknown revoke action.");
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not revoke.",
      },
      { status: 400, headers: noAiHeaders() },
    );
  }
}
