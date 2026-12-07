import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import sharp from "sharp";
import { defaultWatermarkName } from "@/lib/admin-auth";
import { watermarkSvg } from "@/lib/watermark";

export type GalleryScope = "admin" | "player";

/** public = on walls; unlisted = link only; private = owner (and staff) only */
export type ImageVisibility = "public" | "unlisted" | "private";

export type GalleryImage = {
  id: string;
  /** Full-resolution clean file under uploads/full/ */
  filename: string;
  /** Full-resolution watermarked file under uploads/preview/ */
  previewFilename: string;
  originalName: string;
  mimeType: string;
  size: number;
  previewMimeType: string;
  title: string;
  description: string;
  /** Optional free-text, e.g. "4 hours", "2 days" */
  timeToMake: string;
  releasedAt: string;
  createdAt: string;
  /** Username burned into the public watermark */
  watermarkUsername: string;
  /** admin = staff wall; player = community wall */
  scope: GalleryScope;
  /** Owning player username (player scope). Empty for admin frames. */
  ownerUsername: string;
  /** When true, visitors may download the clean original. */
  allowDownload: boolean;
  /** Public download counter (clean originals only). */
  downloadCount: number;
  visibility: ImageVisibility;
  /**
   * Staff take-down: ISO expiry, or "forever". While active the frame is
   * treated as private for everyone except owner/staff.
   */
  forcedPrivateUntil: string | null;
  forcedPrivateBy: string | null;
  forcedPrivateAt: string | null;
};

export function parseVisibility(raw: unknown): ImageVisibility {
  if (raw === "unlisted" || raw === "private" || raw === "public") return raw;
  return "public";
}

export type MediaVariant = "preview" | "full";

type Catalog = { images: GalleryImage[] };

/** Public JPEG quality (full pixel size, watermarked). Default max. */
const PUBLIC_JPEG_QUALITY = Number(process.env.PUBLIC_JPEG_QUALITY || 100);
/** Bump to force rebuild of on-disk watermarked display files. */
const WATERMARK_STYLE_REV = "6";

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function fullDir(): string {
  return path.join(dataRoot(), "uploads", "full");
}

function previewDir(): string {
  return path.join(dataRoot(), "uploads", "preview");
}

function legacyUploadsDir(): string {
  return path.join(dataRoot(), "uploads");
}

function catalogPath(): string {
  return path.join(dataRoot(), "catalog.json");
}

async function ensureDirs() {
  await fs.mkdir(fullDir(), { recursive: true });
  await fs.mkdir(previewDir(), { recursive: true });
}

function publicNameFor(id: string): string {
  return `${id}.public.jpg`;
}

function normalizeImage(
  raw: Partial<GalleryImage> & { id?: string },
): GalleryImage | null {
  if (!raw?.id || !raw.filename || !raw.mimeType) return null;
  const createdAt = raw.createdAt || new Date().toISOString();
  return {
    id: raw.id,
    filename: raw.filename,
    previewFilename: raw.previewFilename || publicNameFor(raw.id),
    originalName: raw.originalName || raw.filename,
    mimeType: raw.mimeType,
    size: typeof raw.size === "number" ? raw.size : 0,
    previewMimeType: raw.previewMimeType || "image/jpeg",
    title: (raw.title || raw.originalName || "Untitled").slice(0, 120),
    description: (raw.description || "").slice(0, 4000),
    timeToMake: (raw.timeToMake || "").slice(0, 120),
    releasedAt: raw.releasedAt || createdAt,
    createdAt,
    watermarkUsername: (
      raw.watermarkUsername ||
      raw.ownerUsername ||
      defaultWatermarkName()
    ).slice(0, 64),
    scope: raw.scope === "player" ? "player" : "admin",
    ownerUsername: (raw.ownerUsername || "").slice(0, 64),
    allowDownload: Boolean(raw.allowDownload),
    downloadCount: Math.max(0, Math.floor(Number(raw.downloadCount) || 0)),
    visibility: parseVisibility(raw.visibility),
    forcedPrivateUntil:
      typeof raw.forcedPrivateUntil === "string" && raw.forcedPrivateUntil.trim()
        ? raw.forcedPrivateUntil.trim().slice(0, 64)
        : null,
    forcedPrivateBy:
      typeof raw.forcedPrivateBy === "string" && raw.forcedPrivateBy.trim()
        ? raw.forcedPrivateBy.trim().slice(0, 64)
        : null,
    forcedPrivateAt:
      typeof raw.forcedPrivateAt === "string" && raw.forcedPrivateAt.trim()
        ? raw.forcedPrivateAt.trim()
        : null,
  };
}

