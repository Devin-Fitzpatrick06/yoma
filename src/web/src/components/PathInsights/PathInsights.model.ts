import type {
  PathwayInsightsCourse,
  PathwayInsightsFeedback,
  PathwayInsightsFilter,
  PathwayInsightsGoal,
  PathwayInsightsQuality,
  PathwayInsightsRate,
} from "~/api/models/pathwayInsights";

// ─────────────────────────────────────────────────────────────────────────────
// Admin "Path insights": the words and numbers the page shows, worked out from the API's figures.
// Pure, so every rule is tested without rendering. Nothing here carries meaning by colour alone:
// each state has its own words.
// ─────────────────────────────────────────────────────────────────────────────

export const COLLECTING_TEXT = "Collecting from the pilot";
export const NO_FEEDBACK_TEXT = "No feedback yet";
export const NOT_GRADED_TEXT = "Not graded yet";

const SYNTHETIC_DEFAULT_TEXT =
  "These figures come from synthetic demo learners, not real youth.";

/** The banner's sentence: the API's note without its "Demo data:" lead, which the heading says. */
export const syntheticNoteText = (note: string | null | undefined): string => {
  const text = note?.replace(/^\s*demo data\s*:\s*/i, "").trim();
  return text
    ? text.charAt(0).toUpperCase() + text.slice(1)
    : SYNTHETIC_DEFAULT_TEXT;
};

/** "Fewer than 20 learners: hidden to protect privacy" */
export const privacyHiddenText = (minimumGroupSize: number): string =>
  `Fewer than ${minimumGroupSize} learners: hidden to protect privacy`;

/** A share as a whole percent ("45%"); null when there is no figure. */
export const formatPercent = (
  value: number | null | undefined,
): string | null =>
  typeof value === "number" && Number.isFinite(value)
    ? `${Math.round(Math.min(Math.max(value, 0), 1) * 100)}%`
    : null;

/**
 * A rate in words: the percent when it can be shown, otherwise why not. The privacy floor reads
 * "Fewer than 20 learners: hidden to protect privacy"; any other reason is passed on as is.
 */
export const rateText = (
  rate: PathwayInsightsRate | null | undefined,
  minimumGroupSize: number,
): string => {
  const percent = formatPercent(rate?.value);
  if (percent) return percent;
  const reason = rate?.hiddenReason?.trim();
  if (!reason || /^fewer than/i.test(reason))
    return privacyHiddenText(minimumGroupSize);
  return reason;
};

/** True when the figure is held back by the privacy floor (not "last stage" and the like). */
export const isPrivacyHidden = (
  rate: PathwayInsightsRate | null | undefined,
): boolean =>
  rate?.value == null && /^fewer than/i.test(rate?.hiddenReason ?? "");

export interface FunnelBar {
  key: string;
  label: string;
  count: number;
  /** width of the bar, 0 to 100, against the goal's learners */
  widthPercent: number;
  /** "12% lost", the reason it is hidden, or null for the first bar */
  lostText: string | null;
  isBiggestDrop: boolean;
}

/** The goal's funnel: everyone with the path, then those who started each stage. */
export const funnelBars = (
  goal: PathwayInsightsGoal,
  minimumGroupSize: number,
): FunnelBar[] => {
  const top = Math.max(goal.learners, 1);
  const width = (count: number) =>
    Math.round((Math.max(count, 0) / top) * 1000) / 10;

  return [
    {
      key: "path",
      label: "Had the path",
      count: goal.learners,
      widthPercent: goal.learners > 0 ? 100 : 0,
      lostText: null,
      isBiggestDrop: false,
    },
    ...goal.stages.map((stage) => {
      const percent = formatPercent(stage.lostFromPrevious.value);
      return {
        key: `stage-${stage.order}`,
        label: `Stage ${stage.order}: ${stage.name}`,
        count: stage.reached,
        widthPercent: width(stage.reached),
        lostText: percent
          ? `${percent} lost`
          : rateText(stage.lostFromPrevious, minimumGroupSize),
        isBiggestDrop: stage.isBiggestDrop,
      };
    }),
  ];
};

/** "29% vs stage median 91%", or the reason the rate is hidden. */
export const completionVsMedian = (
  course: PathwayInsightsCourse,
  minimumGroupSize: number,
): string => {
  const rate = rateText(course.completionRate, minimumGroupSize);
  const median = formatPercent(course.stageMedianCompletionRate);
  if (course.completionRate.value == null || !median) return rate;
  return `${rate} vs stage median ${median}`;
};

