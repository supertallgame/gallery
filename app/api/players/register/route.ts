import { NextResponse } from "next/server";
import {
  createPlayerToken,
  playerCookieOptions,
} from "@/lib/player-auth";
import { registerPlayer } from "@/lib/player-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  try {
    const player = await registerPlayer(
      typeof body.username === "string" ? body.username : "",
      typeof body.password === "string" ? body.password : "",
    );
    const token = createPlayerToken(player.username);
    const res = NextResponse.json({
      ok: true,
      username: player.username,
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
        error: e instanceof Error ? e.message : "Could not create account.",
      },
      { status: 400 },
    );
  }
}
