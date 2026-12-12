import type { OasisActivityLedgerEntry } from "@/lib/oasis/types";

function parseDateKeyToUtcMs(dateKey: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateKey)) return null;
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return null;
  return Date.UTC(y, m - 1, d);
}

/**
 * Counts distinct calendar days with genuine meaningful Quran learning activity
 * strictly inside the trailing 7-day window `[todayDateKey - 6 days, todayDateKey]`.
 */
export function countLastSevenActiveDays(
  ledger: OasisActivityLedgerEntry[],
  todayDateKey: string,
): number {
  const endMs = parseDateKeyToUtcMs(todayDateKey);
  if (endMs === null || !Array.isArray(ledger)) {
    return 0;
  }
  const startMs = endMs - 6 * 24 * 60 * 60 * 1000;
  const activeDates = new Set<string>();

  for (const entry of ledger) {
    if (!entry || entry.meaningfulUnits <= 0) continue;
    const entryMs = parseDateKeyToUtcMs(entry.localDate);
    if (entryMs === null) continue;
    if (entryMs >= startMs && entryMs <= endMs) {
      activeDates.add(entry.localDate);
    }
  }

  return Math.min(7, activeDates.size);
}

export function buildCircleSyncSignature(params: {
  circleId: string;
  dateKey: string;
  qualifiedToday: boolean;
  completedDaysLast7: number;
  focusAreaLabel: string;
}): string {
  return [
    params.circleId,
    params.dateKey,
    params.qualifiedToday ? "1" : "0",
    String(params.completedDaysLast7),
    params.focusAreaLabel.trim(),
  ].join("|");
}
