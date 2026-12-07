import { promises as fs } from "fs";
import path from "path";

export type FeaturedPick = {
  imageId: string;
  setBy: string;
  setAt: string;
};

export type WeeklyFeaturedPick = FeaturedPick & {
  /** ISO week key, e.g. 2026-W49 (Europe/Amsterdam) */
  weekKey: string;
};

type FeaturedFile = {
  adminFavoriteAllTime: FeaturedPick | null;
  adminFavoriteThisWeek: WeeklyFeaturedPick | null;
};

function dataRoot(): string {
  return process.env.DATA_DIR?.trim() || path.join(process.cwd(), "data");
}

function featuredPath(): string {
  return path.join(dataRoot(), "featured.json");
}

async function ensureParent() {
  await fs.mkdir(dataRoot(), { recursive: true });
}

async function readFile(): Promise<FeaturedFile> {
  await ensureParent();
  try {
    const raw = await fs.readFile(featuredPath(), "utf8");
    const parsed = JSON.parse(raw) as FeaturedFile;
    return {
      adminFavoriteAllTime: parsed?.adminFavoriteAllTime || null,
      adminFavoriteThisWeek: parsed?.adminFavoriteThisWeek || null,
    };
  } catch {
    return { adminFavoriteAllTime: null, adminFavoriteThisWeek: null };
  }
}

async function writeFile(file: FeaturedFile) {
  await ensureParent();
  await fs.writeFile(featuredPath(), JSON.stringify(file, null, 2), "utf8");
}

/** Current ISO week in Europe/Amsterdam, e.g. 2026-W49 */
export function currentWeekKey(now = new Date()): string {
  const fmt = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  });
  const parts = fmt.formatToParts(now);
  const y = Number(parts.find((p) => p.type === "year")?.value);
  const m = Number(parts.find((p) => p.type === "month")?.value);
  const d = Number(parts.find((p) => p.type === "day")?.value);
  // Approximate ISO week using local Amsterdam calendar date as UTC noon
  const date = new Date(Date.UTC(y, m - 1, d, 12));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil(
    ((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
  );
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export async function getFeaturedPicks(): Promise<{
  adminFavoriteAllTime: FeaturedPick | null;
  adminFavoriteThisWeek: WeeklyFeaturedPick | null;
  weekKey: string;
}> {
  const file = await readFile();
  const weekKey = currentWeekKey();
  const weekly = file.adminFavoriteThisWeek;
  return {
    adminFavoriteAllTime: file.adminFavoriteAllTime,
    adminFavoriteThisWeek:
      weekly && weekly.weekKey === weekKey ? weekly : null,
    weekKey,
  };
}

export async function setAdminFavoriteAllTime(params: {
  imageId: string;
  setBy: string;
}): Promise<FeaturedPick> {
  const file = await readFile();
  const pick: FeaturedPick = {
    imageId: params.imageId,
    setBy: params.setBy.trim().slice(0, 64) || "admin",
    setAt: new Date().toISOString(),
  };
  file.adminFavoriteAllTime = pick;
  await writeFile(file);
  return pick;
}

export async function setAdminFavoriteThisWeek(params: {
  imageId: string;
  setBy: string;
}): Promise<WeeklyFeaturedPick> {
  const file = await readFile();
  const pick: WeeklyFeaturedPick = {
    imageId: params.imageId,
    setBy: params.setBy.trim().slice(0, 64) || "admin",
    setAt: new Date().toISOString(),
    weekKey: currentWeekKey(),
  };
  file.adminFavoriteThisWeek = pick;
  await writeFile(file);
  return pick;
}

export async function clearAdminFavoriteAllTime(): Promise<void> {
  const file = await readFile();
  file.adminFavoriteAllTime = null;
  await writeFile(file);
}

export async function clearAdminFavoriteThisWeek(): Promise<void> {
  const file = await readFile();
  file.adminFavoriteThisWeek = null;
  await writeFile(file);
}