async function readCatalog(): Promise<Catalog> {
  await ensureDirs();
  try {
    const raw = await fs.readFile(catalogPath(), "utf8");
    const parsed = JSON.parse(raw) as Catalog;
    if (!parsed || !Array.isArray(parsed.images)) return { images: [] };
    return {
      images: parsed.images
        .map((img) => normalizeImage(img))
        .filter((img): img is GalleryImage => Boolean(img)),
    };
  } catch {
    return { images: [] };
  }
}

async function writeCatalog(catalog: Catalog) {
  await ensureDirs();
  await fs.writeFile(catalogPath(), JSON.stringify(catalog, null, 2), "utf8");
}

function safeExt(mime: string, originalName: string): string {
  const fromName = path.extname(originalName).toLowerCase();
  if (fromName && fromName.length <= 8) return fromName;
  if (mime === "image/jpeg") return ".jpg";
  if (mime === "image/png") return ".png";
  if (mime === "image/webp") return ".webp";
  if (mime === "image/gif") return ".gif";
  return ".bin";
}

async function buildPublicWatermarkedBuffer(
  source: Buffer,
  username: string,
): Promise<Buffer> {
  const base = sharp(source, { animated: false }).rotate();
  const meta = await base.metadata();
  const width = meta.width || 1200;
  const height = meta.height || 800;
  const overlay = watermarkSvg({
    width,
    height,
    text: username,
  });

  return base
    .jpeg({ quality: PUBLIC_JPEG_QUALITY, mozjpeg: true })
    .composite([{ input: overlay, top: 0, left: 0 }])
    .toBuffer();
}

async function readFullBuffer(image: GalleryImage): Promise<Buffer | null> {
  const candidates = [
    path.join(fullDir(), image.filename),
    path.join(legacyUploadsDir(), image.filename),
  ];
  for (const fullPath of candidates) {
    try {
      return await fs.readFile(fullPath);
    } catch {
      /* next */
    }
  }
  return null;
}

async function ensurePublicFile(image: GalleryImage): Promise<void> {
  const publicPath = path.join(previewDir(), image.previewFilename);
  const stampPath = `${publicPath}.rev`;
  try {
    const stamp = (await fs.readFile(stampPath, "utf8")).trim();
    if (stamp === WATERMARK_STYLE_REV) {
      await fs.access(publicPath);
      return;
    }
  } catch {
    /* rebuild below */
  }
  const buf = await readFullBuffer(image);
  if (!buf) return;
  const publicBuf = await buildPublicWatermarkedBuffer(
    buf,
    image.watermarkUsername || defaultWatermarkName(),
  );
  await fs.writeFile(publicPath, publicBuf);
  await fs.writeFile(stampPath, WATERMARK_STYLE_REV, "utf8");
}

function sortNewest(images: GalleryImage[]): GalleryImage[] {
  return [...images].sort((a, b) => (a.releasedAt < b.releasedAt ? 1 : -1));
}

