import {
  FEATURE_RESEARCH_ITEMS,
  ISSUE_SEVERITIES,
  ISSUE_STATUSES,
  OBSERVED_TASKS,
  type FeatureResearchKey,
  type FeedbackSubmissionRecord,
  type IssueSeverity,
  type IssueStatus,
  type ObservedTaskId,
  type ObservedTaskRecord,
  type ResearchIssueRecord,
} from "@/lib/feedback/constants";

/**
 * Standard SUS calculation (Brooke 1996):
 * Requires ALL 10 responses in [1..5]. Incomplete arrays strictly return null.
 * Odd items (index 0,2,4,6,8): r - 1
 * Even items (index 1,3,5,7,9): 5 - r
 * Sum * 2.5 => score in [0, 100] (never a percentage).
 */
export function calculateSusScore(responses: unknown): number | null {
  if (!Array.isArray(responses) || responses.length !== 10) {
    return null;
  }
  let sum = 0;
  for (let i = 0; i < 10; i += 1) {
    const val = Number(responses[i]);
    if (!Number.isInteger(val) || val < 1 || val > 5) {
      return null;
    }
    const itemNumber = i + 1;
    sum += itemNumber % 2 === 1 ? val - 1 : 5 - val;
  }
  return Math.round(sum * 2.5 * 10) / 10;
}

export function calculateMedian(values: number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  if (sorted.length % 2 === 1) {
    return sorted[mid]!;
  }
  return Math.round(((sorted[mid - 1]! + sorted[mid]!) / 2) * 10) / 10;
}

export function calculateMean(values: number[]): number | null {
  if (values.length === 0) return null;
  const total = values.reduce((acc, v) => acc + v, 0);
  return Math.round((total / values.length) * 10) / 10;
}

export interface TaskAggregateRow {
  taskId: ObservedTaskId;
  title: string;
  attemptedCount: number;
  notAttemptedCount: number;
  independentCount: number;
  assistedCount: number;
  failedCount: number;
  independentRate: number | null;
  assistedRate: number | null;
  failedRate: number | null;
  meanSeq: number | null;
  seqSampleSize: number;
  medianDurationSec: number | null;
  durationSampleSize: number;
}

export interface FeatureRatingAggregate {
  key: FeatureResearchKey;
  label: string;
  meanScore: number | null;
  sampleSize: number;
  naCount: number;
}

export interface RoundComparisonRow {
  researchRound: string;
  responseCount: number;
  susCompleteCount: number;
  susMean: number | null;
  satisfactionMean: number | null;
  satisfactionCount: number;
}

