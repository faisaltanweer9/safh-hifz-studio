import { getLocalDateKey, type HeatLevel } from "@/lib/hifz-analytics";
import type { OasisStateV3 } from "@/lib/oasis/types";

export type ActivityRangeKey = "7d" | "30d" | "all";

export interface ConsistencyDayCell {
  dateKey: string;
  label: string;
  eventsCount: number;
  listeningMinutes: number;
  frozen: boolean;
  level: HeatLevel;
}

export interface AggregatedActivityBucket {
  key: string;
  label: string;
  eventsCount: number;
  dropsAwarded: number;
  studyEvents: number;
  listeningEvents: number;
  dhikrCycles: number;
  frozen: boolean;
}

export interface ActivitySummaryMetrics {
  range: ActivityRangeKey;
  buckets: AggregatedActivityBucket[];
  totalEvents: number;
  activeDaysCount: number;
  recordedListeningMinutes: number | null; // null if zero recorded seconds
  hasSufficientData: boolean;
}

function addDays(anchor: Date, deltaDays: number): Date {
  const dt = new Date(anchor);
  dt.setDate(dt.getDate() + deltaDays);
  return dt;
}

/**
 * Builds an 84-day consistency grid strictly from real recorded activity (ledger + activityLog)
 * paired cleanly with frozen streak days. Never fabricates active days for streak lengths.
 */
export function buildConsistencyHeatmap(
  oasisState: OasisStateV3,
  activityLog: Record<string, number>,
  now = new Date(),
  totalDays = 84,
): ConsistencyDayCell[] {
  const eventsByDate = new Map<string, number>();
  for (const [dateKey, count] of Object.entries(activityLog)) {
    if (count > 0) eventsByDate.set(dateKey, Math.floor(count));
  }
  for (const entry of oasisState.activityLedger) {
    eventsByDate.set(entry.localDate, (eventsByDate.get(entry.localDate) ?? 0) + 1);
  }
  const frozenSet = new Set(oasisState.activityStreak.freezesUsedDates);

  const cells: ConsistencyDayCell[] = [];
  for (let offset = totalDays - 1; offset >= 0; offset -= 1) {
    const dt = addDays(now, -offset);
    const dateKey = getLocalDateKey(dt);
    const eventsCount = eventsByDate.get(dateKey) ?? 0;
    const frozen = eventsCount === 0 && frozenSet.has(dateKey);
    const level: HeatLevel =
      eventsCount === 0
        ? 0
        : eventsCount === 1
          ? 1
          : eventsCount <= 3
            ? 2
            : eventsCount <= 6
              ? 3
              : 4;

    cells.push({
      dateKey,
      label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      eventsCount,
      listeningMinutes: 0,
      frozen,
      level,
    });
  }
  return cells;
}

/**
 * Aggregates real recorded activity over 7d (daily), 30d (daily), or all-time (weekly intervals).
 * Never invents missing dates or reconstructs exact durations where absent.
 */