export async function listImages(filter?: {
  scope?: GalleryScope;
  ownerUsername?: string;
  /**
   * Personal player wall: that person's player frames plus their admin-wall
   * frames (shown with a Made by admin tag in the UI).
   */
  wallOwner?: string;
}): Promise<GalleryImage[]> {
  const catalog = await readCatalog();
  let images = catalog.images;
  if (filter?.wallOwner) {
    const key = filter.wallOwner.trim().toLowerCase();
    images = images.filter((img) => {
      const owner = (
        img.ownerUsername ||
        img.watermarkUsername ||
        ""
      )
        .trim()
        .toLowerCase();
      if (owner !== key) return false;
      return img.scope === "player" || img.scope === "admin";
    });
  } else {
    if (filter?.scope) {
      images = images.filter((img) => img.scope === filter.scope);
    }
    if (filter?.ownerUsername) {
      const key = filter.ownerUsername.trim().toLowerCase();
      images = images.filter((img) => {
        const owner = (
          img.ownerUsername ||
          img.watermarkUsername ||
          ""
        )
          .trim()
          .toLowerCase();
        return owner === key;
      });
    }
  }
  return sortNewest(images);
}

export async function getImageById(id: string): Promise<GalleryImage | null> {
  if (!id) return null;
  const catalog = await readCatalog();
  return catalog.images.find((img) => img.id === id) || null;
}

export async function addImage(params: {
  buffer: Buffer;
  originalName: string;
  mimeType: string;
  title?: string;
  description?: string;
  timeToMake?: string;
  watermarkUsername?: string;
  scope?: GalleryScope;
  ownerUsername?: string;
  allowDownload?: boolean;
  visibility?: ImageVisibility;
}): Promise<GalleryImage> {
  const allowed = new Set([
    "image/jpeg",
    "image/png",
    "image/webp",
    "image/gif",
  ]);
  if (!allowed.has(params.mimeType)) {
    throw new Error("Only JPEG, PNG, WebP, and GIF uploads are allowed.");
  }
  if (params.buffer.length > 12 * 1024 * 1024) {
    throw new Error("Image is too large (max 12 MB).");
  }

  await ensureDirs();
  const id = randomUUID();
  const filename = `${id}${safeExt(params.mimeType, params.originalName)}`;
  const previewFilename = publicNameFor(id);
  const scope: GalleryScope = params.scope === "player" ? "player" : "admin";
  const ownerUsername = (params.ownerUsername || "").trim().slice(0, 64);
  const watermarkUsername = (
    params.watermarkUsername?.trim() ||
    ownerUsername ||
    defaultWatermarkName()
  ).slice(0, 64);

  await fs.writeFile(path.join(fullDir(), filename), params.buffer);
  const publicBuffer = await buildPublicWatermarkedBuffer(
    params.buffer,
    watermarkUsername,
  );
  await fs.writeFile(path.join(previewDir(), previewFilename), publicBuffer);
  await fs.writeFile(
    path.join(previewDir(), `${previewFilename}.rev`),
    WATERMARK_STYLE_REV,
    "utf8",
  );

  const createdAt = new Date().toISOString();
  const image: GalleryImage = {
    id,
    filename,
    previewFilename,
    originalName: params.originalName.slice(0, 180),
    mimeType: params.mimeType,
    size: params.buffer.length,
    previewMimeType: "image/jpeg",
    title: (params.title || params.originalName).slice(0, 120),
    description: (params.description || "").slice(0, 4000),
    timeToMake: (params.timeToMake || "").slice(0, 120),
    // Locked: always the moment it was hung.
    releasedAt: createdAt,
    createdAt,
    watermarkUsername,
    scope,
    // Owner is recorded for both walls so only that person can edit / pin.
    ownerUsername,
    allowDownload: Boolean(params.allowDownload),
    downloadCount: 0,
    visibility: parseVisibility(params.visibility),
    forcedPrivateUntil: null,
    forcedPrivateBy: null,
    forcedPrivateAt: null,
  };

  const catalog = await readCatalog();
  catalog.images.unshift(image);
  await writeCatalog(catalog);
  return image;
}

