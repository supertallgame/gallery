import { NextResponse } from "next/server";
import { getAdminUsername, isAdminSession } from "@/lib/admin-auth";
import { deleteImagesByOwner } from "@/lib/gallery-store";
import {
  addPlayerWarning,
  deletePlayer,
  findPlayerById,
} from "@/lib/player-store";

export const runtime = "nodejs";

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  let body: { message?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  try {
    const createdBy = (await getAdminUsername()) || "admin";
    const player = await addPlayerWarning({
      playerId: id,
      message: typeof body.message === "string" ? body.message : "",
      createdBy,
    });
    return NextResponse.json({ ok: true, player });
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not warn player.",
      },
      { status: 400 },
    );
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  if (!(await isAdminSession())) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  const { id } = await context.params;
  const existing = await findPlayerById(id);
  if (!existing) {
    return NextResponse.json({ ok: false, error: "Player not found." }, { status: 404 });
  }

  const url = new URL(request.url);
  const keepFrames = url.searchParams.get("keepFrames") === "1";

  const removed = await deletePlayer(id);
  if (!removed) {
    return NextResponse.json({ ok: false, error: "Player not found." }, { status: 404 });
  }

  let deletedFrames = 0;
  if (!keepFrames) {
    deletedFrames = await deleteImagesByOwner(removed.username);
  }

  return NextResponse.json({
    ok: true,
    username: removed.username,
    deletedFrames,
  });
}
