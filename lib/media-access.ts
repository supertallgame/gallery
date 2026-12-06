import { createHmac, timingSafeEqual } from "crypto";
import type { MediaVariant } from "@/lib/gallery-store";

const DEFAULT_TTL_SECONDS = 45 * 60;

function mediaSecret(): string {
  return (
    process.env.MEDIA_SIGNING_SECRET?.trim() ||
    process.env.ADMIN_SESSION_SECRET?.trim() ||
    "gallery-media-dev-secret"
  );
}

function sign(payload: string): string {
  return createHmac("sha256", mediaSecret()).update(payload).digest("hex");
}

export function parseMediaVariant(raw: string | null): MediaVariant {
  return raw === "full" ? "full" : "preview";
}

export function createMediaToken(
  filename: string,
  variant: MediaVariant = "preview",
  ttlSeconds = DEFAULT_TTL_SECONDS,
): { expiresAt: number; signature: string; variant: MediaVariant } {
  const expiresAt = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = `${variant}.${filename}.${expiresAt}`;
  return { expiresAt, signature: sign(payload), variant };
}

export function verifyMediaToken(
  filename: string,
  expiresAtRaw: string | null,
  signature: string | null,
  variantRaw: string | null,
): boolean {
  if (!expiresAtRaw || !signature) return false;
  const variant = parseMediaVariant(variantRaw);
  const expiresAt = Number(expiresAtRaw);
  if (!Number.isFinite(expiresAt) || expiresAt * 1000 < Date.now()) return false;
  const payload = `${variant}.${filename}.${expiresAt}`;
  const expected = sign(payload);
  try {
    return timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

export function mediaUrlFor(
  filename: string,
  variant: MediaVariant = "preview",
): string {
  const { expiresAt, signature } = createMediaToken(filename, variant);
  const q = new URLSearchParams({
    e: String(expiresAt),
    s: signature,
    v: variant,
  });
  return `/api/media/${encodeURIComponent(filename)}?${q.toString()}`;
}