/** "Grade B · Good", or "Not graded yet". */
export const gradeText = (quality: PathwayInsightsQuality): string => {
  if (!quality.grade || quality.grade === "Ungraded") return NOT_GRADED_TEXT;
  return quality.gradeLabel
    ? `Grade ${quality.grade} · ${quality.gradeLabel}`
    : `Grade ${quality.grade}`;
};

/** "3.2 out of 5 from 12 ratings, 14 took it", "14 took it, no ratings", or "No feedback yet". */
export const feedbackText = (feedback: PathwayInsightsFeedback): string => {
  if (feedback.responses === 0) return NO_FEEDBACK_TEXT;
  const took = `${feedback.responses} took it`;
  if (feedback.averageRating == null || feedback.ratings === 0)
    return `${took}, no ratings`;
  return `${feedback.averageRating.toFixed(1)} out of 5 from ${feedback.ratings} ${
    feedback.ratings === 1 ? "rating" : "ratings"
  }, ${took}`;
};

/** The flag column: the API's words, or "In line with its peers" / "Not enough learners to compare". */
export const engagementText = (course: PathwayInsightsCourse): string => {
  if (course.engagementFlag) return course.engagementFlag;
  if (
    course.completionRate.value == null ||
    course.stageMedianCompletionRate == null
  )
    return "Not enough learners to compare";
  return "In line with its peers";
};

/** The course's own funnel for the drill-down. */
export const courseFunnel = (
  course: PathwayInsightsCourse,
): { key: string; label: string; count: number; widthPercent: number }[] => {
  const top = Math.max(course.onPath, 1);
  return [
    { key: "onPath", label: "On their path", count: course.onPath },
    { key: "viewed", label: "Opened it", count: course.viewed },
    { key: "started", label: "Started", count: course.started },
    { key: "completed", label: "Completed", count: course.completed },
  ].map((step) => ({
    ...step,
    widthPercent: Math.round((Math.max(step.count, 0) / top) * 1000) / 10,
  }));
};

// ── filters in the querystring ──────────────────────────────────────────────

const DATE = /^\d{4}-\d{2}-\d{2}$/;
const GUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const GOAL = /^[a-z0-9_-]{1,50}$/i;

export interface PathInsightsQuery {
  goal: string | null;
  countryId: string | null;
  /** yyyy-mm-dd */
  from: string | null;
  /** yyyy-mm-dd */
  to: string | null;
}

const first = (value: string | string[] | undefined): string | null => {
  const text = Array.isArray(value) ? value[0] : value;
  return text?.trim() ? text.trim() : null;
};

/** Reads the filters from the querystring, dropping anything malformed. */
export const parsePathInsightsQuery = (
  query: Record<string, string | string[] | undefined>,
): PathInsightsQuery => {
  const goal = first(query.goal);
  const countryId = first(query.countryId);
  const from = first(query.from);
  const to = first(query.to);
  return {
    goal: goal && GOAL.test(goal) ? goal : null,
    countryId: countryId && GUID.test(countryId) ? countryId : null,
    from: from && DATE.test(from) ? from : null,
    to: to && DATE.test(to) ? to : null,
  };
};

/** The querystring for the filters, without empty ones. */
export const buildPathInsightsHref = (
  basePath: string,
  query: PathInsightsQuery,
): string => {
  const params = new URLSearchParams();
  if (query.goal) params.set("goal", query.goal);
  if (query.countryId) params.set("countryId", query.countryId);
  if (query.from) params.set("from", query.from);
  if (query.to) params.set("to", query.to);
  const text = params.toString();
  return text ? `${basePath}?${text}` : basePath;
};

/** The API filter: whole days, from the start of `from` to the end of `to`, in UTC. */
export const toApiFilter = (
  query: PathInsightsQuery,
): PathwayInsightsFilter => ({
  goal: query.goal,
  countryId: query.countryId,
  from: query.from ? `${query.from}T00:00:00Z` : null,
  to: query.to ? `${query.to}T23:59:59Z` : null,
});

/** "The period must end after it starts" when `to` is before `from`. */
export const periodError = (query: PathInsightsQuery): string | null =>
  query.from && query.to && query.to < query.from
    ? "The end date must be on or after the start date."
    : null;
