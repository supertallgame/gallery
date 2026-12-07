import {
  createHmac,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "crypto";
import { cookies } from "next/headers";

export const PLAYER_COOKIE = "gallery_player";
const SESSION_DAYS = 180;

function sessionSecret(): string {
  return (
    process.env.PLAYER_SESSION_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    "gallery-player-dev-change-me"
  );
}

function sign(value: string): string {
  return createHmac("sha256", sessionSecret()).update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const left = Buffer.from(a);
  const right = Buffer.from(b);
  if (left.length !== right.length) return false;
  try {
    return timingSafeEqual(left, right);
  } catch {
    return false;
  }
}

export function normalizeUsername(input: string): string {
  return input.trim();
}

export function usernameKey(input: string): string {
  return normalizeUsername(input).toLowerCase();
}

/** 3–32 chars: letters, numbers, underscore, hyphen. */
export function isValidUsername(input: string): boolean {
  const u = normalizeUsername(input);
  return /^[A-Za-z0-9_-]{3,32}$/.test(u);
}

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const hash = scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const parts = stored.split("$");
  if (parts.length !== 3 || parts[0] !== "scrypt") return false;
  const [, salt, hash] = parts;
  if (!salt || !hash) return false;
  const next = scryptSync(password, salt, 64).toString("hex");
  return safeEqual(next, hash);
}

export function createPlayerToken(username: string): string {
  const issuedAt = Date.now().toString(36);
  const safeUser = encodeURIComponent(normalizeUsername(username));
  const payload = `player.${safeUser}.${issuedAt}`;
  return `${payload}.${sign(payload)}`;
}

export function readPlayerUsernameFromToken(
  token: string | undefined | null,
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [role, safeUser, issuedAt, sig] = parts;
  if (role !== "player" || !safeUser || !issuedAt || !sig) return null;
  const payload = `${role}.${safeUser}.${issuedAt}`;
  if (!safeEqual(sig, sign(payload))) return null;
  try {
    const username = decodeURIComponent(safeUser).trim();
    return username || null;
  } catch {
    return null;
  }
}

export async function getPlayerUsername(): Promise<string | null> {
  const jar = await cookies();
  return readPlayerUsernameFromToken(jar.get(PLAYER_COOKIE)?.value);
}

export async function isPlayerSession(): Promise<boolean> {
  return Boolean(await getPlayerUsername());
}

export function playerCookieOptions(token: string) {
  return {
    name: PLAYER_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}

export const FORGOT_PASSWORD_HINT =
  "Forgot your password? Message Supertallgamer or Red_a_chief_magistrate on Parlamentum.";