export interface ResearchAggregateSummary {
  totalSubmissions: number;
  quickCount: number;
  researchCount: number;
  uniqueParticipantCount: number;
  satisfaction: {
    mean: number | null;
    sampleSize: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
  returnIntention: {
    mean: number | null;
    sampleSize: number;
    distribution: Record<1 | 2 | 3 | 4 | 5, number>;
  };
  sus: {
    completeCount: number;
    incompleteCount: number;
    meanScore: number | null;
    medianScore: number | null;
    scores: number[];
  };
  featureExplorationCounts: Array<{ feature: string; count: number }>;
  mostValuableCounts: Array<{ feature: string; count: number }>;
  featureRatings: FeatureRatingAggregate[];
  tasks: TaskAggregateRow[];
  issuesBySeverity: Record<IssueSeverity, number>;
  issuesByStatus: Record<IssueStatus, number>;
  roundComparisons: RoundComparisonRow[];
  availableRounds: string[];
  availableBuilds: string[];
}

export function computeResearchAggregate(params: {
  responses: FeedbackSubmissionRecord[];
  tasks: ObservedTaskRecord[];
  issues: ResearchIssueRecord[];
  filterRound?: string;
  filterBuild?: string;
}): ResearchAggregateSummary {
  const allRounds = new Set<string>();
  const allBuilds = new Set<string>();
  for (const r of params.responses) {
    if (r.researchRound) allRounds.add(r.researchRound);
    if (r.buildVersion) allBuilds.add(r.buildVersion);
  }
  for (const t of params.tasks) {
    if (t.researchRound) allRounds.add(t.researchRound);
    if (t.buildVersion) allBuilds.add(t.buildVersion);
  }

  const responses = params.responses.filter((r) => {
    if (params.filterRound && r.researchRound !== params.filterRound) return false;
    if (params.filterBuild && r.buildVersion !== params.filterBuild) return false;
    return true;
  });

  const tasks = params.tasks.filter((t) => {
    if (params.filterRound && t.researchRound !== params.filterRound) return false;
    if (params.filterBuild && t.buildVersion !== params.filterBuild) return false;
    return true;
  });

  const issues = params.issues.filter((iss) => {
    if (params.filterRound && iss.researchRound !== params.filterRound) return false;
    if (params.filterBuild && iss.buildVersion !== params.filterBuild) return false;
    return true;
  });

  const participantSet = new Set<string>();
  const satDist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const satValues: number[] = [];
  const returnDist: Record<1 | 2 | 3 | 4 | 5, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  const returnValues: number[] = [];
  const susScores: number[] = [];
  let incompleteSusCount = 0;

  const exploredMap = new Map<string, number>();
  const valuableMap = new Map<string, number>();

  for (const r of responses) {
    if (r.participantId) {
      participantSet.add(r.participantId);
    }
    if (r.overallSatisfaction && r.overallSatisfaction >= 1 && r.overallSatisfaction <= 5) {
      const k = r.overallSatisfaction as 1 | 2 | 3 | 4 | 5;
      satDist[k] += 1;
      satValues.push(k);
    }
    if (r.returnIntention && r.returnIntention >= 1 && r.returnIntention <= 5) {
      const k = r.returnIntention as 1 | 2 | 3 | 4 | 5;
      returnDist[k] += 1;
      returnValues.push(k);
    }
    if (Array.isArray(r.susResponses)) {
      const score = calculateSusScore(r.susResponses);
      if (score !== null) {
        susScores.push(score);
      } else {
        incompleteSusCount += 1;
      }
    }
    for (const feat of r.exploredFeatures ?? []) {
      exploredMap.set(feat, (exploredMap.get(feat) ?? 0) + 1);
    }
    if (r.mostValuableFeature) {
      valuableMap.set(
        r.mostValuableFeature,
        (valuableMap.get(r.mostValuableFeature) ?? 0) + 1,
      );
    }
  }

  const featureRatings: FeatureRatingAggregate[] = FEATURE_RESEARCH_ITEMS.map((item) => {
    const nums: number[] = [];
    let naCount = 0;
    for (const r of responses) {
      const val = r.featureRatings?.[item.key];
      if (val === "na") {
        naCount += 1;
      } else if (typeof val === "number" && val >= 1 && val <= 5) {
        nums.push(val);
      }
    }
    return {
      key: item.key,
      label: item.label,
      meanScore: calculateMean(nums),
      sampleSize: nums.length,
      naCount,
    };
  });

  const taskRows: TaskAggregateRow[] = OBSERVED_TASKS.map((meta) => {
    const subset = tasks.filter((t) => t.taskId === meta.id);
    const notAttemptedCount = subset.filter((t) => t.outcome === "not_attempted").length;
    const attempted = subset.filter((t) => t.outcome !== "not_attempted");
    const attemptedCount = attempted.length;
    const independentCount = attempted.filter((t) => t.outcome === "independent").length;
    const assistedCount = attempted.filter((t) => t.outcome === "assisted").length;
    const failedCount = attempted.filter((t) => t.outcome === "failed").length;

    const seqNums = attempted
      .map((t) => t.seqScore)
      .filter((s): s is number => typeof s === "number" && s >= 1 && s <= 7);
    const durNums = attempted
      .map((t) => t.durationSec)
      .filter((d): d is number => typeof d === "number" && d >= 0);

    return {
      taskId: meta.id,
      title: meta.title,
      attemptedCount,
      notAttemptedCount,
      independentCount,
      assistedCount,
      failedCount,
      independentRate:
        attemptedCount > 0 ? Math.round((independentCount / attemptedCount) * 100) : null,
      assistedRate:
        attemptedCount > 0 ? Math.round((assistedCount / attemptedCount) * 100) : null,
      failedRate:
        attemptedCount > 0 ? Math.round((failedCount / attemptedCount) * 100) : null,
      meanSeq: calculateMean(seqNums),
      seqSampleSize: seqNums.length,
      medianDurationSec: calculateMedian(durNums),
      durationSampleSize: durNums.length,
    };
  });

  const issuesBySeverity = Object.fromEntries(
    ISSUE_SEVERITIES.map((s) => [s, 0]),
  ) as Record<IssueSeverity, number>;
  const issuesByStatus = Object.fromEntries(
    ISSUE_STATUSES.map((s) => [s, 0]),
  ) as Record<IssueStatus, number>;
  for (const iss of issues) {
    issuesBySeverity[iss.severity] = (issuesBySeverity[iss.severity] ?? 0) + 1;
    issuesByStatus[iss.status] = (issuesByStatus[iss.status] ?? 0) + 1;
  }

  // Round comparison across all unfiltered responses
  const roundsMap = new Map<string, FeedbackSubmissionRecord[]>();
  for (const r of params.responses) {
    const key = r.researchRound || "unspecified";
    const arr = roundsMap.get(key) ?? [];
    arr.push(r);
    roundsMap.set(key, arr);
  }
  const roundComparisons: RoundComparisonRow[] = Array.from(roundsMap.entries()).map(
    ([roundName, rows]) => {
      const roundSus = rows
        .map((r) => calculateSusScore(r.susResponses))
        .filter((s): s is number => s !== null);
      const roundSat = rows
        .map((r) => r.overallSatisfaction)
        .filter((s): s is number => typeof s === "number" && s >= 1 && s <= 5);
      return {
        researchRound: roundName,
        responseCount: rows.length,
        susCompleteCount: roundSus.length,
        susMean: calculateMean(roundSus),
        satisfactionMean: calculateMean(roundSat),
        satisfactionCount: roundSat.length,
      };
    },
  );

  return {
    totalSubmissions: responses.length,
    quickCount: responses.filter((r) => r.submissionKind === "quick").length,
    researchCount: responses.filter((r) => r.submissionKind === "research").length,
    uniqueParticipantCount: participantSet.size,
    satisfaction: {
      mean: calculateMean(satValues),
      sampleSize: satValues.length,
      distribution: satDist,
    },
    returnIntention: {
      mean: calculateMean(returnValues),
      sampleSize: returnValues.length,
      distribution: returnDist,
    },
    sus: {
      completeCount: susScores.length,
      incompleteCount: incompleteSusCount,
      meanScore: calculateMean(susScores),
      medianScore: calculateMedian(susScores),
      scores: susScores,
    },
    featureExplorationCounts: Array.from(exploredMap.entries())
      .map(([feature, count]) => ({ feature, count }))
      .sort((a, b) => b.count - a.count),
    mostValuableCounts: Array.from(valuableMap.entries())
      .map(([feature, count]) => ({ feature, count }))
      .sort((a, b) => b.count - a.count),
    featureRatings,
    tasks: taskRows,
    issuesBySeverity,
    issuesByStatus,
    roundComparisons,
    availableRounds: Array.from(allRounds).sort(),
    availableBuilds: Array.from(allBuilds).sort(),
  };
}
