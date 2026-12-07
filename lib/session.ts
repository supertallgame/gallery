import { getAdminUsername } from "@/lib/admin-auth";
import { getPlayerUsername } from "@/lib/player-auth";
import { ensurePlayerShell } from "@/lib/player-store";

/**
 * Player cookie first; if missing, fall back to the signed-in admin username
 * so staff are already on the player desk / their wall.
 */
export async function resolveEffectivePlayerUsername(): Promise<string | null> {
  const fromPlayer = await getPlayerUsername();
  if (fromPlayer) return fromPlayer;
  const admin = await getAdminUsername();
  if (!admin) return null;
  await ensurePlayerShell(admin);
  return admin;
}
