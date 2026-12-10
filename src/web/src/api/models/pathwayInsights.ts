// ─────────────────────────────────────────────────────────────────────────────
// Admin "Path insights" (GET /pathway/insights): where youth fall off their My Yoma paths and which
// courses lose them. Mirrors src/api/src/domain/Yoma.Core.Domain/Pathway/Models/PathwayInsightsContract.cs
// field for field (camelCase JSON). Counts and rates only: no youth is named, and a rate worked out
// from fewer than `minimumGroupSize` learners is `null` with a `hiddenReason`.
// ─────────────────────────────────────────────────────────────────────────────

/** GET /pathway/insights query; every field optional. Dates are ISO 8601. */
export interface PathwayInsightsFilter {
  goal?: string | null;
  countryId?: string | null;
  from?: string | null;
  to?: string | null;
}

/** A share (0 to 1) and the learners it was worked out from. */
export interface PathwayInsightsRate {
  value: number | null;
  base: number;
  /** "Fewer than 20 learners", "Last stage on the path", … when `value` is null */
  hiddenReason: string | null;
}

export interface PathwayInsightsGoalOption {
  key: string;
  label: string;
}

/** Ziqi's latest grade; every field null when the course is not graded. */
export interface PathwayInsightsQuality {
  /** Verified | NeedsReview | NotVerified */
  status: string | null;
  /** A | B | C | D | Ungraded */
  grade: string | null;
  gradeLabel: string | null;
}

/** "Did you take it?" answers for the course, from every learner asked. */
export interface PathwayInsightsFeedback {
  responses: number;
  ratings: number;
  averageRating: number | null;
  wouldRecommend: PathwayInsightsRate;
  tookIt: PathwayInsightsRate;
  /** at most three, newest first, shortened */
  recentComments: string[];
}

export interface PathwayInsightsCourse {
  opportunityId: string;
  title: string;
  goalKey: string;
  goalLabel: string;
  stageOrder: number;
  stageName: string;
  onPath: number;
  viewed: number;
  started: number;
  completed: number;
  swappedOut: number;
  /** started / on the path */
  startRate: PathwayInsightsRate;
  /** completed / started */
  completionRate: PathwayInsightsRate;
  /** completed it but never started the next stage */
  dropOffToNextStage: PathwayInsightsRate;
  stageMedianCompletionRate: number | null;
  isLessEngaging: boolean;
  /** "Less engaging than its peers" when isLessEngaging */
  engagementFlag: string | null;
  quality: PathwayInsightsQuality;
  feedback: PathwayInsightsFeedback;
}

export interface PathwayInsightsStage {
  order: number;
  name: string;
  learners: number;
  /** started at least one step of the stage: the funnel bar */
  reached: number;
  completed: number;
  /** share of the previous bar who never started this stage */
  lostFromPrevious: PathwayInsightsRate;
  isBiggestDrop: boolean;
  medianCompletionRate: number | null;
  courses: PathwayInsightsCourse[];
}

export interface PathwayInsightsGoal {
  key: string;
  label: string;
  /** youth with a step of this path in the period: the head of the funnel */
  learners: number;
  stages: PathwayInsightsStage[];
  biggestDropStageOrder: number | null;
  biggestDropNote: string | null;
}

export interface PathwayInsights {
  isSyntheticData: boolean;
  note: string | null;
  minimumGroupSize: number;
  privacyNote: string;
  hasData: boolean;
  /** "Collecting from the pilot" while there is no data */
  emptyNote: string | null;
  dateGenerated: string;
  goalOptions: PathwayInsightsGoalOption[];
  goals: PathwayInsightsGoal[];
  coursesLosingPeople: PathwayInsightsCourse[];
  unplacedSteps: number;
}
