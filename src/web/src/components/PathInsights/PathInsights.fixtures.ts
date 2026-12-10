import type {
  PathwayInsights,
  PathwayInsightsCourse,
  PathwayInsightsRate,
  PathwayInsightsStage,
} from "~/api/models/pathwayInsights";

// ─────────────────────────────────────────────────────────────────────────────
// Example data for the Path insights preview (/ziqi-admin-preview) and the model tests. Made up,
// shaped like the demo's synthetic learners: one goal with a leaky third stage, a less engaging
// course on stage 2, and later stages hidden by the privacy floor.
// ─────────────────────────────────────────────────────────────────────────────

const MIN = 20;
const hidden = (base: number): PathwayInsightsRate => ({
  value: null,
  base,
  hiddenReason: `Fewer than ${MIN} learners`,
});
const rate = (num: number, base: number): PathwayInsightsRate =>
  base < MIN
    ? hidden(base)
    : { value: Math.round((num / base) * 100) / 100, base, hiddenReason: null };

const course = (
  id: string,
  title: string,
  stageOrder: number,
  stageName: string,
  counts: [onPath: number, viewed: number, started: number, completed: number],
  extra: Partial<PathwayInsightsCourse> = {},
): PathwayInsightsCourse => {
  const [onPath, viewed, started, completed] = counts;
  return {
    opportunityId: `00000000-0000-4000-8000-0000000000${id}`,
    title,
    goalKey: "marketing",
    goalLabel: "Digital marketer",
    stageOrder,
    stageName,
    onPath,
    viewed,
    started,
    completed,
    swappedOut: 0,
    startRate: rate(started, onPath),
    completionRate: rate(completed, started),
    dropOffToNextStage: rate(Math.round(completed * 0.4), completed),
    stageMedianCompletionRate: null,
    isLessEngaging: false,
    engagementFlag: null,
    quality: { status: "Verified", grade: "B", gradeLabel: "Good" },
    feedback: {
      responses: 0,
      ratings: 0,
      averageRating: null,
      wouldRecommend: hidden(0),
      tookIt: hidden(0),
      recentComments: [],
    },
    ...extra,
  };
};

const weak = course(
  "22",
  "Small Business: Marketing Strategy",
  2,
  "Learn how marketing works",
  [50, 34, 31, 9],
  {
    swappedOut: 5,
    stageMedianCompletionRate: 0.91,
    isLessEngaging: true,
    engagementFlag: "Less engaging than its peers",
    quality: { status: "NeedsReview", grade: "C", gradeLabel: "Fair" },
    feedback: {
      responses: 23,
      ratings: 21,
      averageRating: 2.4,
      wouldRecommend: { value: 0.26, base: 23, hiddenReason: null },
      tookIt: { value: 0.85, base: 27, hiddenReason: null },
      recentComments: [
        "A bit long.",
        "Some parts felt dated.",
        "Wanted more practice.",
      ],
    },
  },
);

const stage = (
  order: number,
  name: string,
  reached: number,
  lost: PathwayInsightsRate,
  courses: PathwayInsightsCourse[],
  extra: Partial<PathwayInsightsStage> = {},
): PathwayInsightsStage => ({
  order,
  name,
  learners: Math.max(...courses.map((o) => o.onPath)),
  reached,
  completed: Math.max(...courses.map((o) => o.completed)),
  lostFromPrevious: lost,
  isBiggestDrop: false,
  medianCompletionRate: null,
  courses,
  ...extra,
});

const stage2Courses = [
  course(
    "21",
    "Branding 101 for Small Businesses",
    2,
    "Learn how marketing works",
    [50, 46, 44, 40],
    {
      stageMedianCompletionRate: 0.91,
      feedback: {
        responses: 18,
        ratings: 17,
        averageRating: 4.3,
        wouldRecommend: hidden(18),
        tookIt: { value: 0.9, base: 20, hiddenReason: null },
        recentComments: ["Clear lessons.", "Good examples."],
      },
    },
  ),
  weak,
  course(
    "23",
    "How to Build Successful Email Marketing Campaigns",
    2,
    "Learn how marketing works",
    [50, 30, 27, 25],
    {
      stageMedianCompletionRate: 0.91,
    },
  ),
];

export const PATH_INSIGHTS_FIXTURE: PathwayInsights = {
  isSyntheticData: true,
  note: "Demo data: these figures come from synthetic demo learners, not real youth.",
  minimumGroupSize: MIN,
  privacyNote:
    "Counts and rates only; no youth is named. A rate from fewer than 20 learners is hidden to protect privacy.",
  hasData: true,
  emptyNote: null,
  dateGenerated: "2026-12-10T09:00:00Z",
  goalOptions: [
    { key: "marketing", label: "Digital marketer" },
    { key: "data", label: "Data analyst" },
  ],
  goals: [
    {
      key: "marketing",
      label: "Digital marketer",
      learners: 50,
      biggestDropStageOrder: 3,
      biggestDropNote:
        "Biggest drop: 55% of learners who started stage 2 never started stage 3, Master the digital channels",
      stages: [
        stage(1, "Get confident online", 48, rate(2, 50), [
          course(
            "11",
            "Digital Literacy Essentials",
            1,
            "Get confident online",
            [50, 49, 48, 34],
            {
              stageMedianCompletionRate: null,
            },
          ),
        ]),
        stage(2, "Learn how marketing works", 44, rate(4, 48), stage2Courses, {
          medianCompletionRate: 0.91,
        }),
        stage(
          3,
          "Master the digital channels",
          20,
          rate(24, 44),
          [
            course(
              "31",
              "Digital Marketing Foundations Cohort Course",
              3,
              "Master the digital channels",
              [44, 22, 20, 18],
            ),
          ],
          { isBiggestDrop: true },
        ),
        stage(4, "Practise on a real campaign", 17, rate(3, 20), [
          course(
            "41",
            "Youth-Led Inclusion Storytelling",
            4,
            "Practise on a real campaign",
            [20, 18, 17, 10],
          ),
        ]),
        stage(5, "Measure and sell", 11, hidden(17), [
          course(
            "51",
            "Fundamentals of Inbound Sales",
            5,
            "Measure and sell",
            [17, 12, 11, 10],
            {
              dropOffToNextStage: {
                value: null,
                base: 10,
                hiddenReason: "Last stage on the path",
              },
            },
          ),
        ]),
      ],
    },
  ],
  coursesLosingPeople: [weak, stage2Courses[0]!],
  unplacedSteps: 0,
};

export const PATH_INSIGHTS_EMPTY_FIXTURE: PathwayInsights = {
  isSyntheticData: false,
  note: null,
  minimumGroupSize: MIN,
  privacyNote: PATH_INSIGHTS_FIXTURE.privacyNote,
  hasData: false,
  emptyNote: "Collecting from the pilot",
  dateGenerated: "2026-12-10T09:00:00Z",
  goalOptions: PATH_INSIGHTS_FIXTURE.goalOptions,
  goals: [],
  coursesLosingPeople: [],
  unplacedSteps: 0,
};
