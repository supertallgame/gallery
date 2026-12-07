import { NextResponse } from "next/server";
import {
  createPlayerToken,
  playerCookieOptions,
} from "@/lib/player-auth";
import { renamePlayer } from "@/lib/player-store";
import { reassignPlayerUsername } from "@/lib/gallery-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";

export const runtime = "nodejs";

export async function PATCH(request: Request) {
  const current = await resolveEffectivePlayerUsername();
  if (!current) {
    return NextResponse.json({ ok: false, error: "Unauthorized." }, { status: 401 });
  }

  let body: { username?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  try {
    const updated = await renamePlayer(
      current,
      typeof body.username === "string" ? body.username : "",
    );
    await reassignPlayerUsername(current, updated.username);
    const token = createPlayerToken(updated.username);
    const res = NextResponse.json({
      ok: true,
      username: updated.username,
    });
    const cookie = playerCookieOptions(token);
    res.cookies.set(cookie.name, cookie.value, {
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
      path: cookie.path,
      maxAge: cookie.maxAge,
    });
    return res;
  } catch (e) {
    return NextResponse.json(
      {
        ok: false,
        error: e instanceof Error ? e.message : "Could not update settings.",
      },
      { status: 400 },
    );
  }
}
