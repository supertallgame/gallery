import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export type SiteIdea = {
  id: string;
  username: string;
  body: string;
  createdAt: string;
  read: boolean;
  archived: boolean;
};

type IdeasFile = {
  ideas: SiteIdea[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function ideasPath(): string {
  return path.join(dataRoot(), "ideas.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readFile(): Promise<IdeasFile> {
  await ensureParent();
  try {
    const raw = await fs.readFile(ideasPath(), "utf8");
    const parsed = JSON.parse(raw) as IdeasFile;
    return {
      ideas: Array.isArray(parsed?.ideas) ? parsed.ideas : [],
    };
  } catch {
    return { ideas: [] };
  }
}

async function writeFile(file: IdeasFile) {
  await ensureParent();
  await fs.writeFile(ideasPath(), JSON.stringify(file, null, 2), "utf8");
}

export async function submitIdea(params: {
  username: string;
  body: string;
}): Promise<SiteIdea> {
  const body = params.body.trim().slice(0, 2000);
  if (!body) throw new Error("Write a short idea first.");
  if (body.length < 8) {
    throw new Error("Give a little more detail (at least a sentence).");
  }
  const username = params.username.trim().slice(0, 64);
  if (!username) throw new Error("Sign in to send an idea.");

  const file = await readFile();
  const idea: SiteIdea = {
    id: randomUUID(),
    username,
    body,
    createdAt: new Date().toISOString(),
    read: false,
    archived: false,
  };
  file.ideas.unshift(idea);
  // Keep the file from growing forever on busy volumes.
  if (file.ideas.length > 500) file.ideas = file.ideas.slice(0, 500);
  await writeFile(file);
  return idea;
}

export async function listIdeas(opts?: {
  includeArchived?: boolean;
  limit?: number;
}): Promise<SiteIdea[]> {
  const file = await readFile();
  const includeArchived = Boolean(opts?.includeArchived);
  const limit = opts?.limit ?? 100;
  return file.ideas
    .filter((i) => includeArchived || !i.archived)
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit);
}

export async function countUnreadIdeas(): Promise<number> {
  const file = await readFile();
  return file.ideas.filter((i) => !i.read && !i.archived).length;
}

export async function updateIdea(
  id: string,
  patch: { read?: boolean; archived?: boolean },
): Promise<SiteIdea | null> {
  const file = await readFile();
  const idx = file.ideas.findIndex((i) => i.id === id);
  if (idx < 0) return null;
  const next = {
    ...file.ideas[idx],
    ...(typeof patch.read === "boolean" ? { read: patch.read } : {}),
    ...(typeof patch.archived === "boolean"
      ? { archived: patch.archived }
      : {}),
  };
  file.ideas[idx] = next;
  await writeFile(file);
  return next;
}
