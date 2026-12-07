import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { ensureDataMigrations } from "@/lib/data-migrations";
import { usernameKey } from "@/lib/player-auth";

export type ImageLike = {
  imageId: string;
  username: string;
  createdAt: string;
};

export type CommentRecord = {
  id: string;
  imageId: string;
  /** null = top-level comment on the frame */
  parentId: string | null;
  authorUsername: string;
  body: string;
  createdAt: string;
  pinned: boolean;
  likedBy: string[];
};

export type PublicComment = {
  id: string;
  imageId: string;
  parentId: string | null;
  authorUsername: string;
  body: string;
  createdAt: string;
  pinned: boolean;
  likeCount: number;
  likedByMe: boolean;
  replies: PublicComment[];
};

type SocialFile = {
  imageLikes: ImageLike[];
  comments: CommentRecord[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function socialPath(): string {
  return path.join(dataRoot(), "social.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readSocial(): Promise<SocialFile> {
  await ensureDataMigrations();
  await ensureParent();
  try {
    const raw = await fs.readFile(socialPath(), "utf8");
    const parsed = JSON.parse(raw) as SocialFile;
    return {
      imageLikes: Array.isArray(parsed?.imageLikes) ? parsed.imageLikes : [],
      comments: Array.isArray(parsed?.comments) ? parsed.comments : [],
    };
  } catch {
    return { imageLikes: [], comments: [] };
  }
}

async function writeSocial(file: SocialFile) {
  await ensureParent();
  await fs.writeFile(socialPath(), JSON.stringify(file, null, 2), "utf8");
}

export function imageLikeStats(
  imageId: string,
  likes: ImageLike[],
  viewer: string | null,
): { likeCount: number; likedByMe: boolean } {
  const forImage = likes.filter((l) => l.imageId === imageId);
  const likedByMe = Boolean(
    viewer &&
      forImage.some((l) => usernameKey(l.username) === usernameKey(viewer)),
  );
  return { likeCount: forImage.length, likedByMe };
}

export async function getImageLikeStats(
  imageId: string,
  viewer: string | null,
): Promise<{ likeCount: number; likedByMe: boolean }> {
  const file = await readSocial();
  return imageLikeStats(imageId, file.imageLikes, viewer);
}

export async function getLikeStatsForImages(
  imageIds: string[],
  viewer: string | null,
): Promise<Record<string, { likeCount: number; likedByMe: boolean }>> {
  const file = await readSocial();
  const out: Record<string, { likeCount: number; likedByMe: boolean }> = {};
  for (const id of imageIds) {
    out[id] = imageLikeStats(id, file.imageLikes, viewer);
  }
  return out;
}

export async function getCommentCounts(
  imageIds: string[],
): Promise<Record<string, number>> {
  const file = await readSocial();
  const out: Record<string, number> = {};
  for (const id of imageIds) out[id] = 0;
  for (const c of file.comments) {
    if (out[c.imageId] === undefined) out[c.imageId] = 0;
    out[c.imageId] += 1;
  }
  return out;
}

export async function toggleImageLike(
  imageId: string,
  username: string,
): Promise<{ likeCount: number; likedByMe: boolean }> {
  const file = await readSocial();
  const key = usernameKey(username);
  const idx = file.imageLikes.findIndex(
    (l) => l.imageId === imageId && usernameKey(l.username) === key,
  );
  if (idx >= 0) {
    file.imageLikes.splice(idx, 1);
  } else {
    file.imageLikes.push({
      imageId,
      username: username.trim().slice(0, 64),
      createdAt: new Date().toISOString(),
    });
  }
  await writeSocial(file);
  return imageLikeStats(imageId, file.imageLikes, username);
}

function toPublicComment(
  c: CommentRecord,
  viewer: string | null,
  replies: PublicComment[],
): PublicComment {
  return {
    id: c.id,
    imageId: c.imageId,
    parentId: c.parentId,
    authorUsername: c.authorUsername,
    body: c.body,
    createdAt: c.createdAt,
    pinned: c.pinned,
    likeCount: c.likedBy.length,
    likedByMe: Boolean(
      viewer &&
        c.likedBy.some((u) => usernameKey(u) === usernameKey(viewer)),
    ),
    replies,
  };
}

export async function listCommentsForImage(
  imageId: string,
  viewer: string | null,
): Promise<PublicComment[]> {
  const file = await readSocial();
  const rows = file.comments.filter((c) => c.imageId === imageId);
  const tops = rows.filter((c) => !c.parentId);
  const replies = rows.filter((c) => c.parentId);

  const sortedTops = [...tops].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return a.createdAt < b.createdAt ? 1 : -1;
  });

  return sortedTops.map((top) => {
    const kids = replies
      .filter((r) => r.parentId === top.id)
      .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1))
      .map((r) => toPublicComment(r, viewer, []));
    return toPublicComment(top, viewer, kids);
  });
}

