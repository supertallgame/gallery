import { NextResponse } from "next/server";
import {
  adminCookieOptions,
  createAdminToken,
  resolveAdminUsername,
  verifyAdminCredentials,
} from "@/lib/admin-auth";
import {
  createPlayerToken,
  playerCookieOptions,
} from "@/lib/player-auth";
import { ensureAdminPlayerAccount } from "@/lib/player-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as { username?: string; password?: string };
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  if (!verifyAdminCredentials(username, password)) {
    return NextResponse.json(
      { ok: false, error: "Username or password did not work." },
      { status: 401 },
    );
  }

  const canonical = resolveAdminUsername(username) || username.trim();
  const player = await ensureAdminPlayerAccount(canonical, password);

  const token = createAdminToken(canonical);
  const playerToken = createPlayerToken(player.username);
  const res = NextResponse.json({
    ok: true,
    username: canonical,
    playerUsername: player.username,
  });
  const cookie = adminCookieOptions(token);
  res.cookies.set(cookie.name, cookie.value, {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: cookie.maxAge,
  });
  const playerCookie = playerCookieOptions(playerToken);
  res.cookies.set(playerCookie.name, playerCookie.value, {
    httpOnly: playerCookie.httpOnly,
    sameSite: playerCookie.sameSite,
    secure: playerCookie.secure,
    path: playerCookie.path,
    maxAge: playerCookie.maxAge,
  });
  return res;
}
