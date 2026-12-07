/** Calendar helpers for Europe/Amsterdam (CET/CEST). */

export function getAmsterdamParts(date = new Date()) {
  const formatter = new Intl.DateTimeFormat("en-US", {
    timeZone: "Europe/Amsterdam",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    weekday: "short",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  });
  const map: Record<string, string> = {};
  for (const part of formatter.formatToParts(date)) {
    if (part.type !== "literal") map[part.type] = part.value;
  }
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    weekday: map.weekday || "Sun",
    hour: Number(map.hour === "24" ? "0" : map.hour),
    minute: Number(map.minute),
    second: Number(map.second),
  };
}

/**
 * Player announcement moderation log resets every Sunday at 00:00
 * Europe/Amsterdam. The period key is that Sunday's Amsterdam date
 * as YYYY-MM-DD.
 */
export function currentAnnouncePeriodKey(now = new Date()): string {
  const p = getAmsterdamParts(now);
  const weekdayIndex: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const offset = weekdayIndex[p.weekday] ?? 0;
  // Noon UTC on the Amsterdam calendar day, then walk back to Sunday.
  const probe = new Date(Date.UTC(p.year, p.month - 1, p.day, 12, 0, 0));
  probe.setUTCDate(probe.getUTCDate() - offset);
  const y = probe.getUTCFullYear();
  const m = String(probe.getUTCMonth() + 1).padStart(2, "0");
  const d = String(probe.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function formatPeriodLabel(periodKey: string): string {
  return `Week of Sunday ${periodKey} (Europe/Amsterdam) — resets next Sunday 00:00 Dutch time`;
}
