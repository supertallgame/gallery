import { promises as fs } from "fs";
import path from "path";
import { randomUUID } from "crypto";
import {
  currentAnnouncePeriodKey,
  formatPeriodLabel,
} from "@/lib/amsterdam-week";

export type PlayerAnnounceLogEntry = {
  id: string;
  username: string;
  message: string;
  createdAt: string;
  recipientCount: number;
};

type AnnounceLogFile = {
  /** Amsterdam Sunday date YYYY-MM-DD that opened this log window. */
  periodKey: string;
  entries: PlayerAnnounceLogEntry[];
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function logPath(): string {
  return path.join(dataRoot(), "player-announce-log.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readRaw(): Promise<AnnounceLogFile> {
  await ensureParent();
  const periodKey = currentAnnouncePeriodKey();
  try {
    const raw = await fs.readFile(logPath(), "utf8");
    const parsed = JSON.parse(raw) as AnnounceLogFile;
    if (parsed?.periodKey === periodKey && Array.isArray(parsed.entries)) {
      return { periodKey, entries: parsed.entries };
    }
  } catch {
    /* start fresh */
  }
  return { periodKey, entries: [] };
}

async function writeFile(file: AnnounceLogFile) {
  await ensureParent();
  await fs.writeFile(logPath(), JSON.stringify(file, null, 2), "utf8");
}

/** Ensure the on-disk log matches the current Amsterdam week window. */
export async function getPlayerAnnounceLog(): Promise<{
  periodKey: string;
  periodLabel: string;
  entries: PlayerAnnounceLogEntry[];
}> {
  const file = await readRaw();
  // Persist a cleared file when the week rolled over.
  await writeFile(file);
  return {
    periodKey: file.periodKey,
    periodLabel: formatPeriodLabel(file.periodKey),
    entries: [...file.entries].sort((a, b) =>
      a.createdAt < b.createdAt ? 1 : -1,
    ),
  };
}

export async function appendPlayerAnnounceLog(params: {
  username: string;
  message: string;
  recipientCount: number;
}): Promise<PlayerAnnounceLogEntry> {
  const file = await readRaw();
  const entry: PlayerAnnounceLogEntry = {
    id: randomUUID(),
    username: params.username.trim().slice(0, 64),
    message: params.message.trim().slice(0, 500),
    createdAt: new Date().toISOString(),
    recipientCount: Math.max(0, params.recipientCount),
  };
  file.entries.unshift(entry);
  if (file.entries.length > 2000) file.entries = file.entries.slice(0, 2000);
  await writeFile(file);
  return entry;
}