export async function updateImage(
  id: string,
  patch: {
    title?: string;
    description?: string;
    timeToMake?: string;
    allowDownload?: boolean;
    visibility?: ImageVisibility;
  },
): Promise<GalleryImage | null> {
  const catalog = await readCatalog();
  const idx = catalog.images.findIndex((img) => img.id === id);
  if (idx < 0) return null;
  const current = catalog.images[idx];

  const nextTitle =
    typeof patch.title === "string" ? patch.title.trim().slice(0, 120) : current.title;
  if (!nextTitle) {
    throw new Error("Name is required.");
  }

  const updated: GalleryImage = {
    ...current,
    title: nextTitle,
    description:
      typeof patch.description === "string"
        ? patch.description.trim().slice(0, 4000)
        : current.description,
    timeToMake:
      typeof patch.timeToMake === "string"
        ? patch.timeToMake.trim().slice(0, 120)
        : current.timeToMake,
    allowDownload:
      typeof patch.allowDownload === "boolean"
        ? patch.allowDownload
        : current.allowDownload,
    visibility:
      patch.visibility !== undefined
        ? parseVisibility(patch.visibility)
        : current.visibility,
    // releasedAt is locked permanently
  };

  catalog.images[idx] = updated;
  await writeCatalog(catalog);
  return updated;
}

export async function setImageForcedPrivate(params: {
  id: string;
  until: string;
  by: string;
}): Promise<GalleryImage | null> {
  const catalog = await readCatalog();
  const idx = catalog.images.findIndex((img) => img.id === params.id);
  if (idx < 0) return null;
  const current = catalog.images[idx];
  const updated: GalleryImage = {
    ...current,
    forcedPrivateUntil: params.until.slice(0, 64),
    forcedPrivateBy: params.by.trim().slice(0, 64) || "admin",
    forcedPrivateAt: new Date().toISOString(),
  };
  catalog.images[idx] = updated;
  await writeCatalog(catalog);
  return updated;
}

export async function clearImageForcedPrivate(
  id: string,
): Promise<GalleryImage | null> {
  const catalog = await readCatalog();
  const idx = catalog.images.findIndex((img) => img.id === id);
  if (idx < 0) return null;
  const current = catalog.images[idx];
  if (!current.forcedPrivateUntil) return current;
  const updated: GalleryImage = {
    ...current,
    forcedPrivateUntil: null,
    forcedPrivateBy: null,
    forcedPrivateAt: null,
  };
  catalog.images[idx] = updated;
  await writeCatalog(catalog);
  return updated;
}

export async function listForcedPrivateImages(): Promise<GalleryImage[]> {
  const catalog = await readCatalog();
  return catalog.images.filter((img) => Boolean(img.forcedPrivateUntil));
}

export async function incrementDownloadCount(
  id: string,
): Promise<GalleryImage | null> {
  const catalog = await readCatalog();
  const idx = catalog.images.findIndex((img) => img.id === id);
  if (idx < 0) return null;
  const current = catalog.images[idx];
  const updated: GalleryImage = {
    ...current,
    downloadCount: Math.max(0, current.downloadCount || 0) + 1,
  };
  catalog.images[idx] = updated;
  await writeCatalog(catalog);
  return updated;
}

/** After a player renames, rewrite owner + watermark on all their frames. */
export async function reassignPlayerUsername(
  oldUsername: string,
  newUsername: string,
): Promise<number> {
  const oldKey = oldUsername.trim().toLowerCase();
  const next = newUsername.trim().slice(0, 64);
  if (!oldKey || !next) return 0;

  const catalog = await readCatalog();
  let changed = 0;
  for (let i = 0; i < catalog.images.length; i++) {
    const img = catalog.images[i];
    if (img.scope !== "player") continue;
    if (img.ownerUsername.trim().toLowerCase() !== oldKey) continue;
    catalog.images[i] = {
      ...img,
      ownerUsername: next,
      watermarkUsername: next,
    };
    changed += 1;
    // Force watermark rebuild with the new name
    try {
      await fs.unlink(path.join(previewDir(), `${img.previewFilename}.rev`));
    } catch {
      /* ignore */
    }
    await ensurePublicFile(catalog.images[i]);
  }
  if (changed) await writeCatalog(catalog);
  return changed;
}

