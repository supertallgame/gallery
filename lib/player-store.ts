import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { configuredUsernames } from "@/lib/admin-auth";
import { isUntilActive } from "@/lib/moderation";
import {
  hashPassword,
  isValidUsername,
  normalizeUsername,
  usernameKey,
  verifyPassword,
} from "@/lib/player-auth";

export type PlayerWarning = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
};

export type PlayerAccount = {
  id: string;
  username: string;
  passwordHash: string;
  createdAt: string;
  updatedAt: string;
  warnings: PlayerWarning[];
  /** Stored under DATA_DIR/avatars — shared for player + admin of same name */
  avatarFilename: string | null;
  /** ISO expiry while the player's public wall / frames are hidden */
  accountPrivateUntil: string | null;
  accountPrivateBy: string | null;
  /** ISO expiry while the account cannot sign in or post */
  bannedUntil: string | null;
  bannedBy: string | null;
};

export type PublicPlayer = {
  id: string;
  username: string;
  createdAt: string;
  updatedAt: string;
  warnings: PlayerWarning[];
  warningCount: number;
  avatarUrl: string | null;
  accountPrivateUntil: string | null;
  accountPrivateBy: string | null;
  bannedUntil: string | null;
  bannedBy: string | null;
};

type PlayersFile = { players: PlayerAccount[] };

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function playersPath(): string {
  return path.join(dataRoot(), "players.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

function normalizePlayer(
  raw: Partial<PlayerAccount> & { id?: string; username?: string },
): PlayerAccount | null {
  if (!raw?.id || !raw.username || !raw.passwordHash) return null;
  const createdAt = raw.createdAt || new Date().toISOString();
  const warnings = Array.isArray(raw.warnings)
    ? raw.warnings
        .filter(
          (w) =>
            w &&
            typeof w.id === "string" &&
            typeof w.message === "string" &&
            typeof w.createdAt === "string",
        )
        .map((w) => ({
          id: w.id,
          message: String(w.message).slice(0, 1000),
          createdAt: w.createdAt,
          createdBy: String(w.createdBy || "admin").slice(0, 64),
        }))
    : [];
  return {
    id: raw.id,
    username: String(raw.username).slice(0, 64),
    passwordHash: raw.passwordHash,
    createdAt,
    updatedAt: raw.updatedAt || createdAt,
    warnings,
    avatarFilename:
      typeof raw.avatarFilename === "string" && raw.avatarFilename.trim()
        ? raw.avatarFilename.trim().slice(0, 180)
        : null,
    accountPrivateUntil:
      typeof raw.accountPrivateUntil === "string" &&
      raw.accountPrivateUntil.trim()
        ? raw.accountPrivateUntil.trim().slice(0, 64)
        : null,
    accountPrivateBy:
      typeof raw.accountPrivateBy === "string" && raw.accountPrivateBy.trim()
        ? raw.accountPrivateBy.trim().slice(0, 64)
        : null,
    bannedUntil:
      typeof raw.bannedUntil === "string" && raw.bannedUntil.trim()
        ? raw.bannedUntil.trim().slice(0, 64)
        : null,
    bannedBy:
      typeof raw.bannedBy === "string" && raw.bannedBy.trim()
        ? raw.bannedBy.trim().slice(0, 64)
        : null,
  };
}

export function avatarsDir(): string {
  return path.join(dataRoot(), "avatars");
}

export function avatarUrlFor(
  username: string,
  updatedAt?: string,
): string {
  const q = updatedAt ? `?v=${encodeURIComponent(updatedAt)}` : "";
  return `/api/avatars/${encodeURIComponent(username)}${q}`;
}

async function readPlayers(): Promise<PlayersFile> {
  await ensureParent();
  try {
    const raw = await fs.readFile(playersPath(), "utf8");
    const parsed = JSON.parse(raw) as PlayersFile;
    if (!parsed || !Array.isArray(parsed.players)) return { players: [] };
    return {
      players: parsed.players
        .map((p) => normalizePlayer(p))
        .filter((p): p is PlayerAccount => Boolean(p)),
    };
  } catch {
    return { players: [] };
  }
}

async function writePlayers(file: PlayersFile) {
  await ensureParent();
  await fs.writeFile(playersPath(), JSON.stringify(file, null, 2), "utf8");
}

export function toPublicPlayer(player: PlayerAccount): PublicPlayer {
  return {
    id: player.id,
    username: player.username,
    createdAt: player.createdAt,
    updatedAt: player.updatedAt,
    warnings: player.warnings,
    warningCount: player.warnings.length,
    avatarUrl: player.avatarFilename
      ? avatarUrlFor(player.username, player.updatedAt)
      : null,
    accountPrivateUntil: player.accountPrivateUntil,
    accountPrivateBy: player.accountPrivateBy,
    bannedUntil: player.bannedUntil,
    bannedBy: player.bannedBy,
  };
}

export function isPlayerBanned(player: PlayerAccount): boolean {
  return isUntilActive(player.bannedUntil);
}

export function isPlayerAccountPrivate(player: PlayerAccount): boolean {
  return isUntilActive(player.accountPrivateUntil);
}

export async function isUsernameBanned(username: string): Promise<boolean> {
  const player = await findPlayerByUsername(username);
  return player ? isPlayerBanned(player) : false;
}

export async function isUsernameAccountPrivate(
  username: string,
): Promise<boolean> {
  const player = await findPlayerByUsername(username);
  return player ? isPlayerAccountPrivate(player) : false;
}

export function isReservedUsername(username: string): boolean {
  const key = usernameKey(username);
  return configuredUsernames().some((u) => usernameKey(u) === key);
}

export async function findPlayerByUsername(
  username: string,
): Promise<PlayerAccount | null> {
  const key = usernameKey(username);
  const file = await readPlayers();
  return file.players.find((p) => usernameKey(p.username) === key) || null;
}

export async function findPlayerById(id: string): Promise<PlayerAccount | null> {
  if (!id) return null;
  const file = await readPlayers();
  return file.players.find((p) => p.id === id) || null;
}

export async function listPlayers(): Promise<PublicPlayer[]> {
  const file = await readPlayers();
  return file.players
    .map(toPublicPlayer)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function usernameTaken(username: string): Promise<boolean> {
  if (isReservedUsername(username)) return true;
  return Boolean(await findPlayerByUsername(username));
}

export async function registerPlayer(
  usernameRaw: string,
  password: string,
): Promise<PlayerAccount> {
  const username = normalizeUsername(usernameRaw);
  if (!isValidUsername(username)) {
    throw new Error(
      "Username must be 3–32 characters: letters, numbers, _ or -.",
    );
  }
  if (!password || password.length < 4) {
    throw new Error("Password must be at least 4 characters.");
  }
  if (isReservedUsername(username)) {
    throw new Error(
      "That name is reserved for admins. Sign in at /admin or /players/login with the admin password.",
    );
  }
  if (await findPlayerByUsername(username)) {
    throw new Error("That username is already taken.");
  }

  const now = new Date().toISOString();
  const player: PlayerAccount = {
    id: randomUUID(),
    username,
    passwordHash: hashPassword(password),
    createdAt: now,
    updatedAt: now,
    warnings: [],
    avatarFilename: null,
    accountPrivateUntil: null,
    accountPrivateBy: null,
    bannedUntil: null,
    bannedBy: null,
  };
  const file = await readPlayers();
  file.players.push(player);
  await writePlayers(file);
  return player;
}

export async function authenticatePlayer(
  usernameRaw: string,
  password: string,
): Promise<PlayerAccount | null> {
  const player = await findPlayerByUsername(usernameRaw);
  if (!player) return null;
  if (!verifyPassword(password, player.passwordHash)) return null;
  return player;
}

/** Create an empty player row for an admin username if one does not exist yet. */
export async function ensurePlayerShell(
  usernameRaw: string,
): Promise<PlayerAccount> {
  const username = normalizeUsername(usernameRaw);
  const existing = await findPlayerByUsername(username);
  if (existing) return existing;

  const now = new Date().toISOString();
  const player: PlayerAccount = {
    id: randomUUID(),
    username,
    // Placeholder until the next admin login syncs the real password.
    passwordHash: hashPassword(randomUUID()),
    createdAt: now,
    updatedAt: now,
    warnings: [],
    avatarFilename: null,
    accountPrivateUntil: null,
    accountPrivateBy: null,
    bannedUntil: null,
    bannedBy: null,
  };
  const file = await readPlayers();
  file.players.push(player);
  await writePlayers(file);
  return player;
}

/**
 * Admins always get a matching player account (same username) so they can
 * hang frames on the player wall. Password stays in sync with the admin door.
 */
export async function ensureAdminPlayerAccount(
  usernameRaw: string,
  password: string,
): Promise<PlayerAccount> {
  const username = normalizeUsername(usernameRaw);
  if (!isValidUsername(username)) {
    throw new Error(
      "Username must be 3–32 characters: letters, numbers, _ or -.",
    );
  }
  if (!password) {
    throw new Error("Password is required.");
  }

  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(username),
  );
  const now = new Date().toISOString();

  if (idx >= 0) {
    const current = file.players[idx];
    // Keep login working with the current admin password
    if (!verifyPassword(password, current.passwordHash)) {
      const updated: PlayerAccount = {
        ...current,
        username,
        passwordHash: hashPassword(password),
        updatedAt: now,
      };
      file.players[idx] = updated;
      await writePlayers(file);
      return updated;
    }
    if (current.username !== username) {
      const updated: PlayerAccount = {
        ...current,
        username,
        updatedAt: now,
      };
      file.players[idx] = updated;
      await writePlayers(file);
      return updated;
    }
    return current;
  }

  const player: PlayerAccount = {
    id: randomUUID(),
    username,
    passwordHash: hashPassword(password),
    createdAt: now,
    updatedAt: now,
    warnings: [],
    avatarFilename: null,
    accountPrivateUntil: null,
    accountPrivateBy: null,
    bannedUntil: null,
    bannedBy: null,
  };
  file.players.push(player);
  await writePlayers(file);
  return player;
}

export async function renamePlayer(
  currentUsername: string,
  nextUsernameRaw: string,
): Promise<PlayerAccount> {
  const nextUsername = normalizeUsername(nextUsernameRaw);
  if (!isValidUsername(nextUsername)) {
    throw new Error(
      "Username must be 3–32 characters: letters, numbers, _ or -.",
    );
  }

  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(currentUsername),
  );
  if (idx < 0) throw new Error("Account not found.");

  const current = file.players[idx];
  if (usernameKey(current.username) === usernameKey(nextUsername)) {
    if (current.username === nextUsername) return current;
  } else if (await usernameTaken(nextUsername)) {
    throw new Error("That username is already taken.");
  }

  const updated: PlayerAccount = {
    ...current,
    username: nextUsername,
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function addPlayerWarning(params: {
  playerId: string;
  message: string;
  createdBy: string;
}): Promise<PublicPlayer> {
  const message = params.message.trim().slice(0, 1000);
  if (!message) throw new Error("Warning message is required.");

  const file = await readPlayers();
  const idx = file.players.findIndex((p) => p.id === params.playerId);
  if (idx < 0) throw new Error("Player not found.");

  const warning: PlayerWarning = {
    id: randomUUID(),
    message,
    createdAt: new Date().toISOString(),
    createdBy: params.createdBy.trim().slice(0, 64) || "admin",
  };
  const current = file.players[idx];
  const updated: PlayerAccount = {
    ...current,
    warnings: [...current.warnings, warning],
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return toPublicPlayer(updated);
}

export async function deletePlayer(playerId: string): Promise<PlayerAccount | null> {
  const file = await readPlayers();
  const idx = file.players.findIndex((p) => p.id === playerId);
  if (idx < 0) return null;
  const [removed] = file.players.splice(idx, 1);
  await writePlayers(file);
  if (removed.avatarFilename) {
    try {
      await fs.unlink(path.join(avatarsDir(), removed.avatarFilename));
    } catch {
      /* ignore */
    }
  }
  return removed;
}

const AVATAR_MAX_BYTES = 4 * 1024 * 1024;
const AVATAR_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function setPlayerAvatar(params: {
  username: string;
  buffer: Buffer;
  mimeType: string;
}): Promise<PlayerAccount> {
  if (!AVATAR_TYPES.has(params.mimeType)) {
    throw new Error("Avatar must be JPEG, PNG, WebP, or GIF.");
  }
  if (params.buffer.byteLength > AVATAR_MAX_BYTES) {
    throw new Error("Avatar must be 4 MB or smaller.");
  }

  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(params.username),
  );
  if (idx < 0) throw new Error("Account not found.");

  const sharp = (await import("sharp")).default;
  const current = file.players[idx];
  const filename = `${current.id}.avatar.jpg`;
  await fs.mkdir(avatarsDir(), { recursive: true });
  const outPath = path.join(avatarsDir(), filename);
  await sharp(params.buffer, { animated: false })
    .rotate()
    .resize(512, 512, { fit: "cover", position: "centre" })
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(outPath);

  if (current.avatarFilename && current.avatarFilename !== filename) {
    try {
      await fs.unlink(path.join(avatarsDir(), current.avatarFilename));
    } catch {
      /* ignore */
    }
  }

  const updated: PlayerAccount = {
    ...current,
    avatarFilename: filename,
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function clearPlayerAvatar(
  username: string,
): Promise<PlayerAccount> {
  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(username),
  );
  if (idx < 0) throw new Error("Account not found.");
  const current = file.players[idx];
  if (current.avatarFilename) {
    try {
      await fs.unlink(path.join(avatarsDir(), current.avatarFilename));
    } catch {
      /* ignore */
    }
  }
  const updated: PlayerAccount = {
    ...current,
    avatarFilename: null,
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function resolveAvatarFile(
  username: string,
): Promise<{ absolutePath: string; updatedAt: string } | null> {
  const player = await findPlayerByUsername(username);
  if (!player?.avatarFilename) return null;
  const absolutePath = path.join(avatarsDir(), player.avatarFilename);
  try {
    await fs.access(absolutePath);
  } catch {
    // DB still has a filename but the file is gone (volume wipe, failed write).
    return null;
  }
  return {
    absolutePath,
    updatedAt: player.updatedAt,
  };
}

/** Public avatar URL only when a real image file is present. */
export async function publicAvatarUrl(
  username: string,
): Promise<string | null> {
  const file = await resolveAvatarFile(username);
  if (!file) return null;
  return avatarUrlFor(username, file.updatedAt);
}

export async function setPlayerAccountPrivate(params: {
  username: string;
  until: string;
  by: string;
}): Promise<PlayerAccount> {
  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(params.username),
  );
  if (idx < 0) throw new Error("Player not found.");
  const current = file.players[idx];
  const updated: PlayerAccount = {
    ...current,
    accountPrivateUntil: params.until.slice(0, 64),
    accountPrivateBy: params.by.trim().slice(0, 64) || "admin",
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function clearPlayerAccountPrivate(
  username: string,
): Promise<PlayerAccount> {
  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(username),
  );
  if (idx < 0) throw new Error("Player not found.");
  const current = file.players[idx];
  const updated: PlayerAccount = {
    ...current,
    accountPrivateUntil: null,
    accountPrivateBy: null,
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function setPlayerBan(params: {
  username: string;
  until: string;
  by: string;
}): Promise<PlayerAccount> {
  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(params.username),
  );
  if (idx < 0) throw new Error("Player not found.");
  const current = file.players[idx];
  const updated: PlayerAccount = {
    ...current,
    bannedUntil: params.until.slice(0, 64),
    bannedBy: params.by.trim().slice(0, 64) || "admin",
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function clearPlayerBan(username: string): Promise<PlayerAccount> {
  const file = await readPlayers();
  const idx = file.players.findIndex(
    (p) => usernameKey(p.username) === usernameKey(username),
  );
  if (idx < 0) throw new Error("Player not found.");
  const current = file.players[idx];
  const updated: PlayerAccount = {
    ...current,
    bannedUntil: null,
    bannedBy: null,
    updatedAt: new Date().toISOString(),
  };
  file.players[idx] = updated;
  await writePlayers(file);
  return updated;
}

export async function listModeratedPlayers(): Promise<PublicPlayer[]> {
  const file = await readPlayers();
  return file.players
    .filter(
      (p) =>
        isUntilActive(p.bannedUntil) || isUntilActive(p.accountPrivateUntil),
    )
    .map(toPublicPlayer)
    .sort((a, b) => (a.username < b.username ? -1 : 1));
}

/** Letter-circle SVG used when a player has no uploaded avatar. */
export function letterAvatarSvg(username: string): string {
  const letter = (username.trim().charAt(0) || "?").toUpperCase();
  const safe = letter
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 128 128" role="img">
  <rect width="128" height="128" fill="#e4ddd0"/>
  <text x="64" y="72" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-size="56" fill="#2f5d45">${safe}</text>
</svg>`;
}