export async function addComment(params: {
  imageId: string;
  parentId?: string | null;
  authorUsername: string;
  body: string;
}): Promise<CommentRecord> {
  const body = params.body.trim().slice(0, 2000);
  if (!body) throw new Error("Comment cannot be empty.");

  const file = await readSocial();
  let parentId: string | null = params.parentId || null;
  if (parentId) {
    const parent = file.comments.find((c) => c.id === parentId);
    if (!parent || parent.imageId !== params.imageId) {
      throw new Error("Parent comment not found.");
    }
    // One level of replies only — nest under the top-level parent
    if (parent.parentId) parentId = parent.parentId;
  }

  const comment: CommentRecord = {
    id: randomUUID(),
    imageId: params.imageId,
    parentId,
    authorUsername: params.authorUsername.trim().slice(0, 64),
    body,
    createdAt: new Date().toISOString(),
    pinned: false,
    likedBy: [],
  };
  file.comments.push(comment);
  await writeSocial(file);
  return comment;
}

export async function toggleCommentLike(
  commentId: string,
  username: string,
): Promise<CommentRecord> {
  const file = await readSocial();
  const idx = file.comments.findIndex((c) => c.id === commentId);
  if (idx < 0) throw new Error("Comment not found.");
  const comment = file.comments[idx];
  const key = usernameKey(username);
  const liked = comment.likedBy.some((u) => usernameKey(u) === key);
  const likedBy = liked
    ? comment.likedBy.filter((u) => usernameKey(u) !== key)
    : [...comment.likedBy, username.trim().slice(0, 64)];
  const updated = { ...comment, likedBy };
  file.comments[idx] = updated;
  await writeSocial(file);
  return updated;
}

export async function setCommentPinned(params: {
  commentId: string;
  pinned: boolean;
  imageId: string;
}): Promise<CommentRecord> {
  const file = await readSocial();
  const idx = file.comments.findIndex((c) => c.id === params.commentId);
  if (idx < 0) throw new Error("Comment not found.");
  const comment = file.comments[idx];
  if (comment.imageId !== params.imageId) {
    throw new Error("Comment not found.");
  }
  if (comment.parentId) {
    throw new Error("Only top-level comments can be pinned.");
  }
  // Unpin others when pinning one
  if (params.pinned) {
    for (let i = 0; i < file.comments.length; i++) {
      const c = file.comments[i];
      if (c.imageId === params.imageId && !c.parentId && c.pinned) {
        file.comments[i] = { ...c, pinned: false };
      }
    }
  }
  const updated = { ...comment, pinned: params.pinned };
  file.comments[idx] = updated;
  await writeSocial(file);
  return updated;
}

export async function deleteComment(
  commentId: string,
): Promise<CommentRecord | null> {
  const file = await readSocial();
  const idx = file.comments.findIndex((c) => c.id === commentId);
  if (idx < 0) return null;
  const [removed] = file.comments.splice(idx, 1);
  // Drop replies if deleting a top-level comment
  if (!removed.parentId) {
    file.comments = file.comments.filter((c) => c.parentId !== removed.id);
  }
  await writeSocial(file);
  return removed;
}

export async function getCommentById(
  commentId: string,
): Promise<CommentRecord | null> {
  const file = await readSocial();
  return file.comments.find((c) => c.id === commentId) || null;
}

export async function purgeSocialForImage(imageId: string): Promise<void> {
  const file = await readSocial();
  file.imageLikes = file.imageLikes.filter((l) => l.imageId !== imageId);
  file.comments = file.comments.filter((c) => c.imageId !== imageId);
  await writeSocial(file);
}
