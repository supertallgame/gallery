import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

export const ADMIN_COOKIE = "gallery_admin";
const SESSION_DAYS = 180;

function configuredPassword(): string {
  return (
    process.env.ADMIN_PASSWORD?.trim() ||
    process.env.ADMIN_DOOR_CODE?.trim() ||
    "9714"
  );
}

/** Comma-separated list, or single ADMIN_USERNAME. */
export function configuredUsernames(): string[] {
  const multi = process.env.ADMIN_USERNAMES?.trim();
  if (multi) {
    return multi
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
  }
  const single = (process.env.ADMIN_USERNAME || "admin").trim();
  return single ? [single] : ["admin"];
}

function sessionSecret(): string {
  return (
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    `gallery-dev-${configuredPassword()}-change-me`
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

/** Returns the canonical configured username casing, or null. */
export function resolveAdminUsername(input: string): string | null {
  const got = input.trim();
  if (!got) return null;
  const match = configuredUsernames().find(
    (u) => u.toLowerCase() === got.toLowerCase(),
  );
  return match || null;
}

export function verifyAdminCredentials(
  username: string,
  password: string,
): boolean {
  const canonical = resolveAdminUsername(username);
  if (!canonical) return false;
  const pass = password.trim();
  if (!pass) return false;
  return safeEqual(pass, configuredPassword());
}

export function createAdminToken(username: string): string {
  const issuedAt = Date.now().toString(36);
  const canonical = resolveAdminUsername(username) || username.trim();
  const safeUser = encodeURIComponent(canonical);
  const payload = `admin.${safeUser}.${issuedAt}`;
  return `${payload}.${sign(payload)}`;
}

export function verifyAdminToken(token: string | undefined | null): boolean {
  return Boolean(readAdminUsernameFromToken(token));
}

export function readAdminUsernameFromToken(
  token: string | undefined | null,
): string | null {
  if (!token) return null;
  const parts = token.split(".");
  if (parts.length !== 4) return null;
  const [role, safeUser, issuedAt, sig] = parts;
  if (role !== "admin" || !safeUser || !issuedAt || !sig) return null;
  const payload = `${role}.${safeUser}.${issuedAt}`;
  const expected = sign(payload);
  if (!safeEqual(sig, expected)) return null;
  try {
    const username = decodeURIComponent(safeUser).trim();
    if (!username) return null;
    // Session must still map to a configured admin
    return resolveAdminUsername(username);
  } catch {
    return null;
  }
}

export async function isAdminSession(): Promise<boolean> {
  return Boolean(await getAdminUsername());
}

export async function getAdminUsername(): Promise<string | null> {
  const jar = await cookies();
  return readAdminUsernameFromToken(jar.get(ADMIN_COOKIE)?.value);
}

export function defaultWatermarkName(): string {
  return configuredUsernames()[0] || "admin";
}

export function adminCookieOptions(token: string) {
  return {
    name: ADMIN_COOKIE,
    value: token,
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DAYS * 24 * 60 * 60,
  };
}
