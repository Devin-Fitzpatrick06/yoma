import type {
  PathwayBackground,
  PathwayOption,
  PathwayQuestion,
  PathwayRoleLevel,
} from "~/api/models/pathway";
import { journeyItem } from "./journey";
import type { OnboardingAnswers, PathwayQuestionId } from "./pathway";

// ─────────────────────────────────────────────────────────────────────────────
// "Link PathFinder" before the My Yoma questions (final sprint, MOCK-UP): the youth gives the
// WhatsApp number linked to PathFinder, or a PathFinder code; a mocked lookup (no network) "finds"
// the plan, and its answers fill the My Yoma questions they cover. The plan is the shared mock
// data's Halima (connected journey); any other number gets the same plan, labelled as a sample.
// Pure apart from `lookupPathFinderPlan`'s timer, so it is unit tested.
// ─────────────────────────────────────────────────────────────────────────────

export const PATHFINDER_MOCK_LABEL =
  "Mock-up: PathFinder linking is designed, not connected yet.";
export const PATHFINDER_SAMPLE_LABEL = "Sample PathFinder plan (mock-up)";
export const FROM_PATHFINDER = "From PathFinder";

/** Halima's WhatsApp number in the demo (fictional) and her Learning Plan's id as a code. */
export const HALIMA_WHATSAPP = "+234 800 000 0001";
export const HALIMA_CODE = journeyItem(2).id; // "plan-001"

/** How long the mocked lookup takes. */
export const PATHFINDER_LOOKUP_MS = 1000;

export type PathFinderId =
  | { kind: "phone"; digits: string }
  | { kind: "code"; code: string };

/**
 * A WhatsApp number (7–15 digits; spaces, dashes, dots and brackets ignored; a Nigerian 0… number
 * read as +234) or a PathFinder code (4–20 letters, digits and dashes, at least one letter).
 * `null` for anything else.
 */
export const parsePathFinderId = (input: string): PathFinderId | null => {
  const raw = input.trim();
  if (!raw) return null;
  const compact = raw.replace(/[\s().-]/g, "");
  if (/^\+?\d{7,15}$/.test(compact)) {
    let digits = compact.replace(/^\+/, "");
    if (!compact.startsWith("+") && /^0\d{10}$/.test(digits))
      digits = `234${digits.slice(1)}`;
    return { kind: "phone", digits };
  }
  if (/^[a-z0-9][a-z0-9-]{3,19}$/i.test(raw) && /[a-z]/i.test(raw))
    return { kind: "code", code: raw.toUpperCase() };
  return null;
};

const HALIMA_DIGITS = HALIMA_WHATSAPP.replace(/\D/g, "");

export const isHalimaId = (id: PathFinderId): boolean =>
  id.kind === "phone"
    ? id.digits === HALIMA_DIGITS
    : id.code === HALIMA_CODE.toUpperCase();

export interface PathFinderPlan {
  planId: string;
  /** true when the number or code is not the demo person's: the UI says it is a sample */
  sample: boolean;
  personName: string | null;
  /** the goal as PathFinder words it */
  goalText: string;
  /** My Yoma goal keys or label words to try, closest first */
  goalHints: string[];
  background: PathwayBackground;
  skills: string[];
  hoursPerWeek: number;
  roleLevel: PathwayRoleLevel | null;
}

/** The plan the mocked lookup returns: Halima's, from the connected journey's shared mock data. */
export const mockPathFinderPlan = (id: PathFinderId): PathFinderPlan => {
  const sample = !isHalimaId(id);
  return {
    planId: journeyItem(2).id,
    sample,
    personName: sample ? null : "Halima",
    goalText: `A job: ${journeyItem(1).title}`,
    // No My Yoma goal is solar or electronics; "Sales & customer service" is the closest
    // (2026-11-28-j1 handoff), then any goal that reads as a job.
    goalHints: ["sales", "customer service", "job"],
    background: "FinishedSchool",
    skills: ["Phone repair", "Customer service", "Pricing"],
    hoursPerWeek: 10,
    roleLevel: "EntryLevel",
  };
};

/** The mocked lookup: no network, about a second's wait. */
export const lookupPathFinderPlan = (
  id: PathFinderId,
  delayMs = PATHFINDER_LOOKUP_MS,
): Promise<PathFinderPlan> =>
  new Promise((resolve) =>
    setTimeout(() => resolve(mockPathFinderPlan(id)), delayMs),
  );

// ── Mapping the plan onto the My Yoma questions ──────────────────────────────

export interface PathFinderImportRow {
  questionId: PathwayQuestionId;
  /** e.g. "Goal" */
  label: string;
  /** what My Yoma will use */
  value: string;
  /** what PathFinder said, when it differs from `value` */
  pathFinderValue: string | null;
  note: string | null;
}

