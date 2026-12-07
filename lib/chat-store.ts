import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import { usernameKey } from "@/lib/player-auth";

export type ChatThread = {
  id: string;
  playerUsername: string;
  adminUsername: string;
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
  playerLastReadAt: string | null;
  adminLastReadAt: string | null;
};

export type ChatMessage = {
  id: string;
  chatId: string;
  authorUsername: string;
  /** Staff message in this thread — shown with the Admin tag. */
  fromAdmin: boolean;
  body: string;
  createdAt: string;
};

type ChatFile = {
  threads: ChatThread[];
  messages: ChatMessage[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function chatPath(): string {
  return path.join(dataRoot(), "chats.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readFile(): Promise<ChatFile> {
  await ensureParent();
  try {
    const raw = await fs.readFile(chatPath(), "utf8");
    const parsed = JSON.parse(raw) as ChatFile;
    return {
      threads: Array.isArray(parsed?.threads) ? parsed.threads : [],
      messages: Array.isArray(parsed?.messages) ? parsed.messages : [],
    };
  } catch {
    return { threads: [], messages: [] };
  }
}

async function writeFile(file: ChatFile) {
  await ensureParent();
  await fs.writeFile(chatPath(), JSON.stringify(file, null, 2), "utf8");
}

function sortThreads(rows: ChatThread[]): ChatThread[] {
  return [...rows].sort((a, b) => (a.updatedAt < b.updatedAt ? 1 : -1));
}

export async function startAdminChat(params: {
  adminUsername: string;
  playerUsername: string;
  openingMessage?: string;
}): Promise<{ thread: ChatThread; message: ChatMessage | null }> {
  const adminUsername = params.adminUsername.trim().slice(0, 64);
  const playerUsername = params.playerUsername.trim().slice(0, 64);
  if (!adminUsername || !playerUsername) {
    throw new Error("Missing usernames.");
  }
  if (usernameKey(adminUsername) === usernameKey(playerUsername)) {
    throw new Error("You cannot open a staff chat with yourself.");
  }

  const file = await readFile();
  const existing = file.threads.find(
    (t) =>
      !t.closedAt &&
      usernameKey(t.playerUsername) === usernameKey(playerUsername) &&
      usernameKey(t.adminUsername) === usernameKey(adminUsername),
  );
  if (existing) {
    return { thread: existing, message: null };
  }

  const now = new Date().toISOString();
  const thread: ChatThread = {
    id: randomUUID(),
    playerUsername,
    adminUsername,
    createdAt: now,
    updatedAt: now,
    closedAt: null,
    playerLastReadAt: null,
    adminLastReadAt: now,
  };
  file.threads.unshift(thread);

  let message: ChatMessage | null = null;
  const opening = (params.openingMessage || "").trim().slice(0, 4000);
  if (opening) {
    message = {
      id: randomUUID(),
      chatId: thread.id,
      authorUsername: adminUsername,
      fromAdmin: true,
      body: opening,
      createdAt: now,
    };
    file.messages.push(message);
  }

  await writeFile(file);
  return { thread, message };
}

export async function listChatsForAdmin(
  adminUsername: string,
  opts?: { includeClosed?: boolean },
): Promise<ChatThread[]> {
  const file = await readFile();
  const key = usernameKey(adminUsername);
  return sortThreads(
    file.threads.filter(
      (t) =>
        usernameKey(t.adminUsername) === key &&
        (opts?.includeClosed || !t.closedAt),
    ),
  );
}

export async function listOpenChatsForPlayer(
  playerUsername: string,
): Promise<ChatThread[]> {
  const file = await readFile();
  const key = usernameKey(playerUsername);
  return sortThreads(
    file.threads.filter(
      (t) => usernameKey(t.playerUsername) === key && !t.closedAt,
    ),
  );
}

export async function getChatById(id: string): Promise<ChatThread | null> {
  const file = await readFile();
  return file.threads.find((t) => t.id === id) || null;
}

export async function listMessages(
  chatId: string,
): Promise<ChatMessage[]> {
  const file = await readFile();
  return file.messages
    .filter((m) => m.chatId === chatId)
    .sort((a, b) => (a.createdAt < b.createdAt ? -1 : 1));
}

export async function addChatMessage(params: {
  chatId: string;
  authorUsername: string;
  fromAdmin: boolean;
  body: string;
}): Promise<{ thread: ChatThread; message: ChatMessage }> {
  const body = params.body.trim().slice(0, 4000);
  if (!body) throw new Error("Message cannot be empty.");

  const file = await readFile();
  const idx = file.threads.findIndex((t) => t.id === params.chatId);
  if (idx < 0) throw new Error("Chat not found.");
  const thread = file.threads[idx];
  if (thread.closedAt) throw new Error("This chat is closed.");

  const author = params.authorUsername.trim().slice(0, 64);
  const authorKey = usernameKey(author);
  if (params.fromAdmin) {
    if (usernameKey(thread.adminUsername) !== authorKey) {
      throw new Error("Only the assigned admin can reply here.");
    }
  } else if (usernameKey(thread.playerUsername) !== authorKey) {
    throw new Error("This chat is not yours.");
  }

  const now = new Date().toISOString();
  const message: ChatMessage = {
    id: randomUUID(),
    chatId: thread.id,
    authorUsername: author,
    fromAdmin: params.fromAdmin,
    body,
    createdAt: now,
  };
  file.messages.push(message);

  const next: ChatThread = {
    ...thread,
    updatedAt: now,
    adminLastReadAt: params.fromAdmin ? now : thread.adminLastReadAt,
    playerLastReadAt: params.fromAdmin ? thread.playerLastReadAt : now,
  };
  file.threads[idx] = next;

  // Cap growth
  if (file.messages.length > 20000) {
    file.messages = file.messages.slice(-15000);
  }

  await writeFile(file);
  return { thread: next, message };
}

export async function setChatClosed(
  chatId: string,
  closed: boolean,
): Promise<ChatThread | null> {
  const file = await readFile();
  const idx = file.threads.findIndex((t) => t.id === chatId);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  const next: ChatThread = {
    ...file.threads[idx],
    closedAt: closed ? now : null,
    updatedAt: now,
  };
  file.threads[idx] = next;
  await writeFile(file);
  return next;
}

export async function markChatRead(params: {
  chatId: string;
  asAdmin: boolean;
}): Promise<ChatThread | null> {
  const file = await readFile();
  const idx = file.threads.findIndex((t) => t.id === params.chatId);
  if (idx < 0) return null;
  const now = new Date().toISOString();
  const thread = file.threads[idx];
  const next: ChatThread = {
    ...thread,
    adminLastReadAt: params.asAdmin ? now : thread.adminLastReadAt,
    playerLastReadAt: params.asAdmin ? thread.playerLastReadAt : now,
  };
  file.threads[idx] = next;
  await writeFile(file);
  return next;
}

export function unreadForViewer(
  thread: ChatThread,
  messages: ChatMessage[],
  asAdmin: boolean,
): number {
  const since = asAdmin ? thread.adminLastReadAt : thread.playerLastReadAt;
  return messages.filter((m) => {
    if (asAdmin ? m.fromAdmin : !m.fromAdmin) return false;
    if (!since) return true;
    return m.createdAt > since;
  }).length;
}
