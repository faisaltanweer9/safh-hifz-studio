import type { SharedDayPresence } from "@/lib/circles/types";
import type { OasisActivityLedgerEntry } from "@/lib/oasis/types";

function parseDateKeyToUtcMs(dateKey: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

function formatUtcMsToDateKey(ms: number): string {
  const dt = new Date(ms);
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const d = String(dt.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

/**
 * Returns the exact 7 trailing calendar days `[today - 6 days .. today]` annotated with
 * genuine active status from meaningful ledger activity (never fabricated from aggregates).
 */
export function buildTrailingSevenDaysPresence(
  ledger: OasisActivityLedgerEntry[],
  todayDateKey: string,
): SharedDayPresence[] {
  const endMs = parseDateKeyToUtcMs(todayDateKey);
  if (endMs === null) {
    return [];
  }
  const activeDates = new Set<string>();
  if (Array.isArray(ledger)) {
    for (const entry of ledger) {
      if (!entry || entry.meaningfulUnits <= 0) continue;
      if (/^\d{4}-\d{2}-\d{2}$/.test(entry.localDate)) {
        activeDates.add(entry.localDate);
      }
    }
  }

  const out: SharedDayPresence[] = [];
  for (let offset = 6; offset >= 0; offset -= 1) {
    const key = formatUtcMsToDateKey(endMs - offset * 24 * 60 * 60 * 1000);
    out.push({ dateKey: key, active: activeDates.has(key) });
  }
  return out;
}

/**
 * Counts distinct calendar days with genuine meaningful Quran learning activity
 * strictly inside the trailing 7-day window `[todayDateKey - 6 days, todayDateKey]`.
 */
export function countLastSevenActiveDays(
  ledger: OasisActivityLedgerEntry[],
  todayDateKey: string,
): number {
  return buildTrailingSevenDaysPresence(ledger, todayDateKey).filter((d) => d.active).length;
}

export function buildCircleSyncSignature(params: {
  circleId: string;
  dateKey: string;
  qualifiedToday: boolean;
  completedDaysLast7: number;
  trailing7Days?: SharedDayPresence[];
  focusAreaLabel: string;
}): string {
  const weekBits = Array.isArray(params.trailing7Days)
    ? params.trailing7Days.map((d) => (d.active ? "1" : "0")).join("")
    : "";
  return [
    params.circleId,
    params.dateKey,
    params.qualifiedToday ? "1" : "0",
    String(params.completedDaysLast7),
    weekBits,
    params.focusAreaLabel.trim(),
  ].join("|");
}