export interface PathFinderImport {
  /** the starting answers with the plan's filled in */
  answers: OnboardingAnswers;
  /** the questions the plan answers: skipped on "Use these answers" */
  covered: PathwayQuestionId[];
  rows: PathFinderImportRow[];
}

const norm = (s: string) => s.trim().toLowerCase();

/** The option whose key is the hint, or whose label contains it; hints in order. */
export const closestOption = (
  hints: string[],
  options: PathwayOption[],
): PathwayOption | null => {
  for (const hint of hints.map(norm).filter(Boolean)) {
    const byKey = options.find((o) => norm(o.key) === hint);
    if (byKey) return byKey;
    const byLabel = options.find((o) => norm(o.label).includes(hint));
    if (byLabel) return byLabel;
  }
  return null;
};

/** The option whose number is nearest `hours` (ties go to the smaller). */
export const closestHoursOption = (
  hours: number,
  options: PathwayOption[],
): PathwayOption | null => {
  let best: PathwayOption | null = null;
  let bestGap = Infinity;
  for (const option of options) {
    const n = Number(option.key);
    if (!Number.isFinite(n)) continue;
    const gap = Math.abs(n - hours);
    if (gap < bestGap) {
      best = option;
      bestGap = gap;
    }
  }
  return best;
};

/** A skill option with the same label or key as the PathFinder skill. */
const matchingSkill = (
  skill: string,
  options: PathwayOption[],
): PathwayOption | undefined => {
  const s = norm(skill);
  const slug = s.replace(/\s+/g, "-");
  return options.find((o) => norm(o.label) === s || norm(o.key) === slug);
};

/**
 * What the plan answers, for the questions on offer. A question the plan cannot answer (no
 * matching option, or not asked at all) is left as it was, so the youth is asked it.
 */
export const pathFinderImport = (
  plan: PathFinderPlan,
  questions: PathwayQuestion[],
  base: OnboardingAnswers,
): PathFinderImport => {
  const answers: OnboardingAnswers = { ...base };
  const covered: PathwayQuestionId[] = [];
  const rows: PathFinderImportRow[] = [];
  const question = (id: PathwayQuestionId) =>
    questions.find((q) => q.id === id);

  const goal = question("goal");
  const goalOption = goal ? closestOption(plan.goalHints, goal.options) : null;
  if (goalOption) {
    answers.goal = [goalOption.key];
    covered.push("goal");
    rows.push({
      questionId: "goal",
      label: "Goal",
      value: goalOption.label,
      pathFinderValue: plan.goalText,
      note: "The closest goal on My Yoma",
    });
  }

  const level = question("roleLevel");
  const levelOption =
    level && plan.roleLevel
      ? level.options.find((o) => o.key === plan.roleLevel)
      : undefined;
  if (levelOption) {
    answers.roleLevel = [levelOption.key];
    covered.push("roleLevel");
    rows.push({
      questionId: "roleLevel",
      label: "Role level",
      value: levelOption.label,
      pathFinderValue: null,
      note: null,
    });
  }

  const background = question("background");
  const backgroundOption = background?.options.find(
    (o) => o.key === plan.background,
  );
  if (backgroundOption) {
    answers.background = [backgroundOption.key];
    covered.push("background");
    rows.push({
      questionId: "background",
      label: "Starting point",
      value: backgroundOption.label,
      pathFinderValue: null,
      note: null,
    });
  }

  const skills = question("knownSkills");
  if (skills && plan.skills.length > 0) {
    const matched = plan.skills
      .map((s) => matchingSkill(s, skills.options))
      .filter((o): o is PathwayOption => !!o);
    answers.knownSkills = [...new Set(matched.map((o) => o.key))];
    covered.push("knownSkills");
    const unmatched = plan.skills.filter(
      (s) => !matchingSkill(s, skills.options),
    );
    rows.push({
      questionId: "knownSkills",
      label: "Skills",
      value: plan.skills.join(", "),
      pathFinderValue: null,
      note:
        unmatched.length === 0
          ? null
          : matched.length === 0
            ? "None of these is on My Yoma's list yet, so your path starts from the beginning"
            : `${unmatched.join(", ")}: not on My Yoma's list yet, so only ${matched
                .map((o) => o.label)
                .join(", ")} shortens your path`,
    });
  }

  const hours = question("hoursPerWeek");
  const hoursOption = hours
    ? closestHoursOption(plan.hoursPerWeek, hours.options)
    : null;
  if (hoursOption) {
    answers.hoursPerWeek = [hoursOption.key];
    covered.push("hoursPerWeek");
    rows.push({
      questionId: "hoursPerWeek",
      label: "Time each week",
      value: hoursOption.label,
      pathFinderValue: `${plan.hoursPerWeek} hours a week`,
      note: null,
    });
  }

  return { answers, covered, rows };
};
