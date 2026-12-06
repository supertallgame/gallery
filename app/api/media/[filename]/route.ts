import { createReadStream } from "fs";
import { NextResponse } from "next/server";
import { Readable } from "stream";
import { isAiOrScraperAgent, NO_AI_ROBOTS_HEADER } from "@/lib/ai-bots";
import { isAdminSession } from "@/lib/admin-auth";
import { canViewImage } from "@/lib/image-access";
import {
  parseMediaVariant,
  verifyMediaToken,
} from "@/lib/media-access";
import { resolveUploadFile } from "@/lib/gallery-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";

export const runtime = "nodejs";

function deny(status: number, error: string) {
  return NextResponse.json(
    { ok: false, error },
    {
      status,
      headers: {
        "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
        "Cache-Control": "no-store",
      },
    },
  );
}

function isGalleryPaintRequest(request: Request): boolean {
  return request.headers.get("x-gallery-paint") === "1";
}

export async function GET(
  request: Request,
  context: { params: Promise<{ filename: string }> },
) {
  const ua = request.headers.get("user-agent");
  if (isAiOrScraperAgent(ua)) {
    return deny(403, "Forbidden.");
  }

  if (!isGalleryPaintRequest(request)) {
    return deny(403, "Direct download is disabled.");
  }

  const { filename: raw } = await context.params;
  const filename = decodeURIComponent(raw);
  const url = new URL(request.url);
  const variant = parseMediaVariant(url.searchParams.get("v"));

  const okToken = verifyMediaToken(
    filename,
    url.searchParams.get("e"),
    url.searchParams.get("s"),
    url.searchParams.get("v"),
  );
  if (!okToken) {
    return deny(403, "Link expired or invalid.");
  }

  if (variant === "full" && !(await isAdminSession())) {
    return deny(403, "Full resolution is for admins only.");
  }

  const resolved = await resolveUploadFile(filename, variant);
  if (!resolved) {
    return deny(404, "Not found.");
  }

  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  if (!canViewImage(resolved.image, { admin, playerUsername })) {
    return deny(404, "Not found.");
  }

  const nodeStream = createReadStream(resolved.absolutePath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": resolved.mimeType,
      "Cache-Control": "no-store, no-cache, must-revalidate, private",
      Pragma: "no-cache",
      "X-Robots-Tag": NO_AI_ROBOTS_HEADER,
      "Content-Disposition": 'inline; filename="gallery-view"',
      "Cross-Origin-Resource-Policy": "same-origin",
      "X-Content-Type-Options": "nosniff",
      "X-Gallery-Variant": variant,
    },
  });
}