export async function deleteImage(id: string): Promise<boolean> {
  const catalog = await readCatalog();
  const idx = catalog.images.findIndex((img) => img.id === id);
  if (idx < 0) return false;
  const [removed] = catalog.images.splice(idx, 1);
  await writeCatalog(catalog);
  const paths = [
    path.join(fullDir(), removed.filename),
    path.join(previewDir(), removed.previewFilename),
    path.join(previewDir(), `${removed.previewFilename}.rev`),
    path.join(legacyUploadsDir(), removed.filename),
  ];
  for (const p of paths) {
    try {
      await fs.unlink(p);
    } catch {
      /* ignore */
    }
  }
  try {
    const { purgeSocialForImage } = await import("@/lib/social-store");
    await purgeSocialForImage(removed.id);
  } catch {
    /* ignore social cleanup failures */
  }
  try {
    const { purgeFavoritesForImage } = await import("@/lib/notify-store");
    await purgeFavoritesForImage(removed.id);
  } catch {
    /* ignore favorite cleanup failures */
  }
  return true;
}

/** Delete every player-scope frame owned by this username. */
export async function deleteImagesByOwner(ownerUsername: string): Promise<number> {
  const key = ownerUsername.trim().toLowerCase();
  if (!key) return 0;
  const catalog = await readCatalog();
  const keep: GalleryImage[] = [];
  const removed: GalleryImage[] = [];
  for (const img of catalog.images) {
    if (
      img.scope === "player" &&
      img.ownerUsername.trim().toLowerCase() === key
    ) {
      removed.push(img);
    } else {
      keep.push(img);
    }
  }
  if (!removed.length) return 0;
  catalog.images = keep;
  await writeCatalog(catalog);
  for (const img of removed) {
    const paths = [
      path.join(fullDir(), img.filename),
      path.join(previewDir(), img.previewFilename),
      path.join(previewDir(), `${img.previewFilename}.rev`),
      path.join(legacyUploadsDir(), img.filename),
    ];
    for (const p of paths) {
      try {
        await fs.unlink(p);
      } catch {
        /* ignore */
      }
    }
  }
  try {
    const { purgeSocialForImage } = await import("@/lib/social-store");
    for (const img of removed) {
      await purgeSocialForImage(img.id);
    }
  } catch {
    /* ignore social cleanup failures */
  }
  try {
    const { purgeFavoritesForImage } = await import("@/lib/notify-store");
    for (const img of removed) {
      await purgeFavoritesForImage(img.id);
    }
  } catch {
    /* ignore favorite cleanup failures */
  }
  return removed.length;
}

function isSafeName(filename: string): boolean {
  return Boolean(
    filename &&
      !filename.includes("..") &&
      !filename.includes("/") &&
      !filename.includes("\\"),
  );
}

export async function resolveUploadFile(
  filename: string,
  variant: MediaVariant = "preview",
): Promise<{ absolutePath: string; mimeType: string; image: GalleryImage } | null> {
  if (!isSafeName(filename)) return null;
  const catalog = await readCatalog();
  const row = catalog.images.find(
    (img) =>
      img.filename === filename ||
      img.previewFilename === filename ||
      img.id === filename,
  );
  if (!row) return null;

  if (variant === "preview") {
    await ensurePublicFile(row);
    const absolutePath = path.join(previewDir(), row.previewFilename);
    try {
      await fs.access(absolutePath);
    } catch {
      return null;
    }
    return {
      absolutePath,
      mimeType: row.previewMimeType || "image/jpeg",
      image: row,
    };
  }

  const candidates = [
    path.join(fullDir(), row.filename),
    path.join(legacyUploadsDir(), row.filename),
  ];
  for (const absolutePath of candidates) {
    try {
      await fs.access(absolutePath);
      return { absolutePath, mimeType: row.mimeType, image: row };
    } catch {
      /* next */
    }
  }
  return null;
}
