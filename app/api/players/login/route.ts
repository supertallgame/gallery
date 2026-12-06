import { NextResponse } from "next/server";
import {
  resolveAdminUsername,
  verifyAdminCredentials,
} from "@/lib/admin-auth";
import {
  createPlayerToken,
  FORGOT_PASSWORD_HINT,
  playerCookieOptions,
} from "@/lib/player-auth";
import { formatUntil } from "@/lib/moderation";
import {
  authenticatePlayer,
  ensureAdminPlayerAccount,
  isPlayerBanned,
} from "@/lib/player-store";

export const runtime = "nodejs";

export async function POST(request: Request) {
  let body: { username?: string; password?: string };
  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ ok: false, error: "Invalid request." }, { status: 400 });
  }

  const username = typeof body.username === "string" ? body.username : "";
  const password = typeof body.password === "string" ? body.password : "";

  let player = await authenticatePlayer(username, password);

  // Admins can open the player desk with their admin username + password
  if (!player && verifyAdminCredentials(username, password)) {
    const canonical = resolveAdminUsername(username) || username.trim();
    player = await ensureAdminPlayerAccount(canonical, password);
  }

  if (!player) {
    return NextResponse.json(
      {
        ok: false,
        error: "Username or password did not work.",
        hint: FORGOT_PASSWORD_HINT,
      },
      { status: 401 },
    );
  }

  if (isPlayerBanned(player)) {
    return NextResponse.json(
      {
        ok: false,
        error: `This account is banned until ${formatUntil(player.bannedUntil)}.`,
      },
      { status: 403 },
    );
  }

  const token = createPlayerToken(player.username);
  const res = NextResponse.json({ ok: true, username: player.username });
  const cookie = playerCookieOptions(token);
  res.cookies.set(cookie.name, cookie.value, {
    httpOnly: cookie.httpOnly,
    sameSite: cookie.sameSite,
    secure: cookie.secure,
    path: cookie.path,
    maxAge: cookie.maxAge,
  });
  return res;
}
