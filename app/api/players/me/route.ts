import { NextResponse } from "next/server";
import { getAdminUsername } from "@/lib/admin-auth";
import {
  createPlayerToken,
  getPlayerUsername,
  playerCookieOptions,
} from "@/lib/player-auth";
import {
  ensurePlayerShell,
  findPlayerByUsername,
  publicAvatarUrl,
} from "@/lib/player-store";

export const runtime = "nodejs";

export async function GET() {
  let username = await getPlayerUsername();
  let attachPlayerCookie = false;

  if (!username) {
    const admin = await getAdminUsername();
    if (admin) {
      username = admin;
      attachPlayerCookie = true;
    }
  }

  if (!username) {
    return NextResponse.json({ ok: true, player: false, username: null });
  }

  const account =
    (await findPlayerByUsername(username)) ||
    (await ensurePlayerShell(username));

  const avatarUrl = await publicAvatarUrl(account.username);

  const res = NextResponse.json({
    ok: true,
    player: true,
    username: account.username,
    warnings: account.warnings,
    warningCount: account.warnings.length,
    avatarUrl,
  });

  if (attachPlayerCookie) {
    const cookie = playerCookieOptions(createPlayerToken(account.username));
    res.cookies.set(cookie.name, cookie.value, {
      httpOnly: cookie.httpOnly,
      sameSite: cookie.sameSite,
      secure: cookie.secure,
      path: cookie.path,
      maxAge: cookie.maxAge,
    });
  }

  return res;
}
