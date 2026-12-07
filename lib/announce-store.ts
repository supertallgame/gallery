import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";

export type SiteAnnouncement = {
  id: string;
  message: string;
  createdAt: string;
  createdBy: string;
  active: boolean;
};

type AnnounceFile = {
  announcements: SiteAnnouncement[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function announcePath(): string {
  return path.join(dataRoot(), "announce.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readFile(): Promise<AnnounceFile> {
  await ensureParent();
  try {
    const raw = await fs.readFile(announcePath(), "utf8");
    const parsed = JSON.parse(raw) as AnnounceFile;
    return {
      announcements: Array.isArray(parsed?.announcements)
        ? parsed.announcements.filter(
            (a) =>
              a &&
              typeof a.id === "string" &&
              typeof a.message === "string" &&
              typeof a.createdAt === "string",
          )
        : [],
    };
  } catch {
    return { announcements: [] };
  }
}

async function writeFile(file: AnnounceFile) {
  await ensureParent();
  await fs.writeFile(announcePath(), JSON.stringify(file, null, 2), "utf8");
}

export async function getActiveAnnouncement(): Promise<SiteAnnouncement | null> {
  const file = await readFile();
  const active = file.announcements
    .filter((a) => a.active && a.message.trim())
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1));
  return active[0] || null;
}

export async function listAnnouncements(
  limit = 20,
): Promise<SiteAnnouncement[]> {
  const file = await readFile();
  return [...file.announcements]
    .sort((a, b) => (a.createdAt < b.createdAt ? 1 : -1))
    .slice(0, limit);
}

export async function publishAnnouncement(params: {
  message: string;
  createdBy: string;
}): Promise<SiteAnnouncement> {
  const message = params.message.trim().slice(0, 500);
  if (!message) throw new Error("Announcement cannot be empty.");
  const createdBy = params.createdBy.trim().slice(0, 64) || "admin";

  const file = await readFile();
  // Only one live banner at a time
  for (let i = 0; i < file.announcements.length; i++) {
    if (file.announcements[i].active) {
      file.announcements[i] = { ...file.announcements[i], active: false };
    }
  }
  const row: SiteAnnouncement = {
    id: randomUUID(),
    message,
    createdAt: new Date().toISOString(),
    createdBy,
    active: true,
  };
  file.announcements.unshift(row);
  if (file.announcements.length > 100) {
    file.announcements = file.announcements.slice(0, 100);
  }
  await writeFile(file);
  return row;
}

export async function clearActiveAnnouncement(): Promise<boolean> {
  const file = await readFile();
  let changed = false;
  for (let i = 0; i < file.announcements.length; i++) {
    if (file.announcements[i].active) {
      file.announcements[i] = { ...file.announcements[i], active: false };
      changed = true;
    }
  }
  if (changed) await writeFile(file);
  return changed;
}