export function aggregateLearningActivity(
  oasisState: OasisStateV3,
  activityLog: Record<string, number>,
  range: ActivityRangeKey,
  now = new Date(),
): ActivitySummaryMetrics {
  const dayStats = new Map<
    string,
    {
      eventsCount: number;
      dropsAwarded: number;
      studyEvents: number;
      listeningEvents: number;
      dhikrCycles: number;
    }
  >();

  for (const [dateKey, legacyCount] of Object.entries(activityLog)) {
    if (legacyCount > 0) {
      dayStats.set(dateKey, {
        eventsCount: Math.floor(legacyCount),
        dropsAwarded: 0,
        studyEvents: Math.floor(legacyCount),
        listeningEvents: 0,
        dhikrCycles: 0,
      });
    }
  }

  // Merge canonical ledger entries cleanly without double-inflating identical dates
  const ledgerByDate = new Map<
    string,
    { events: number; drops: number; study: number; listen: number; dhikr: number }
  >();
  for (const entry of oasisState.activityLedger) {
    const cur = ledgerByDate.get(entry.localDate) ?? {
      events: 0,
      drops: 0,
      study: 0,
      listen: 0,
      dhikr: 0,
    };
    cur.events += 1;
    cur.drops += entry.dropsApplied;
    if (entry.category === "listen_ayah" || entry.category === "listen_duration") {
      cur.listen += 1;
    } else if (entry.category === "dhikr") {
      cur.dhikr += 1;
    } else {
      cur.study += 1;
    }
    ledgerByDate.set(entry.localDate, cur);
  }

  for (const [dateKey, led] of ledgerByDate.entries()) {
    const existing = dayStats.get(dateKey);
    dayStats.set(dateKey, {
      eventsCount: Math.max(existing?.eventsCount ?? 0, led.events),
      dropsAwarded: led.drops,
      studyEvents: Math.max(existing?.studyEvents ?? 0, led.study),
      listeningEvents: led.listen,
      dhikrCycles: led.dhikr,
    });
  }

  const frozenSet = new Set(oasisState.activityStreak.freezesUsedDates);

  if (range === "7d" || range === "30d") {
    const days = range === "7d" ? 7 : 30;
    const buckets: AggregatedActivityBucket[] = [];
    for (let offset = days - 1; offset >= 0; offset -= 1) {
      const dt = addDays(now, -offset);
      const dateKey = getLocalDateKey(dt);
      const st = dayStats.get(dateKey);
      buckets.push({
        key: dateKey,
        label:
          range === "7d"
            ? dt.toLocaleDateString("en-US", { weekday: "short" })
            : dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        eventsCount: st?.eventsCount ?? 0,
        dropsAwarded: st?.dropsAwarded ?? 0,
        studyEvents: st?.studyEvents ?? 0,
        listeningEvents: st?.listeningEvents ?? 0,
        dhikrCycles: st?.dhikrCycles ?? 0,
        frozen: (st?.eventsCount ?? 0) === 0 && frozenSet.has(dateKey),
      });
    }

    const totalEvents = buckets.reduce((acc, b) => acc + b.eventsCount, 0);
    const activeDaysCount = buckets.filter((b) => b.eventsCount > 0).length;
    const totalSecs = oasisState.listeningTotals.totalSecondsListened;

    return {
      range,
      buckets,
      totalEvents,
      activeDaysCount,
      recordedListeningMinutes: totalSecs > 0 ? Math.round(totalSecs / 60) : null,
      hasSufficientData: activeDaysCount > 0,
    };
  }

  // "all" range grouped cleanly into weekly intervals covering last 12 weeks (84 days) or earlier recorded dates
  const buckets: AggregatedActivityBucket[] = [];
  for (let weekIdx = 11; weekIdx >= 0; weekIdx -= 1) {
    let eventsCount = 0;
    let dropsAwarded = 0;
    let studyEvents = 0;
    let listeningEvents = 0;
    let dhikrCycles = 0;
    let frozenInWeek = false;
    const startDt = addDays(now, -(weekIdx * 7 + 6));
    const endDt = addDays(now, -(weekIdx * 7));

    for (let d = 0; d < 7; d += 1) {
      const key = getLocalDateKey(addDays(startDt, d));
      const st = dayStats.get(key);
      if (st) {
        eventsCount += st.eventsCount;
        dropsAwarded += st.dropsAwarded;
        studyEvents += st.studyEvents;
        listeningEvents += st.listeningEvents;
        dhikrCycles += st.dhikrCycles;
      } else if (frozenSet.has(key)) {
        frozenInWeek = true;
      }
    }

    buckets.push({
      key: getLocalDateKey(startDt),
      label: endDt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
      eventsCount,
      dropsAwarded,
      studyEvents,
      listeningEvents,
      dhikrCycles,
      frozen: eventsCount === 0 && frozenInWeek,
    });
  }

  const totalEvents = Array.from(dayStats.values()).reduce((sum, s) => sum + s.eventsCount, 0);
  const activeDaysCount = Array.from(dayStats.values()).filter((s) => s.eventsCount > 0).length;
  const totalSecs = oasisState.listeningTotals.totalSecondsListened;

  return {
    range,
    buckets,
    totalEvents,
    activeDaysCount,
    recordedListeningMinutes: totalSecs > 0 ? Math.round(totalSecs / 60) : null,
    hasSufficientData: activeDaysCount > 0,
  };
}
