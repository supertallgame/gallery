import { NextResponse } from "next/server";
import { isAdminSession } from "@/lib/admin-auth";
import { listPlayers } from "@/lib/player-store";
import { listImages } from "@/lib/gallery-store";

export const runtime = "nodejs";

export async function GET() {
  if (!(await isAdminSession())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const players = await listPlayers();
  const frames = await listImages({ scope: "player" });
  const counts = new Map<string, number>();
  for (const frame of frames) {
    const key = frame.ownerUsername.trim().toLowerCase();
    if (!key) continue;
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return NextResponse.json({
    ok: true,
    players: players.map((p) => ({
      ...p,
      frameCount: counts.get(p.username.trim().toLowerCase()) || 0,
    })),
  });
}
