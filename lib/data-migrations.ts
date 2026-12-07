import { promises as fs } from "fs";
import path from "path";
import { frameOwnerUsername } from "@/lib/image-access";
import { usernameKey } from "@/lib/player-auth";
import type { GalleryImage } from "@/lib/gallery-store";

const PURGE_SELF_ENGAGEMENT = "purge-self-engagement-v1";

type MetaFile = {
  applied: string[];
};

type SocialFile = {
  imageLikes: Array<{ imageId: string; username: string; createdAt?: string }>;
  comments: Array<{
    id: string;
    authorUsername: string;
    likedBy: string[];
    [key: string]: unknown;
  }>;
};

type NotifyFile = {
  subscriptions: Array<{
    subscriber: string;
    creator: string;
    createdAt?: string;
  }>;
  notifications?: unknown[];
  favorites?: unknown[];
};

type CatalogFile = { images: GalleryImage[] };

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function metaPath(): string {
  return path.join(dataRoot(), "meta.json");
}

async function readMeta(): Promise<MetaFile> {
  try {
    const raw = await fs.readFile(metaPath(), "utf8");
    const parsed = JSON.parse(raw) as MetaFile;
    return {
      applied: Array.isArray(parsed?.applied) ? parsed.applied : [],
    };
  } catch {
    return { applied: [] };
  }
}

async function writeMeta(meta: MetaFile) {
  await fs.mkdir(dataRoot(), { recursive: true });
  await fs.writeFile(metaPath(), JSON.stringify(meta, null, 2), "utf8");
}

async function readJson<T>(filePath: string, fallback: T): Promise<T> {
  try {
    const raw = await fs.readFile(filePath, "utf8");
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

async function purgeSelfEngagement(): Promise<void> {
  const root = dataRoot();
  const catalog = await readJson<CatalogFile>(path.join(root, "catalog.json"), {
    images: [],
  });
  const images = Array.isArray(catalog.images) ? catalog.images : [];
  const ownerById = new Map<string, string>();
  for (const img of images) {
    if (!img?.id) continue;
    const owner = frameOwnerUsername(img);
    if (owner) ownerById.set(img.id, owner);
  }

  const socialPath = path.join(root, "social.json");
  const social = await readJson<SocialFile>(socialPath, {
    imageLikes: [],
    comments: [],
  });
  let socialDirty = false;

  const nextLikes = (Array.isArray(social.imageLikes) ? social.imageLikes : []).filter(
    (like) => {
      const owner = ownerById.get(like.imageId);
      if (!owner) return true;
      return usernameKey(owner) !== usernameKey(like.username || "");
    },
  );
  if (nextLikes.length !== (social.imageLikes?.length || 0)) {
    social.imageLikes = nextLikes;
    socialDirty = true;
  }

  const comments = Array.isArray(social.comments) ? social.comments : [];
  for (const comment of comments) {
    const likedBy = Array.isArray(comment.likedBy) ? comment.likedBy : [];
    const authorKey = usernameKey(comment.authorUsername || "");
    const nextLikedBy = likedBy.filter(
      (u) => usernameKey(u || "") !== authorKey,
    );
    if (nextLikedBy.length !== likedBy.length) {
      comment.likedBy = nextLikedBy;
      socialDirty = true;
    }
  }
  social.comments = comments;
  if (socialDirty) {
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(socialPath, JSON.stringify(social, null, 2), "utf8");
  }

  const notifyPath = path.join(root, "notify.json");
  const notify = await readJson<NotifyFile>(notifyPath, {
    subscriptions: [],
    notifications: [],
    favorites: [],
  });
  const subs = Array.isArray(notify.subscriptions) ? notify.subscriptions : [];
  const nextSubs = subs.filter(
    (s) =>
      usernameKey(s.subscriber || "") !== usernameKey(s.creator || ""),
  );
  if (nextSubs.length !== subs.length) {
    notify.subscriptions = nextSubs;
    await fs.mkdir(root, { recursive: true });
    await fs.writeFile(notifyPath, JSON.stringify(notify, null, 2), "utf8");
  }
}

let inFlight: Promise<void> | null = null;
let finished = false;

/**
 * One-shot data fixes that should run when a release boots against an
 * existing DATA_DIR (e.g. Railway volume). Safe to call from many places.
 */
export async function ensureDataMigrations(): Promise<void> {
  if (finished) return;
  if (!inFlight) {
    inFlight = (async () => {
      const meta = await readMeta();
      if (!meta.applied.includes(PURGE_SELF_ENGAGEMENT)) {
        await purgeSelfEngagement();
        meta.applied.push(PURGE_SELF_ENGAGEMENT);
        await writeMeta(meta);
      }
      finished = true;
    })().finally(() => {
      inFlight = null;
    });
  }
  await inFlight;
}
