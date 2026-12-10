import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  PATH_INSIGHTS_EMPTY_FIXTURE,
  PATH_INSIGHTS_FIXTURE,
} from "./PathInsights.fixtures";
import {
  buildPathInsightsHref,
  completionVsMedian,
  courseFunnel,
  engagementText,
  feedbackText,
  formatPercent,
  funnelBars,
  gradeText,
  isPrivacyHidden,
  NO_FEEDBACK_TEXT,
  NOT_GRADED_TEXT,
  parsePathInsightsQuery,
  periodError,
  privacyHiddenText,
  rateText,
  syntheticNoteText,
  toApiFilter,
} from "./PathInsights.model";

const goal = PATH_INSIGHTS_FIXTURE.goals[0]!;
const weak = PATH_INSIGHTS_FIXTURE.coursesLosingPeople[0]!;

describe("rates", () => {
  test("a share shows as a whole percent", () => {
    assert.equal(formatPercent(0.554), "55%");
    assert.equal(formatPercent(null), null);
    assert.equal(formatPercent(Number.NaN), null);
  });

  test("a rate under the floor says it is hidden to protect privacy", () => {
    const hidden = {
      value: null,
      base: 12,
      hiddenReason: "Fewer than 20 learners",
    };
    assert.equal(
      rateText(hidden, 20),
      "Fewer than 20 learners: hidden to protect privacy",
    );
    assert.equal(
      privacyHiddenText(20),
      "Fewer than 20 learners: hidden to protect privacy",
    );
    assert.equal(isPrivacyHidden(hidden), true);
  });

  test("any other reason is passed on", () => {
    const last = {
      value: null,
      base: 10,
      hiddenReason: "Last stage on the path",
    };
    assert.equal(rateText(last, 20), "Last stage on the path");
    assert.equal(isPrivacyHidden(last), false);
  });
});

describe("syntheticNoteText", () => {
  test("drops the Demo data lead the banner heading already says", () => {
    assert.equal(
      syntheticNoteText(PATH_INSIGHTS_FIXTURE.note),
      "These figures come from synthetic demo learners, not real youth.",
    );
    assert.equal(
      syntheticNoteText("Seeded learners only."),
      "Seeded learners only.",
    );
    assert.equal(
      syntheticNoteText(null),
      "These figures come from synthetic demo learners, not real youth.",
    );
  });
});

describe("funnelBars", () => {
  test("starts with everyone who had the path, then one bar per stage", () => {
    const bars = funnelBars(goal, 20);
    assert.equal(bars.length, goal.stages.length + 1);
    assert.deepEqual(bars[0], {
      key: "path",
      label: "Had the path",
      count: 50,
      widthPercent: 100,
      lostText: null,
      isBiggestDrop: false,
    });
    assert.equal(bars[3]!.label, "Stage 3: Master the digital channels");
    assert.equal(bars[3]!.lostText, "55% lost");
    assert.equal(bars[3]!.widthPercent, 40);
  });

  test("names the biggest drop and hides small stages", () => {
    const bars = funnelBars(goal, 20);
    assert.deepEqual(
      bars.filter((o) => o.isBiggestDrop).map((o) => o.key),
      ["stage-3"],
    );
    assert.equal(
      bars[5]!.lostText,
      "Fewer than 20 learners: hidden to protect privacy",
    );
  });
});

describe("course text", () => {
  test("completion against the stage median", () => {
    assert.equal(completionVsMedian(weak, 20), "29% vs stage median 91%");
    const small = goal.stages[4]!.courses[0]!;
    assert.equal(
      completionVsMedian(small, 20),
      "Fewer than 20 learners: hidden to protect privacy",
    );
  });

  test("grade, feedback and flag in words", () => {
    assert.equal(gradeText(weak.quality), "Grade C · Fair");
    assert.equal(
      gradeText({ status: null, grade: null, gradeLabel: null }),
      NOT_GRADED_TEXT,
    );
    assert.equal(
      feedbackText(weak.feedback),
      "2.4 out of 5 from 21 ratings, 23 took it",
    );
    assert.equal(
      feedbackText(goal.stages[0]!.courses[0]!.feedback),
      NO_FEEDBACK_TEXT,
    );
    assert.equal(engagementText(weak), "Less engaging than its peers");
    assert.equal(
      engagementText(goal.stages[1]!.courses[0]!),
      "In line with its peers",
    );
    assert.equal(
      engagementText(goal.stages[0]!.courses[0]!),
      "Not enough learners to compare",
    );
  });

  test("the drill-down funnel is relative to those with it on their path", () => {
    assert.deepEqual(
      courseFunnel(weak).map((o) => [o.label, o.count, o.widthPercent]),
      [
        ["On their path", 50, 100],
        ["Opened it", 34, 68],
        ["Started", 31, 62],
        ["Completed", 9, 18],
      ],
    );
  });

  test("the empty fixture has no goals and says it is collecting", () => {
    assert.equal(PATH_INSIGHTS_EMPTY_FIXTURE.hasData, false);
    assert.equal(
      PATH_INSIGHTS_EMPTY_FIXTURE.emptyNote,
      "Collecting from the pilot",
    );
  });
});

describe("filters", () => {
  test("reads the querystring and drops anything malformed", () => {
    assert.deepEqual(
      parsePathInsightsQuery({
        goal: "marketing",
        countryId: "not-a-guid",
        from: "2026-11-01",
        to: ["2026-12-10", "x"],
      }),
      {
        goal: "marketing",
        countryId: null,
        from: "2026-11-01",
        to: "2026-12-10",
      },
    );
    assert.deepEqual(
      parsePathInsightsQuery({ goal: "<script>", from: "1 Nov" }),
      {
        goal: null,
        countryId: null,
        from: null,
        to: null,
      },
    );
  });

  test("builds the link without empty filters", () => {
    const base = "/admin/course-quality/insights";
    assert.equal(
      buildPathInsightsHref(base, {
        goal: null,
        countryId: null,
        from: null,
        to: null,
      }),
      base,
    );
    assert.equal(
      buildPathInsightsHref(base, {
        goal: "data",
        countryId: null,
        from: "2026-11-01",
        to: null,
      }),
      `${base}?goal=data&from=2026-11-01`,
    );
  });

  test("sends whole days in UTC and refuses a backwards period", () => {
    const query = {
      goal: null,
      countryId: null,
      from: "2026-11-01",
      to: "2026-11-30",
    };
    assert.deepEqual(toApiFilter(query), {
      goal: null,
      countryId: null,
      from: "2026-11-01T00:00:00Z",
      to: "2026-11-30T23:59:59Z",
    });
    assert.equal(periodError(query), null);
    assert.equal(
      periodError({ ...query, to: "2026-10-01" }),
      "The end date must be on or after the start date.",
    );
  });
});
