import assert from "node:assert/strict";
import { describe, test } from "node:test";
import type { PathwayQuestion } from "~/api/models/pathway";
import { QUESTIONS_FIXTURE } from "~/components/MyYoma/myYoma.fixtures";
import {
  HALIMA_CODE,
  HALIMA_WHATSAPP,
  closestHoursOption,
  closestOption,
  isHalimaId,
  lookupPathFinderPlan,
  mockPathFinderPlan,
  parsePathFinderId,
  pathFinderImport,
} from "./pathfinderLink";
import { emptyAnswers, toProfileRequest } from "./pathway";
import { withRoleLevelQuestion } from "./pathwayRoleLevel";

const QUESTIONS = withRoleLevelQuestion(QUESTIONS_FIXTURE.questions);
const halima = mockPathFinderPlan(parsePathFinderId(HALIMA_WHATSAPP)!);

describe("parsePathFinderId", () => {
  test("reads WhatsApp numbers in the usual spellings", () => {
    assert.deepEqual(parsePathFinderId("+234 800 000 0001"), {
      kind: "phone",
      digits: "2348000000001",
    });
    assert.deepEqual(parsePathFinderId("(+234) 800-000-0001"), {
      kind: "phone",
      digits: "2348000000001",
    });
    // a Nigerian local number becomes +234
    assert.deepEqual(parsePathFinderId("0800 000 0001"), {
      kind: "phone",
      digits: "2348000000001",
    });
  });

  test("reads a PathFinder code, upper-cased", () => {
    assert.deepEqual(parsePathFinderId(" plan-001 "), {
      kind: "code",
      code: "PLAN-001",
    });
  });

  test("anything else is not an id", () => {
    for (const bad of ["", "   ", "12345", "hello world", "abc", "+12"])
      assert.equal(parsePathFinderId(bad), null, bad);
  });

  test("Halima by number or code; anyone else gets the sample", () => {
    assert.equal(isHalimaId(parsePathFinderId(HALIMA_WHATSAPP)!), true);
    assert.equal(isHalimaId(parsePathFinderId(HALIMA_CODE)!), true);
    const other = mockPathFinderPlan(parsePathFinderId("+27 82 555 0101")!);
    assert.equal(other.sample, true);
    assert.equal(other.personName, null);
    assert.equal(halima.sample, false);
    assert.equal(halima.personName, "Halima");
  });
});

describe("closest options", () => {
  const goals = QUESTIONS.find((q) => q.id === "goal")!.options;

  test("Halima's solar job maps to Sales & customer service", () => {
    assert.equal(closestOption(halima.goalHints, goals)?.key, "sales");
  });

  test("label words count when no key matches; none gives null", () => {
    assert.equal(closestOption(["web dev"], goals)?.key, "web");
    assert.equal(closestOption(["astronaut"], goals), null);
  });

  test("hours go to the nearest option", () => {
    const hours = QUESTIONS.find((q) => q.id === "hoursPerWeek")!.options;
    assert.equal(closestHoursOption(10, hours)?.key, "10");
    assert.equal(closestHoursOption(4, hours)?.key, "5");
    assert.equal(closestHoursOption(1, hours)?.key, "2");
    assert.equal(closestHoursOption(5, []), null);
  });
});

describe("pathFinderImport", () => {
  test("Halima's plan answers goal, level, starting point, skills and time", () => {
    const result = pathFinderImport(halima, QUESTIONS, emptyAnswers());
    assert.deepEqual(result.covered, [
      "goal",
      "roleLevel",
      "background",
      "knownSkills",
      "hoursPerWeek",
    ]);
    assert.deepEqual(result.answers.goal, ["sales"]);
    assert.deepEqual(result.answers.roleLevel, ["EntryLevel"]);
    assert.deepEqual(result.answers.background, ["FinishedSchool"]);
    assert.deepEqual(result.answers.knownSkills, ["customer-service"]);
    assert.deepEqual(result.answers.hoursPerWeek, ["10"]);
    // the country is not on the plan, so it is still asked
    assert.deepEqual(result.answers.country, []);
    assert.equal(toProfileRequest(result.answers), null);
    assert.deepEqual(
      result.rows.map((r) => r.label),
      ["Goal", "Role level", "Starting point", "Skills", "Time each week"],
    );
    const skills = result.rows.find((r) => r.questionId === "knownSkills")!;
    assert.equal(skills.value, "Phone repair, Customer service, Pricing");
    assert.match(skills.note ?? "", /Phone repair, Pricing: not on My Yoma/);
  });

  test("with the country answered, the plan completes the request in one go", () => {
    const base = { ...emptyAnswers(), country: ["c-ng"] };
    const result = pathFinderImport(halima, QUESTIONS, base);
    assert.deepEqual(toProfileRequest(result.answers), {
      goalKey: "sales",
      background: "FinishedSchool",
      knownSkillKeys: ["customer-service"],
      hoursPerWeek: 10,
      countryId: "c-ng",
      roleLevel: "EntryLevel",
    });
  });

  test("questions not on offer are left alone, not invented", () => {
    const only: PathwayQuestion[] = QUESTIONS.filter(
      (q) => q.id === "goal" || q.id === "country",
    );
    const result = pathFinderImport(halima, only, emptyAnswers());
    assert.deepEqual(result.covered, ["goal"]);
    assert.deepEqual(result.answers.background, []);
    assert.deepEqual(result.answers.hoursPerWeek, []);
  });

  test("no matching goal leaves the goal to ask", () => {
    const result = pathFinderImport(
      { ...halima, goalHints: ["astronaut"] },
      QUESTIONS,
      emptyAnswers(),
    );
    assert.equal(result.covered.includes("goal"), false);
    assert.deepEqual(result.answers.goal, []);
  });
});

describe("lookupPathFinderPlan", () => {
  test("resolves the mocked plan after the wait, without the network", async () => {
    const plan = await lookupPathFinderPlan(parsePathFinderId(HALIMA_CODE)!, 1);
    assert.equal(plan.planId, "plan-001");
    assert.equal(plan.hoursPerWeek, 10);
  });
});
