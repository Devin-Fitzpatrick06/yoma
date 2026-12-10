import type {
  PathwayProfile,
  PathwayProfileRequest,
  PathwayQuestion,
  PathwayRoleLevel,
} from "~/api/models/pathway";

// ─────────────────────────────────────────────────────────────────────────────
// My Yoma role level (final sprint): the level of role the youth is aiming for, the question that
// asks it (from the API, or a local stand-in until the API sends one), and the wording of the jobs
// at the end of the path. Pure, so it is unit tested.
// ─────────────────────────────────────────────────────────────────────────────

export const ROLE_LEVELS: readonly PathwayRoleLevel[] = [
  "Internship",
  "EntryLevel",
  "Associate",
  "Manager",
];

export const isRoleLevel = (value: unknown): value is PathwayRoleLevel =>
  typeof value === "string" &&
  (ROLE_LEVELS as readonly string[]).includes(value);

/** The option labels, as the API words them. */
export const ROLE_LEVEL_LABELS: Record<PathwayRoleLevel, string> = {
  Internship: "Internship or learnership",
  EntryLevel: "Entry-level or trainee",
  Associate: "Experienced or associate",
  Manager: "Supervisor or manager",
};

/** The short chip on a job card. */
export const ROLE_LEVEL_CHIPS: Record<PathwayRoleLevel, string> = {
  Internship: "Internship",
  EntryLevel: "Entry-level",
  Associate: "Experienced",
  Manager: "Supervisor or manager",
};

const ROLE_LEVEL_DESCRIPTIONS: Record<PathwayRoleLevel, string> = {
  Internship: "Learn on the job, often your first step into work",
  EntryLevel: "Your first full role, with training on the job",
  Associate: "You have some work experience to build on",
  Manager: "You are ready to lead a team or a shift",
};

export const ROLE_LEVEL_QUESTION_TITLE =
  "What level of role are you aiming for?";

/** The question the slides show when the API does not send one yet. */
export const ROLE_LEVEL_FALLBACK_QUESTION: PathwayQuestion = {
  id: "roleLevel",
  title: ROLE_LEVEL_QUESTION_TITLE,
  hint: "We show jobs at this level at the end of your path.",
  multiSelect: false,
  options: ROLE_LEVELS.map((level) => ({
    key: level,
    label: ROLE_LEVEL_LABELS[level],
    description: ROLE_LEVEL_DESCRIPTIONS[level],
  })),
};

/**
 * The questions with the role-level question right after the goal: the API's own when it sends
 * one (moved there if it sits elsewhere), the local stand-in otherwise. Without a goal question it
 * goes first. An API question with no options gets the stand-in's options.
 */
export const withRoleLevelQuestion = (
  questions: PathwayQuestion[],
): PathwayQuestion[] => {
  const fromApi = questions.find((q) => q.id === "roleLevel");
  const question =
    fromApi && fromApi.options.length > 0
      ? fromApi
      : fromApi
        ? { ...fromApi, options: ROLE_LEVEL_FALLBACK_QUESTION.options }
        : ROLE_LEVEL_FALLBACK_QUESTION;
  const rest = questions.filter((q) => q.id !== "roleLevel");
  const goalIndex = rest.findIndex((q) => q.id === "goal");
  return [
    ...rest.slice(0, goalIndex + 1),
    question,
    ...rest.slice(goalIndex + 1),
  ];
};

/** The jobs list's heading, by the youth's level; a plain heading without one. */
export const jobsHeading = (
  level: PathwayRoleLevel | null | undefined,
): string => {
  switch (level) {
    case "Internship":
      return "Internships you could apply to next";
    case "EntryLevel":
      return "Entry-level roles you could apply to next";
    case "Associate":
      return "Experienced roles you could apply to next";
    case "Manager":
      return "Supervisor and manager roles you could apply to next";
    default:
      return "Jobs you could apply to next";
  }
};

/** The kicker over the map's last station: a first job, or the next role for experienced youth. */
export const destinationKicker = (
  level: PathwayRoleLevel | null | undefined,
): string =>
  level === "Associate" || level === "Manager" ? "Next role" : "First job";

/** A job's level chip, or `null` when the job has no known level. */
export const jobLevelChip = (level: unknown): string | null =>
  isRoleLevel(level) ? ROLE_LEVEL_CHIPS[level] : null;

/** The saved profile with a role level added: the request the inline prompt saves. */
export const profileRequestWithRoleLevel = (
  profile: PathwayProfileRequest | PathwayProfile,
  roleLevel: PathwayRoleLevel,
): PathwayProfileRequest => ({
  goalKey: profile.goalKey,
  background: profile.background,
  knownSkillKeys: [...profile.knownSkillKeys],
  hoursPerWeek: profile.hoursPerWeek,
  countryId: profile.countryId,
  roleLevel,
});
