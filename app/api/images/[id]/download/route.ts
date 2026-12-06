import { createReadStream } from "fs";
import { NextResponse } from "next/server";
import { Readable } from "stream";
import { isAdminSession } from "@/lib/admin-auth";
import { canDownloadImage, canViewImage } from "@/lib/image-access";
import {
  getImageById,
  incrementDownloadCount,
  resolveUploadFile,
} from "@/lib/gallery-store";
import { resolveEffectivePlayerUsername } from "@/lib/session";

export const runtime = "nodejs";

function extensionFor(mimeType: string, originalName: string): string {
  const fromName = originalName.match(/\.[a-z0-9]+$/i)?.[0];
  if (fromName) return fromName.toLowerCase();
  switch (mimeType) {
    case "image/png":
      return ".png";
    case "image/webp":
      return ".webp";
    case "image/gif":
      return ".gif";
    case "image/jpeg":
    default:
      return ".jpg";
  }
}

function filenameFromTitle(
  title: string,
  mimeType: string,
  originalName: string,
): string {
  const ext = extensionFor(mimeType, originalName);
  const base =
    title
      .trim()
      .replace(/[^\w.\- ()[\]]+/g, "_")
      .replace(/_+/g, "_")
      .replace(/^_+|_+$/g, "")
      .slice(0, 120) || "gallery-frame";
  const lower = base.toLowerCase();
  if (
    lower.endsWith(".jpg") ||
    lower.endsWith(".jpeg") ||
    lower.endsWith(".png") ||
    lower.endsWith(".webp") ||
    lower.endsWith(".gif")
  ) {
    return base;
  }
  return `${base}${ext}`;
}

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const admin = await isAdminSession();
  const playerUsername = await resolveEffectivePlayerUsername();
  const { id } = await context.params;
  const image = await getImageById(id);
  if (!image || !canViewImage(image, { admin, playerUsername })) {
    return NextResponse.json(
      { ok: false, error: "Image not found." },
      { status: 404 },
    );
  }

  if (!canDownloadImage(image, { admin, playerUsername })) {
    return NextResponse.json(
      { ok: false, error: "Downloads are closed for this frame." },
      { status: 403 },
    );
  }

  const resolved = await resolveUploadFile(image.filename, "full");
  if (!resolved) {
    return NextResponse.json(
      { ok: false, error: "File missing." },
      { status: 404 },
    );
  }

  // Count public downloads of the clean original (owners/admins included).
  await incrementDownloadCount(image.id);

  const safeName = filenameFromTitle(
    image.title,
    resolved.mimeType || image.mimeType,
    image.originalName,
  );
  const asciiName = safeName.replace(/[^\x20-\x7E]/g, "_");
  const nodeStream = createReadStream(resolved.absolutePath);
  const webStream = Readable.toWeb(nodeStream) as unknown as ReadableStream;

  return new NextResponse(webStream, {
    headers: {
      "Content-Type": resolved.mimeType || image.mimeType || "application/octet-stream",
      "Content-Disposition": `attachment; filename="${asciiName}"; filename*=UTF-8''${encodeURIComponent(safeName)}`,
      "Cache-Control": "no-store",
    },
  });
}
