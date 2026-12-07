/** ISO timestamp, or the literal "forever". */
export type UntilStamp = string;

export function isForever(until: string | null | undefined): boolean {
  return (until || "").trim().toLowerCase() === "forever";
}

export function isUntilActive(until: string | null | undefined): boolean {
  if (!until) return false;
  if (isForever(until)) return true;
  const t = Date.parse(until);
  if (Number.isNaN(t)) return false;
  return t > Date.now();
}

export function formatUntil(until: string | null | undefined): string {
  if (!until) return "not set";
  if (isForever(until)) return "forever";
  const t = Date.parse(until);
  if (Number.isNaN(t)) return until;
  return new Date(t).toLocaleString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZone: "Europe/Amsterdam",
  });
}

/** Add whole days from now; returns ISO. */
export function untilDaysFromNow(days: number): string {
  const ms = Math.max(0, days) * 24 * 60 * 60 * 1000;
  return new Date(Date.now() + ms).toISOString();
}

export function parsePositiveDays(raw: unknown, max: number): number {
  const n = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(n) || n <= 0) {
    throw new Error("Enter a positive number of days.");
  }
  const days = Math.floor(n);
  if (days > max) {
    throw new Error(`Maximum is ${max} days.`);
  }
  return days;
}
