import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { ensureDataMigrations } from "@/lib/data-migrations";
import { usernameKey } from "@/lib/player-auth";

export type Subscription = {
  subscriber: string;
  creator: string;
  createdAt: string;
};

export type NotificationType =
  | "new_frame"
  | "comment_reply"
  | "admin_force_private"
  | "admin_account_private"
  | "featured_all_time"
  | "featured_this_week"
  | "admin_chat"
  | "creator_announce"
  | "admin_broadcast";

export type SiteNotification = {
  id: string;
  recipient: string;
  type: NotificationType;
  /** Actor: artist, replier, or admin who took the action. */
  creatorUsername: string;
  imageId: string;
  imageTitle: string;
  /** Present for comment_reply — the new reply to open. */
  commentId?: string;
  /** Extra detail, e.g. "for 3 days" or "forever". */
  detail?: string;
  /** Optional deep link override (e.g. /featured). */
  href?: string;
  createdAt: string;
  read: boolean;
};

export type FrameFavorite = {
  username: string;
  imageId: string;
  createdAt: string;
};

type NotifyFile = {
  subscriptions: Subscription[];
  notifications: SiteNotification[];
  favorites: FrameFavorite[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function notifyPath(): string {
  return path.join(dataRoot(), "notify.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readFile(): Promise<NotifyFile> {
  await ensureDataMigrations();
  await ensureParent();
  try {
    const raw = await fs.readFile(notifyPath(), "utf8");
    const parsed = JSON.parse(raw) as NotifyFile;
    return {
      subscriptions: Array.isArray(parsed?.subscriptions)
        ? parsed.subscriptions
        : [],
      notifications: Array.isArray(parsed?.notifications)
        ? parsed.notifications
        : [],
      favorites: Array.isArray(parsed?.favorites) ? parsed.favorites : [],
    };
  } catch {
    return { subscriptions: [], notifications: [], favorites: [] };
  }
}

async function writeFile(file: NotifyFile) {
  await ensureParent();
  await fs.writeFile(notifyPath(), JSON.stringify(file, null, 2), "utf8");
}

export async function isSubscribed(
  subscriber: string,
  creator: string,
): Promise<boolean> {
  const file = await readFile();
  const subKey = usernameKey(subscriber);
  const creKey = usernameKey(creator);
  return file.subscriptions.some(
    (s) =>
      usernameKey(s.subscriber) === subKey && usernameKey(s.creator) === creKey,
  );
}

export async function listSubscriptions(
  subscriber: string,
): Promise<Subscription[]> {
  const file = await readFile();
  const key = usernameKey(subscriber);
  return file.subscriptions
    .filter((s) => usernameKey(s.subscriber) === key)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function listCreatorsIFollow(
  subscriber: string,
): Promise<string[]> {
  return (await listSubscriptions(subscriber)).map((s) => s.creator);
}

export async function countSubscribers(creator: string): Promise<number> {
  const file = await readFile();
  const creKey = usernameKey(creator);
  if (!creKey) return 0;
  return file.subscriptions.filter((s) => usernameKey(s.creator) === creKey)
    .length;
}

export async function listSubscriberUsernames(
  creator: string,
): Promise<string[]> {
  const file = await readFile();
  const creKey = usernameKey(creator);
  if (!creKey) return [];
  return file.subscriptions
    .filter((s) => usernameKey(s.creator) === creKey)
    .map((s) => s.subscriber);
}

export async function toggleSubscription(params: {
  subscriber: string;
  creator: string;
}): Promise<{ subscribed: boolean }> {
  const subscriber = params.subscriber.trim().slice(0, 64);
  const creator = params.creator.trim().slice(0, 64);
  if (!subscriber || !creator) throw new Error("Missing username.");

  const file = await readFile();
  const subKey = usernameKey(subscriber);
  const creKey = usernameKey(creator);
  const idx = file.subscriptions.findIndex(
    (s) =>
      usernameKey(s.subscriber) === subKey && usernameKey(s.creator) === creKey,
  );
  // Allow clearing a leftover self-subscribe; never create a new one.
  if (subKey === creKey) {
    if (idx >= 0) {
      file.subscriptions.splice(idx, 1);
      await writeFile(file);
      return { subscribed: false };
    }
    throw new Error("You cannot subscribe to yourself.");
  }
  if (idx >= 0) {
    file.subscriptions.splice(idx, 1);
    await writeFile(file);
    return { subscribed: false };
  }
  file.subscriptions.push({
    subscriber,
    creator,
    createdAt: new Date().toISOString(),
  });
  await writeFile(file);
  return { subscribed: true };
}

export async function notifySubscribersOfNewFrame(params: {
  creatorUsername: string;
  imageId: string;
  imageTitle: string;
}): Promise<number> {
  const creator = params.creatorUsername.trim();
  if (!creator) return 0;
  const creKey = usernameKey(creator);
  const file = await readFile();
  const recipients = file.subscriptions
    .filter((s) => usernameKey(s.creator) === creKey)
    .map((s) => s.subscriber);

  if (!recipients.length) return 0;

  const now = new Date().toISOString();
  for (const recipient of recipients) {
    if (usernameKey(recipient) === creKey) continue;
    file.notifications.unshift({
      id: randomUUID(),
      recipient,
      type: "new_frame",
      creatorUsername: creator,
      imageId: params.imageId,
      imageTitle: params.imageTitle || "New frame",
      createdAt: now,
      read: false,
    });
  }
  if (file.notifications.length > 2000) {
    file.notifications = file.notifications.slice(0, 2000);
  }
  await writeFile(file);
  return recipients.length;
}

async function pushNotification(
  note: Omit<SiteNotification, "id" | "createdAt" | "read">,
): Promise<boolean> {
  const recipient = note.recipient.trim().slice(0, 64);
  if (!recipient) return false;
  const file = await readFile();
  file.notifications.unshift({
    ...note,
    recipient,
    creatorUsername: (note.creatorUsername || "").trim().slice(0, 64),
    imageId: (note.imageId || "").trim(),
    imageTitle: (note.imageTitle || "").trim().slice(0, 120),
    detail: note.detail?.trim().slice(0, 200) || undefined,
    href: note.href?.trim().slice(0, 200) || undefined,
    id: randomUUID(),
    createdAt: new Date().toISOString(),
    read: false,
  });
  if (file.notifications.length > 2000) {
    file.notifications = file.notifications.slice(0, 2000);
  }
  await writeFile(file);
  return true;
}

export async function notifyCommentReply(params: {
  recipientUsername: string;
  actorUsername: string;
  imageId: string;
  imageTitle: string;
  commentId: string;
}): Promise<boolean> {
  const recipient = params.recipientUsername.trim().slice(0, 64);
  const actor = params.actorUsername.trim().slice(0, 64);
  if (!recipient || !actor || !params.imageId || !params.commentId) return false;
  if (usernameKey(recipient) === usernameKey(actor)) return false;

  return pushNotification({
    recipient,
    type: "comment_reply",
    creatorUsername: actor,
    imageId: params.imageId,
    imageTitle: params.imageTitle || "a frame",
    commentId: params.commentId,
  });
}

/** Frame take-down (forced private). Never used for bans. */
export async function notifyAdminForcePrivate(params: {
  recipientUsername: string;
  adminUsername: string;
  imageId: string;
  imageTitle: string;
  untilLabel: string;
}): Promise<boolean> {
  const recipient = params.recipientUsername.trim().slice(0, 64);
  const admin = params.adminUsername.trim().slice(0, 64);
  if (!recipient || !params.imageId) return false;
  if (admin && usernameKey(recipient) === usernameKey(admin)) return false;

  return pushNotification({
    recipient,
    type: "admin_force_private",
    creatorUsername: admin || "admin",
    imageId: params.imageId,
    imageTitle: params.imageTitle || "your frame",
    detail: params.untilLabel,
    href: `/p/${encodeURIComponent(params.imageId)}`,
  });
}

/** Player wall hidden by staff (not a ban). */
export async function notifyAdminAccountPrivate(params: {
  recipientUsername: string;
  adminUsername: string;
  untilLabel: string;
}): Promise<boolean> {
  const recipient = params.recipientUsername.trim().slice(0, 64);
  const admin = params.adminUsername.trim().slice(0, 64);
  if (!recipient) return false;
  if (admin && usernameKey(recipient) === usernameKey(admin)) return false;

  return pushNotification({
    recipient,
    type: "admin_account_private",
    creatorUsername: admin || "admin",
    imageId: "",
    imageTitle: "",
    detail: params.untilLabel,
    href: `/u/${encodeURIComponent(recipient)}`,
  });
}

/** Player wall announcement → Alerts for every subscriber. */
export async function notifyCreatorAnnouncement(params: {
  creatorUsername: string;
  message: string;
}): Promise<number> {
  const creator = params.creatorUsername.trim().slice(0, 64);
  const message = params.message.trim().slice(0, 500);
  if (!creator || !message) return 0;
  const creKey = usernameKey(creator);
  const file = await readFile();
  const recipients = file.subscriptions
    .filter((s) => usernameKey(s.creator) === creKey)
    .map((s) => s.subscriber);
  if (!recipients.length) return 0;

  const now = new Date().toISOString();
  for (const recipient of recipients) {
    if (usernameKey(recipient) === creKey) continue;
    file.notifications.unshift({
      id: randomUUID(),
      recipient,
      type: "creator_announce",
      creatorUsername: creator,
      imageId: "",
      imageTitle: "",
      detail: message,
      href: `/u/${encodeURIComponent(creator)}`,
      createdAt: now,
      read: false,
    });
  }
  if (file.notifications.length > 5000) {
    file.notifications = file.notifications.slice(0, 5000);
  }
  await writeFile(file);
  return recipients.filter((r) => usernameKey(r) !== creKey).length;
}

/** Staff Alert to every player account. */
export async function notifyAdminBroadcast(params: {
  adminUsername: string;
  message: string;
  recipientUsernames: string[];
}): Promise<number> {
  const admin = params.adminUsername.trim().slice(0, 64) || "admin";
  const message = params.message.trim().slice(0, 500);
  if (!message) return 0;
  const recipients = [
    ...new Set(
      params.recipientUsernames
        .map((u) => u.trim().slice(0, 64))
        .filter(Boolean),
    ),
  ];
  if (!recipients.length) return 0;

  const file = await readFile();
  const now = new Date().toISOString();
  for (const recipient of recipients) {
    file.notifications.unshift({
      id: randomUUID(),
      recipient,
      type: "admin_broadcast",
      creatorUsername: admin,
      imageId: "",
      imageTitle: "",
      detail: message,
      href: "/",
      createdAt: now,
      read: false,
    });
  }
  if (file.notifications.length > 8000) {
    file.notifications = file.notifications.slice(0, 8000);
  }
  await writeFile(file);
  return recipients.length;
}

export async function notifyAdminChatStarted(params: {
  recipientUsername: string;
  adminUsername: string;
  chatId: string;
}): Promise<boolean> {
  const recipient = params.recipientUsername.trim().slice(0, 64);
  const admin = params.adminUsername.trim().slice(0, 64);
  if (!recipient || !params.chatId) return false;
  if (admin && usernameKey(recipient) === usernameKey(admin)) return false;

  return pushNotification({
    recipient,
    type: "admin_chat",
    creatorUsername: admin || "admin",
    imageId: "",
    imageTitle: "",
    detail: params.chatId,
    href: "/?chat=1",
  });
}

export async function notifyFeatured(params: {
  recipientUsername: string;
  adminUsername: string;
  imageId: string;
  imageTitle: string;
  kind: "all_time" | "this_week";
}): Promise<boolean> {
  const recipient = params.recipientUsername.trim().slice(0, 64);
  const admin = params.adminUsername.trim().slice(0, 64);
  if (!recipient || !params.imageId) return false;
  if (admin && usernameKey(recipient) === usernameKey(admin)) return false;

  return pushNotification({
    recipient,
    type:
      params.kind === "all_time" ? "featured_all_time" : "featured_this_week",
    creatorUsername: admin || "admin",
    imageId: params.imageId,
    imageTitle: params.imageTitle || "your frame",
    href: "/featured",
  });
}

export async function listNotifications(
  recipient: string,
  opts?: { unreadOnly?: boolean; limit?: number },
): Promise<SiteNotification[]> {
  const file = await readFile();
  const key = usernameKey(recipient);
  let rows = file.notifications.filter(
    (n) => usernameKey(n.recipient) === key,
  );
  if (opts?.unreadOnly) rows = rows.filter((n) => !n.read);
  rows.sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  const limit = opts?.limit ?? 40;
  return rows.slice(0, limit);
}

export async function unreadCount(recipient: string): Promise<number> {
  const file = await readFile();
  const key = usernameKey(recipient);
  return file.notifications.filter(
    (n) => usernameKey(n.recipient) === key && !n.read,
  ).length;
}

export async function markNotificationsRead(
  recipient: string,
  ids?: string[],
): Promise<number> {
  const file = await readFile();
  const key = usernameKey(recipient);
  let changed = 0;
  const idSet = ids?.length ? new Set(ids) : null;
  for (let i = 0; i < file.notifications.length; i++) {
    const n = file.notifications[i];
    if (usernameKey(n.recipient) !== key || n.read) continue;
    if (idSet && !idSet.has(n.id)) continue;
    file.notifications[i] = { ...n, read: true };
    changed += 1;
  }
  if (changed) await writeFile(file);
  return changed;
}

export async function isFavorited(
  username: string,
  imageId: string,
): Promise<boolean> {
  const file = await readFile();
  const key = usernameKey(username);
  return file.favorites.some(
    (f) => usernameKey(f.username) === key && f.imageId === imageId,
  );
}

export async function getFavoriteFlags(
  username: string | null,
  imageIds: string[],
): Promise<Record<string, boolean>> {
  const out: Record<string, boolean> = {};
  for (const id of imageIds) out[id] = false;
  if (!username) return out;
  const file = await readFile();
  const key = usernameKey(username);
  for (const f of file.favorites) {
    if (usernameKey(f.username) === key && out[f.imageId] !== undefined) {
      out[f.imageId] = true;
    }
  }
  return out;
}

export async function listFavoriteImageIds(
  username: string,
): Promise<FrameFavorite[]> {
  const file = await readFile();
  const key = usernameKey(username);
  return file.favorites
    .filter((f) => usernameKey(f.username) === key)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
}

export async function toggleFavorite(params: {
  username: string;
  imageId: string;
}): Promise<{ favorited: boolean }> {
  const username = params.username.trim().slice(0, 64);
  const imageId = params.imageId.trim();
  if (!username || !imageId) throw new Error("Missing favorite target.");

  const file = await readFile();
  const key = usernameKey(username);
  const idx = file.favorites.findIndex(
    (f) => usernameKey(f.username) === key && f.imageId === imageId,
  );
  if (idx >= 0) {
    file.favorites.splice(idx, 1);
    await writeFile(file);
    return { favorited: false };
  }
  file.favorites.push({
    username,
    imageId,
    createdAt: new Date().toISOString(),
  });
  await writeFile(file);
  return { favorited: true };
}

export async function purgeFavoritesForImage(imageId: string): Promise<void> {
  const file = await readFile();
  const next = file.favorites.filter((f) => f.imageId !== imageId);
  if (next.length === file.favorites.length) return;
  file.favorites = next;
  await writeFile(file);
}
